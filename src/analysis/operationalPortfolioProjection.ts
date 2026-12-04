import { calculateAccountEquity } from "../account/accountValuation";
import type {
  SimulatedAccount,
  SimulatedPosition,
} from "../account/accountTypes";
import type { CatalogAsset } from "../catalog/assetCatalog";
import { settleExpiredOptions } from "../options/optionLifecycle";
import type { OptionContract } from "../options/optionTypes";
import { priceEuropeanOption } from "../pricing/blackScholes";
import type { CorrelatedPricePath } from "../simulation/correlatedPricePaths";

export interface OperationalPortfolioProjectionInput {
  account: SimulatedAccount;
  contracts: readonly OptionContract[];
  assets: readonly Readonly<CatalogAsset>[];
  riskFreeRate: number;
  path: CorrelatedPricePath;
  durationDays: number;
  pathId: number;
}

export interface OperationalPortfolioPathResult {
  pathId: number;
  equityByDay: number[];
  finalEquity: number;
  minimumEquity: number;
}

interface PreparedProjection {
  assetsByTicker: Map<string, CatalogAsset>;
  contractsById: Map<string, OptionContract>;
  relevantContracts: OptionContract[];
}

interface MarkOptionPositionsInput {
  account: SimulatedAccount;
  contractsById: ReadonlyMap<string, OptionContract>;
  assetsByTicker: ReadonlyMap<string, CatalogAsset>;
  prices: Record<string, number>;
  day: number;
  riskFreeRate: number;
}

export function projectOperationalPortfolioPath(
  input: OperationalPortfolioProjectionInput,
): OperationalPortfolioPathResult {
  const { assetsByTicker, contractsById, relevantContracts } =
    prepareProjection(input);
  let projected = cloneAccount(input.account);
  const initialEquity = calculateAccountEquity(projected);
  if (!Number.isFinite(initialEquity)) {
    throw new Error("Initial projected equity must be finite.");
  }
  const equityByDay = [initialEquity];

  for (let offset = 1; offset <= input.durationDays; offset += 1) {
    const day = input.account.currentDay + offset;
    const prices = priceMapForDay(input.path, offset);
    projected = markSpotPositions(projected, prices, day);
    projected = markOptionPositions({
      account: projected,
      contractsById,
      assetsByTicker,
      prices,
      day,
      riskFreeRate: input.riskFreeRate,
    });
    projected = settleExpiredOptions({
      account: projected,
      contracts: relevantContracts,
      underlyingPrices: prices,
      underlyingAssets: [...assetsByTicker.values()],
      day,
      createdAt: input.account.updatedAt,
      idFactory: deterministicIdFactory(input.pathId, day),
    }).account;
    projected = markSpotPositions(projected, prices, day);
    const equity = calculateAccountEquity(projected);
    if (!Number.isFinite(equity)) {
      throw new Error(`Non-finite equity on projected day ${day}.`);
    }
    equityByDay.push(equity);
  }

  return {
    pathId: input.pathId,
    equityByDay,
    finalEquity: equityByDay[equityByDay.length - 1],
    minimumEquity: Math.min(...equityByDay),
  };
}

function prepareProjection(
  input: OperationalPortfolioProjectionInput,
): PreparedProjection {
  validateProjectionInput(input);
  const contractsById = buildContractsById(input.account, input.contracts);
  const assetsByTicker = buildAssetsByTicker(input.assets);
  const relevantContracts: OptionContract[] = [];
  const relevantContractIds = new Set<string>();
  const requiredTickers = new Set<string>();
  const seenPositionIds = new Set<string>();

  for (const position of input.account.positions) {
    validatePositionIdentity(input.account, position, seenPositionIds);

    if (isOptionPosition(position)) {
      const contractId = requireOptionContractId(position);
      const optionContract = contractsById.get(contractId);
      if (!optionContract) {
        throw new Error(
          `Option position ${position.id} references missing contract ${contractId}.`,
        );
      }
      validatePositionContractMetadata(position, optionContract);
      requireCatalogAsset(assetsByTicker, optionContract.underlyingTicker);
      requiredTickers.add(optionContract.underlyingTicker);
      if (!relevantContractIds.has(optionContract.id)) {
        relevantContractIds.add(optionContract.id);
        relevantContracts.push(optionContract);
      }
      continue;
    }

    const asset = requireCatalogAsset(assetsByTicker, position.ticker);
    if (position.assetClass !== asset.class) {
      throw new Error(
        `Position ${position.id} asset class must match catalog asset ${asset.ticker}.`,
      );
    }
    requiredTickers.add(position.ticker);
  }

  validatePath(input.path, requiredTickers, input.durationDays);
  return { assetsByTicker, contractsById, relevantContracts };
}

