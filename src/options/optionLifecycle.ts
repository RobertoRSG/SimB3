import { calculateAccountEquity } from "../account/accountValuation";
import type {
  SimulatedAccount,
  SimulatedPosition,
  TimelineEvent,
} from "../account/accountTypes";
import type { CatalogAsset } from "../catalog/assetCatalog";
import { createLocalId } from "../domain/ids";
import type { OptionContract, OptionQuote } from "./optionTypes";

type IdFactory = (prefix: string) => string;

export interface RepriceOptionPositionsInput {
  account: SimulatedAccount;
  quotes: OptionQuote[];
  day: number;
  updatedAt?: string;
}

export function repriceOptionPositions(
  input: RepriceOptionPositionsInput,
): SimulatedAccount {
  validateDay(input.day);
  validateAccountIdentity(input.account);
  if (!Array.isArray(input.quotes)) {
    throw new Error("Option quotes must be an array.");
  }

  const quotesByContract = new Map<string, OptionQuote>();
  for (const quote of input.quotes) {
    validateQuote(input.account, quote, input.day);
    if (quotesByContract.has(quote.contractId)) {
      throw new Error(`Duplicate option quote for contract ${quote.contractId}.`);
    }
    quotesByContract.set(quote.contractId, quote);
  }

  const seenPositionIds = new Set<string>();
  const matchedQuoteContracts = new Set<string>();
  const positions = input.account.positions.map((position) => {
    validatePositionOwnership(input.account, position, seenPositionIds);
    if (!isOptionPosition(position)) {
      return { ...position };
    }
    const contractId = requireOptionContractId(position);
    const quote = quotesByContract.get(contractId);
    if (!quote) {
      throw new Error(`Missing option quote for contract ${contractId}.`);
    }
    matchedQuoteContracts.add(contractId);
    return {
      ...position,
      lastPrice: quote.marketPrice,
      volatilityAnnual: quote.volatilityAnnual,
      updatedAtDay: input.day,
    };
  });
  if (matchedQuoteContracts.size !== quotesByContract.size) {
    const unmatchedContractId = [...quotesByContract.keys()].find(
      (contractId) => !matchedQuoteContracts.has(contractId),
    );
    throw new Error(`Option quote for contract ${unmatchedContractId} does not match an option position.`);
  }

  return {
    ...input.account,
    currentDay: input.day,
    positions,
    updatedAt: input.updatedAt ?? input.account.updatedAt,
  };
}

export interface SettleExpiredOptionsInput {
  account: SimulatedAccount;
  contracts: OptionContract[];
  underlyingPrices: Record<string, number>;
  underlyingAssets: CatalogAsset[];
  day: number;
  createdAt?: string;
  idFactory?: IdFactory;
}

export interface SettleExpiredOptionsResult {
  account: SimulatedAccount;
  events: TimelineEvent[];
}

interface ExpirationItem {
  position: SimulatedPosition;
  contract: OptionContract;
  spot: number;
  strikeCents: number;
  spotCents: number;
  underlyingDelta: number;
  cashDeltaCents: number;
  exercised: boolean;
  asset: CatalogAsset | null;
}