function validateProjectionInput(
  input: OperationalPortfolioProjectionInput,
): void {
  requireNonBlank(input.account.id, "Account id");
  requireNonBlank(input.account.simulationId, "Account simulation id");
  if (!Array.isArray(input.account.positions)) {
    throw new Error("Account positions must be an array.");
  }
  validateDay(input.account.currentDay, "Account current day");
  if (!Array.isArray(input.contracts)) {
    throw new Error("Option contracts must be an array.");
  }
  if (!Array.isArray(input.assets)) {
    throw new Error("Catalog assets must be an array.");
  }
  if (!Number.isFinite(input.riskFreeRate)) {
    throw new Error("Risk-free rate must be finite.");
  }
  if (!Number.isSafeInteger(input.durationDays) || input.durationDays <= 0) {
    throw new Error("Projection duration must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(input.pathId) || input.pathId < 0) {
    throw new Error("Projection path id must be a non-negative safe integer.");
  }
}

function buildContractsById(
  account: SimulatedAccount,
  contracts: readonly OptionContract[],
): Map<string, OptionContract> {
  const result = new Map<string, OptionContract>();

  for (const contract of contracts) {
    requireNonBlank(contract.id, "Option contract id");
    if (result.has(contract.id)) {
      throw new Error(`Duplicate option contract id: ${contract.id}.`);
    }
    if (
      contract.accountId !== account.id ||
      contract.simulationId !== account.simulationId
    ) {
      throw new Error(
        `Option contract ${contract.id} must belong to the account and simulation.`,
      );
    }
    requireNonBlank(contract.code, `Option contract ${contract.id} code`);
    requireNonBlank(
      contract.underlyingTicker,
      `Option contract ${contract.id} underlying ticker`,
    );
    if (contract.type !== "call" && contract.type !== "put") {
      throw new Error(`Option contract ${contract.id} must be a call or put.`);
    }
    requirePositiveSafeCents(
      contract.strike,
      `Option contract ${contract.id} strike`,
    );
    validateDay(
      contract.expirationDay,
      `Option contract ${contract.id} expiration day`,
    );
    if (contract.exerciseStyle !== "european" || contract.multiplier !== 1) {
      throw new Error(
        `Option contract ${contract.id} must use European exercise and multiplier one.`,
      );
    }
    result.set(contract.id, { ...contract });
  }

  return result;
}

function buildAssetsByTicker(
  assets: readonly Readonly<CatalogAsset>[],
): Map<string, CatalogAsset> {
  const result = new Map<string, CatalogAsset>();

  for (const asset of assets) {
    requireNonBlank(asset.ticker, "Catalog asset ticker");
    if (result.has(asset.ticker)) {
      throw new Error(`Duplicate catalog asset for ${asset.ticker}.`);
    }
    if (asset.class !== "stock" && asset.class !== "etf") {
      throw new Error(`Catalog asset ${asset.ticker} must be stock or ETF.`);
    }
    if (
      !Number.isFinite(asset.volatilityAnnual) ||
      asset.volatilityAnnual < 0 ||
      !Number.isFinite(asset.driftAnnual)
    ) {
      throw new Error(
        `Catalog asset ${asset.ticker} must have finite market metadata.`,
      );
    }
    result.set(asset.ticker, { ...asset });
  }

  return result;
}

function validatePositionIdentity(
  account: SimulatedAccount,
  position: SimulatedPosition,
  seenPositionIds: Set<string>,
): void {
  requireNonBlank(position.id, "Position id");
  if (seenPositionIds.has(position.id)) {
    throw new Error(`Duplicate position id: ${position.id}.`);
  }
  seenPositionIds.add(position.id);
  if (position.accountId !== account.id) {
    throw new Error(
      `Position ${position.id} must belong to account ${account.id}.`,
    );
  }
  if (!Number.isSafeInteger(position.quantity)) {
    throw new Error(`Position ${position.id} quantity must be a safe integer.`);
  }
  requireSafeCents(position.lastPrice, `Position ${position.id} last price`);
}

function validatePositionContractMetadata(
  position: SimulatedPosition,
  contract: OptionContract,
): void {
  if (
    position.assetClass !== contract.type ||
    position.underlyingTicker !== contract.underlyingTicker ||
    position.strike !== contract.strike ||
    position.expirationDay !== contract.expirationDay
  ) {
    throw new Error(
      `Option position ${position.id} metadata must match contract ${contract.id}.`,
    );
  }
}

function validatePath(
  path: CorrelatedPricePath,
  requiredTickers: ReadonlySet<string>,
  durationDays: number,
): void {
  if (!path || !Array.isArray(path.tickers)) {
    throw new Error("Correlated price path tickers must be an array.");
  }
  if (!path.pricesByTicker || typeof path.pricesByTicker !== "object") {
    throw new Error("Correlated price path prices must be an object.");
  }
  const pathTickers = new Set<string>();
  for (const ticker of path.tickers) {
    requireNonBlank(ticker, "Correlated price path ticker");
    if (pathTickers.has(ticker)) {
      throw new Error(`Duplicate correlated price path ticker: ${ticker}.`);
    }
    pathTickers.add(ticker);
    const prices = path.pricesByTicker[ticker];
    if (!Array.isArray(prices) || prices.length < durationDays + 1) {
      throw new Error(
        `Projected prices for ${ticker} must cover ${durationDays + 1} days.`,
      );
    }
    for (let offset = 0; offset <= durationDays; offset += 1) {
      requireProjectedPrice(prices[offset], ticker, offset);
    }
  }

  for (const ticker of requiredTickers) {
    if (!pathTickers.has(ticker)) {
      throw new Error(`Missing projected prices for ${ticker}.`);
    }
  }
}

function priceMapForDay(
  path: CorrelatedPricePath,
  offset: number,
): Record<string, number> {
  return Object.fromEntries(
    path.tickers.map((ticker) => {
      const price = requireProjectedPrice(
        path.pricesByTicker[ticker]?.[offset],
        ticker,
        offset,
      );
      return [ticker, roundMoney(price)];
    }),
  );
}

function markSpotPositions(
  account: SimulatedAccount,
  prices: Record<string, number>,
  day: number,
): SimulatedAccount {
  return {
    ...account,
    currentDay: day,
    positions: account.positions.map((position) => {
      if (isOptionPosition(position)) {
        return { ...position };
      }
      const price = prices[position.ticker];
      if (!Number.isFinite(price) || price <= 0) {
        throw new Error(`Missing projected prices for ${position.ticker}.`);
      }
      return { ...position, lastPrice: price, updatedAtDay: day };
    }),
  };
}

function markOptionPositions(
  input: MarkOptionPositionsInput,
): SimulatedAccount {
  return {
    ...input.account,
    currentDay: input.day,
    positions: input.account.positions.map((position) => {
      if (!isOptionPosition(position)) {
        return { ...position };
      }
      const contractId = requireOptionContractId(position);
      const optionContract = input.contractsById.get(contractId);
      if (!optionContract) {
        throw new Error(
          `Option position ${position.id} references missing contract ${contractId}.`,
        );
      }
      const asset = requireCatalogAsset(
        input.assetsByTicker,
        optionContract.underlyingTicker,
      );
      const spot = input.prices[optionContract.underlyingTicker];
      if (!Number.isFinite(spot) || spot <= 0) {
        throw new Error(
          `Missing projected prices for ${optionContract.underlyingTicker}.`,
        );
      }
      const optionPrice = roundMoney(
        priceEuropeanOption({
          type: optionContract.type,
          spot,
          strike: optionContract.strike,
          daysToExpiration: optionContract.expirationDay - input.day,
          volatility: asset.volatilityAnnual,
          riskFreeRate: input.riskFreeRate,
        }),
      );
      if (!Number.isFinite(optionPrice) || optionPrice < 0) {
        throw new Error(
          `Non-finite option price for contract ${optionContract.id}.`,
        );
      }
      return {
        ...position,
        lastPrice: optionPrice,
        volatilityAnnual: asset.volatilityAnnual,
        updatedAtDay: input.day,
      };
    }),
  };
}

function deterministicIdFactory(
  pathId: number,
  day: number,
): (prefix: string) => string {
  let sequence = 0;
  return (prefix) => `${prefix}-projection-${pathId}-${day}-${++sequence}`;
}

function cloneAccount(account: SimulatedAccount): SimulatedAccount {
  return {
    ...account,
    positions: account.positions.map((position) => ({ ...position })),
  };
}

function requireCatalogAsset(
  assetsByTicker: ReadonlyMap<string, CatalogAsset>,
  ticker: string,
): CatalogAsset {
  const asset = assetsByTicker.get(ticker);
  if (!asset) {
    throw new Error(`Missing catalog asset for ${ticker}.`);
  }
  return asset;
}

function isOptionPosition(position: SimulatedPosition): boolean {
  return position.assetClass === "call" || position.assetClass === "put";
}

function requireOptionContractId(position: SimulatedPosition): string {
  if (
    typeof position.optionContractId !== "string" ||
    position.optionContractId.trim().length === 0
  ) {
    throw new Error(`Option position ${position.id} must reference a contract.`);
  }
  return position.optionContractId;
}

function requireProjectedPrice(
  value: number,
  ticker: string,
  offset: number,
): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(
      `Projected price for ${ticker} at offset ${offset} must be finite and positive.`,
    );
  }
  return value;
}

function validateDay(day: number, label: string): void {
  if (!Number.isSafeInteger(day) || day < 0) {
    throw new Error(`${label} must be a non-negative safe integer.`);
  }
}

function requireNonBlank(value: string, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must not be blank.`);
  }
}

function requirePositiveSafeCents(value: number, label: string): number {
  const cents = requireSafeCents(value, label);
  if (cents <= 0) {
    throw new Error(`${label} must be positive.`);
  }
  return cents;
}

function requireSafeCents(value: number, label: string): number {
  if (!Number.isFinite(value)) {
    throw new Error(`${label} must be finite.`);
  }
  const sign = value < 0 ? -1 : 1;
  const shifted = shiftDecimal(Math.abs(value), 2);
  if (!Number.isSafeInteger(shifted)) {
    throw new Error(`${label} must have safe integer cents.`);
  }
  return sign * shifted;
}

function shiftDecimal(value: number, places: number): number {
  const [coefficient, exponent = "0"] = value.toString().split("e");
  return Number(`${coefficient}e${Number(exponent) + places}`);
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