export function settleExpiredOptions(
  input: SettleExpiredOptionsInput,
): SettleExpiredOptionsResult {
  const prepared = prepareSettlements(input);
  if (prepared.length === 0) {
    return { account: cloneAccount(input.account), events: [] };
  }
  const createdAt = input.createdAt ?? new Date().toISOString();
  const idFactory = input.idFactory ?? createLocalId;
  let nextAccount = cloneAccount(input.account);
  nextAccount.currentDay = input.day;
  nextAccount.updatedAt = createdAt;
  const events: TimelineEvent[] = [];

  for (const item of prepared) {
    nextAccount.positions = nextAccount.positions.filter(
      (position) => position.id !== item.position.id,
    );
    if (item.exercised) {
      nextAccount = applyPhysicalDelivery(
        nextAccount,
        item,
        input.day,
        createdAt,
        idFactory,
      );
    }

    const cashImpact = centsToMoney(item.cashDeltaCents);
    events.push({
      id: idFactory("event"),
      simulationId: nextAccount.simulationId,
      accountId: nextAccount.id,
      day: input.day,
      kind: item.exercised ? "option_exercised" : "option_expired",
      label: item.exercised ? "Opcao exercida" : "Opcao expirada",
      detail: item.exercised
        ? `${item.contract.code} exercida com entrega fisica de ${item.underlyingDelta} ${item.contract.underlyingTicker}.`
        : `${item.contract.code} expirou sem valor.`,
      cashImpact,
      portfolioValueAfter: calculateAccountEquity(nextAccount),
      createdAt,
      metadata: {
        optionContractId: item.contract.id,
        underlyingTicker: item.contract.underlyingTicker,
        optionType: item.contract.type,
        strike: item.contract.strike,
        expirationDay: item.contract.expirationDay,
        signedQuantity: item.position.quantity,
        exercised: item.exercised,
        underlyingDelta: item.underlyingDelta,
      },
    });
  }

  return { account: nextAccount, events };
}

function prepareSettlements(input: SettleExpiredOptionsInput): ExpirationItem[] {
  validateDay(input.day);
  validateAccountIdentity(input.account);
  if (!Array.isArray(input.contracts)) throw new Error("Option contracts must be an array.");
  if (!Array.isArray(input.underlyingAssets)) throw new Error("Underlying assets must be an array.");
  if (!input.underlyingPrices || typeof input.underlyingPrices !== "object") {
    throw new Error("Underlying prices must be an object.");
  }
  requireSafeCents(input.account.cashBalance, "Account cash");

  const contracts = validateContracts(input.account, input.contracts);
  const assets = validateAssets(input.underlyingAssets);
  const seenPositionIds = new Set<string>();
  const spotKeys = new Set<string>();
  const prepared: ExpirationItem[] = [];

  for (const position of input.account.positions) {
    validatePositionOwnership(input.account, position, seenPositionIds);
    requireSafeInteger(position.quantity, `Position ${position.id} quantity`);
    requireSafeCents(position.lastPrice, `Position ${position.id} last price`);
    if (!isOptionPosition(position)) {
      if (position.assetClass === "stock" || position.assetClass === "etf") {
        const key = `${position.assetClass}:${position.ticker}`;
        if (spotKeys.has(key)) {
          throw new Error(`Multiple spot positions exist for ${position.ticker}.`);
        }
        spotKeys.add(key);
        requireSafeCents(position.averagePrice, `Position ${position.id} average price`);
      }
      continue;
    }

    const contractId = requireOptionContractId(position);
    const optionContract = contracts.get(contractId);
    if (!optionContract) {
      throw new Error(`Option position ${position.id} references missing contract ${contractId}.`);
    }
    validatePositionContractMetadata(position, optionContract);
    if (optionContract.expirationDay < input.day) {
      throw new Error(`Option position ${position.id} is overdue from day ${optionContract.expirationDay}.`);
    }
    if (optionContract.expirationDay !== input.day) continue;
    if (position.quantity === 0) {
      throw new Error(`Option position ${position.id} quantity must not be zero.`);
    }

    const spot = input.underlyingPrices[optionContract.underlyingTicker];
    if (!Number.isFinite(spot) || spot <= 0) {
      throw new Error(`Underlying price for ${optionContract.underlyingTicker} must be finite and positive.`);
    }
    const spotCents = requireSafeCents(spot, `Underlying price for ${optionContract.underlyingTicker}`);
    const strikeCents = requirePositiveSafeCents(optionContract.strike, `Contract ${contractId} strike`);
    const exercised = optionContract.type === "call"
      ? spot > optionContract.strike
      : spot < optionContract.strike;
    const underlyingDelta = exercised
      ? optionContract.type === "call" ? position.quantity : safeNegate(position.quantity, `Underlying delivery for ${position.id}`)
      : 0;
    const cashDeltaCents = exercised
      ? safeNegate(
          safeMultiply(underlyingDelta, strikeCents, `Cash delivery for ${position.id} must have safe integer cents.`),
          `Cash delivery for ${position.id}`,
        )
      : 0;
    const asset = exercised ? assets.get(optionContract.underlyingTicker) ?? null : null;
    if (exercised && !asset) {
      throw new Error(`Missing catalog asset for ${optionContract.underlyingTicker}.`);
    }
    if (asset && asset.class !== "stock" && asset.class !== "etf") {
      throw new Error(`Catalog asset ${asset.ticker} must be stock or ETF.`);
    }
    prepared.push({ position, contract: optionContract, spot, strikeCents, spotCents, underlyingDelta, cashDeltaCents, exercised, asset });
  }

  prepared.sort(compareExpirationItems);
  validateProjectedSettlements(input.account, prepared, input.day);
  return prepared;
}

function validateProjectedSettlements(
  account: SimulatedAccount,
  items: ExpirationItem[],
  day: number,
): void {
  let projected = cloneAccount(account);
  projected.currentDay = day;
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    projected.positions = projected.positions.filter((position) => position.id !== item.position.id);
    if (item.exercised) {
      projected = applyPhysicalDelivery(projected, item, day, projected.updatedAt, () => `projected-position-${index}`);
    }
    validateEquityCents(projected);
  }
}

function applyPhysicalDelivery(
  account: SimulatedAccount,
  item: ExpirationItem,
  day: number,
  updatedAt: string,
  idFactory: IdFactory,
): SimulatedAccount {
  const cashCents = requireSafeCents(account.cashBalance, "Account cash");
  const nextCashCents = safeAdd(cashCents, item.cashDeltaCents, "Resulting cash must have safe integer cents.");
  const matches = account.positions.filter(
    (position) =>
      (position.assetClass === "stock" || position.assetClass === "etf") &&
      position.ticker === item.contract.underlyingTicker,
  );
  if (matches.length > 1) {
    throw new Error(`Multiple spot positions exist for ${item.contract.underlyingTicker}.`);
  }

  const existing = matches[0];
  const otherPositions = account.positions
    .filter((position) => position !== existing)
    .map((position) => ({ ...position }));
  const nextSpot = existing
    ? updateSpotPosition(existing, item, day)
    : createSpotPosition(account, item, day, idFactory);

  return {
    ...account,
    cashBalance: centsToMoney(nextCashCents),
    positions: nextSpot ? [...otherPositions, nextSpot] : otherPositions,
    updatedAt,
  };
}

function updateSpotPosition(
  position: SimulatedPosition,
  item: ExpirationItem,
  day: number,
): SimulatedPosition | null {
  requireSafeInteger(position.quantity, `Position ${position.id} quantity`);
  const nextQuantity = safeAdd(position.quantity, item.underlyingDelta, `Resulting spot quantity for ${position.ticker} must be safe.`);
  if (nextQuantity === 0) return null;
  const crossed = Math.sign(position.quantity) !== Math.sign(nextQuantity);
  const sameDirection = Math.sign(position.quantity) === Math.sign(item.underlyingDelta);
  let averagePrice = position.averagePrice;
  if (crossed) {
    averagePrice = item.contract.strike;
  } else if (sameDirection) {
    const currentAverageCents = requireSafeCents(position.averagePrice, `Position ${position.id} average price`);
    const currentCost = safeMultiply(Math.abs(position.quantity), currentAverageCents, `Spot cost for ${position.ticker} must be safe.`);
    const addedCost = safeMultiply(Math.abs(item.underlyingDelta), item.strikeCents, `Spot delivery cost for ${position.ticker} must be safe.`);
    averagePrice = centsToMoney(Math.round(safeAdd(currentCost, addedCost, `Spot total cost for ${position.ticker} must be safe.`) / Math.abs(nextQuantity)));
  }
  return {
    ...position,
    quantity: nextQuantity,
    averagePrice,
    lastPrice: item.spot,
    openedAtDay: crossed ? day : position.openedAtDay,
    updatedAtDay: day,
  };
}

function createSpotPosition(
  account: SimulatedAccount,
  item: ExpirationItem,
  day: number,
  idFactory: IdFactory,
): SimulatedPosition {
  const asset = item.asset;
  if (!asset) throw new Error(`Missing catalog asset for ${item.contract.underlyingTicker}.`);
  return {
    id: idFactory("position"),
    accountId: account.id,
    ticker: asset.ticker,
    name: asset.name,
    assetClass: asset.class,
    sector: asset.sector,
    quantity: item.underlyingDelta,
    averagePrice: item.contract.strike,
    lastPrice: item.spot,
    volatilityAnnual: asset.volatilityAnnual,
    driftAnnual: asset.driftAnnual,
    openedAtDay: day,
    updatedAtDay: day,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
  };
}

function validateContracts(account: SimulatedAccount, contracts: OptionContract[]): Map<string, OptionContract> {
  const result = new Map<string, OptionContract>();
  for (const contract of contracts) {
    requireNonBlank(contract.id, "Option contract id");
    if (result.has(contract.id)) throw new Error(`Duplicate option contract id: ${contract.id}.`);
    if (contract.accountId !== account.id || contract.simulationId !== account.simulationId) {
      throw new Error(`Option contract ${contract.id} must belong to the account and simulation.`);
    }
    if (contract.type !== "call" && contract.type !== "put") throw new Error(`Option contract ${contract.id} must be a call or put.`);
    requireNonBlank(contract.underlyingTicker, `Option contract ${contract.id} underlying ticker`);
    requirePositiveSafeCents(contract.strike, `Option contract ${contract.id} strike`);
    validateDay(contract.expirationDay, `Option contract ${contract.id} expiration day`);
    if (contract.exerciseStyle !== "european" || contract.multiplier !== 1) {
      throw new Error(`Option contract ${contract.id} must use European exercise and multiplier one.`);
    }
    result.set(contract.id, contract);
  }
  return result;
}

function validateAssets(assets: CatalogAsset[]): Map<string, CatalogAsset> {
  const result = new Map<string, CatalogAsset>();
  for (const asset of assets) {
    requireNonBlank(asset.ticker, "Catalog asset ticker");
    if (result.has(asset.ticker)) throw new Error(`Duplicate catalog asset for ${asset.ticker}.`);
    if (!Number.isFinite(asset.volatilityAnnual) || !Number.isFinite(asset.driftAnnual)) {
      throw new Error(`Catalog asset ${asset.ticker} must have finite market metadata.`);
    }
    result.set(asset.ticker, { ...asset });
  }
  return result;
}

function validateQuote(account: SimulatedAccount, quote: OptionQuote, day: number): void {
  requireNonBlank(quote.id, "Option quote id");
  requireNonBlank(quote.contractId, "Option quote contract id");
  if (quote.accountId !== account.id || quote.simulationId !== account.simulationId) {
    throw new Error(`Option quote ${quote.id} must belong to the account and simulation.`);
  }
  if (quote.day !== day) throw new Error(`Option quote ${quote.id} must match day ${day}.`);
  if (!Number.isFinite(quote.marketPrice) || quote.marketPrice < 0) {
    throw new Error(`Option quote ${quote.id} market price must be finite and non-negative.`);
  }
  requireSafeCents(quote.marketPrice, `Option quote ${quote.id} market price`);
  if (!Number.isFinite(quote.volatilityAnnual) || quote.volatilityAnnual < 0) {
    throw new Error(`Option quote ${quote.id} volatility must be finite and non-negative.`);
  }
}

function validatePositionContractMetadata(position: SimulatedPosition, contract: OptionContract): void {
  if (
    position.assetClass !== contract.type ||
    position.underlyingTicker !== contract.underlyingTicker ||
    position.strike !== contract.strike ||
    position.expirationDay !== contract.expirationDay
  ) {
    throw new Error(`Option position ${position.id} metadata must match contract ${contract.id}.`);
  }
}

function validateAccountIdentity(account: SimulatedAccount): void {
  requireNonBlank(account.id, "Account id");
  requireNonBlank(account.simulationId, "Account simulation id");
  if (!Array.isArray(account.positions)) throw new Error("Account positions must be an array.");
}

function validatePositionOwnership(account: SimulatedAccount, position: SimulatedPosition, seen: Set<string>): void {
  requireNonBlank(position.id, "Position id");
  if (seen.has(position.id)) throw new Error(`Duplicate position id: ${position.id}.`);
  seen.add(position.id);
  if (position.accountId !== account.id) throw new Error(`Position ${position.id} must belong to account ${account.id}.`);
}

function validateEquityCents(account: SimulatedAccount): void {
  let equity = requireSafeCents(account.cashBalance, "Account cash");
  for (const position of account.positions) {
    const value = safeMultiply(position.quantity, requireSafeCents(position.lastPrice, `Position ${position.id} last price`), `Position ${position.id} value must have safe integer cents.`);
    equity = safeAdd(equity, value, "Account equity must have safe integer cents.");
  }
}

function compareExpirationItems(left: ExpirationItem, right: ExpirationItem): number {
  return compareText(left.contract.underlyingTicker, right.contract.underlyingTicker)
    || compareText(left.contract.type, right.contract.type)
    || left.contract.strike - right.contract.strike
    || compareText(left.contract.id, right.contract.id)
    || compareText(left.position.id, right.position.id);
}

function isOptionPosition(position: SimulatedPosition): boolean {
  return position.assetClass === "call" || position.assetClass === "put";
}

function requireOptionContractId(position: SimulatedPosition): string {
  if (typeof position.optionContractId !== "string" || position.optionContractId.trim().length === 0) {
    throw new Error(`Option position ${position.id} must reference a contract.`);
  }
  return position.optionContractId;
}

function validateDay(day: number, label = "Day"): void {
  if (!Number.isSafeInteger(day) || day < 0) throw new Error(`${label} must be a non-negative safe integer.`);
}

function requireNonBlank(value: string, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) throw new Error(`${label} must not be blank.`);
}

function requireSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(`${label} must be a safe integer.`);
}

function requirePositiveSafeCents(value: number, label: string): number {
  const cents = requireSafeCents(value, label);
  if (cents <= 0) throw new Error(`${label} must be positive.`);
  return cents;
}

function requireSafeCents(value: number, label: string): number {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite.`);
  const sign = value < 0 ? -1 : 1;
  const shifted = shiftDecimal(Math.abs(value), 2);
  if (!Number.isSafeInteger(shifted)) throw new Error(`${label} must have safe integer cents.`);
  return sign * shifted;
}

function shiftDecimal(value: number, places: number): number {
  const [coefficient, exponent = "0"] = value.toString().split("e");
  return Number(`${coefficient}e${Number(exponent) + places}`);
}

function safeMultiply(left: number, right: number, message: string): number {
  const result = left * right;
  if (!Number.isSafeInteger(result)) throw new Error(message);
  return result;
}

function safeAdd(left: number, right: number, message: string): number {
  const result = left + right;
  if (!Number.isSafeInteger(result)) throw new Error(message);
  return result;
}

function safeNegate(value: number, label: string): number {
  const result = -value;
  if (!Number.isSafeInteger(result)) throw new Error(`${label} must be a safe integer.`);
  return result;
}

function centsToMoney(cents: number): number {
  return cents / 100;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function cloneAccount(account: SimulatedAccount): SimulatedAccount {
  return { ...account, positions: account.positions.map((position) => ({ ...position })) };
}
