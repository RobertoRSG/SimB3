import { calculateAccountEquity } from "../account/accountValuation";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import type { CatalogAsset } from "../catalog/assetCatalog";
import type { OptionContract } from "../options/optionTypes";
import {
  generateCorrelatedPricePath,
  type CorrelatedPathAsset,
} from "../simulation/correlatedPricePaths";
import { deriveStableSeed } from "../simulation/ohlcGenerator";
import {
  projectOperationalPortfolioPath,
  type OperationalPortfolioPathResult,
} from "./operationalPortfolioProjection";
import {
  buildPortfolioRiskSummary,
  type PortfolioRiskSummary,
} from "./portfolioRiskSummary";

export const OPERATIONAL_MONTE_CARLO_HORIZONS = [30, 90, 180, 252] as const;
export const OPERATIONAL_MONTE_CARLO_SIMULATION_COUNTS = [
  500,
  1000,
  2000,
  5000,
] as const;

export interface OperationalMonteCarloParameters {
  simulationCount: number;
  seed: number;
  durationDays: number;
}

export interface OperationalMonteCarloInput {
  account: SimulatedAccount;
  contracts: readonly OptionContract[];
  assets: readonly Readonly<CatalogAsset>[];
  initialPrices: Readonly<Record<string, number>>;
  riskFreeRate: number;
  parameters: OperationalMonteCarloParameters;
}

export interface OperationalMonteCarloResult {
  parameters: OperationalMonteCarloParameters;
  baseDay: number;
  currentEquity: number;
  currentResult: number;
  summary: PortfolioRiskSummary;
}

interface PreparedInput {
  heldContracts: OptionContract[];
  heldContractsById: ReadonlyMap<string, OptionContract>;
  requiredAssets: CatalogAsset[];
}

export function buildOperationalMonteCarloDefaults(): OperationalMonteCarloParameters {
  return { simulationCount: 1000, seed: 42, durationDays: 30 };
}

export function validateOperationalMonteCarloInput(
  input: OperationalMonteCarloInput,
): void {
  prepareInput(input);
}

export function runOperationalMonteCarloPath(
  input: OperationalMonteCarloInput,
  pathId: number,
): OperationalPortfolioPathResult {
  const prepared = prepareInput(input);
  if (!Number.isSafeInteger(pathId) || pathId < 0) {
    throw new Error("Operational Monte Carlo path id must be a non-negative safe integer.");
  }

  const pathAssets: CorrelatedPathAsset[] = prepared.requiredAssets.map((asset) => ({
    ticker: asset.ticker,
    initialPrice: requireInitialPrice(input.initialPrices, asset.ticker),
    driftAnnual: asset.driftAnnual,
    volatilityAnnual: asset.volatilityAnnual,
  }));
  const path = generateCorrelatedPricePath({
    assets: pathAssets,
    durationDays: input.parameters.durationDays,
    seed: deriveStableSeed(input.parameters.seed, "PATH", pathId, "1"),
  });

  return projectOperationalPortfolioPath({
    account: input.account,
    contracts: prepared.heldContracts,
    assets: prepared.requiredAssets,
    riskFreeRate: input.riskFreeRate,
    path,
    durationDays: input.parameters.durationDays,
    pathId,
  });
}

export function buildOperationalMonteCarloResult(
  input: OperationalMonteCarloInput,
  paths: readonly OperationalPortfolioPathResult[],
): OperationalMonteCarloResult {
  validateOperationalMonteCarloInput(input);
  const currentEquity = calculateAccountEquity(input.account);
  if (!Number.isFinite(currentEquity)) {
    throw new Error("Operational Monte Carlo account equity must be finite.");
  }

  return {
    parameters: { ...input.parameters },
    baseDay: input.account.currentDay,
    currentEquity,
    currentResult: currentEquity - input.account.initialCapital,
    summary: buildPortfolioRiskSummary({
      initialCapital: input.account.initialCapital,
      paths,
    }),
  };
}

export function runOperationalMonteCarlo(
  input: OperationalMonteCarloInput,
): OperationalMonteCarloResult {
  validateOperationalMonteCarloInput(input);
  const paths = Array.from(
    { length: input.parameters.simulationCount },
    (_, pathId) => runOperationalMonteCarloPath(input, pathId),
  );
  return buildOperationalMonteCarloResult(input, paths);
}

export function buildOperationalMonteCarloFingerprint(
  input: OperationalMonteCarloInput,
): string {
  const prepared = prepareInput(input);
  const canonicalJson = JSON.stringify({
    account: {
      initialCapital: input.account.initialCapital,
      cashBalance: input.account.cashBalance,
      currentDay: input.account.currentDay,
      positions: [...input.account.positions]
        .map((position) =>
          canonicalPosition(position, prepared.heldContractsById),
        )
        .sort(compareCanonicalValue),
    },
    contracts: prepared.heldContracts
      .map(canonicalContract)
      .sort(compareCanonicalValue),
    assets: prepared.requiredAssets
      .map((asset) => canonicalAsset(asset))
      .sort(compareByTicker),
    initialPrices: Object.fromEntries(
      prepared.requiredAssets
        .map(
          (asset): [string, number] => [
            asset.ticker,
            requireInitialPrice(input.initialPrices, asset.ticker),
          ],
        )
        .sort(([left], [right]) => compareText(left, right)),
    ),
    riskFreeRate: input.riskFreeRate,
    parameters: canonicalParameters(input.parameters),
  });

  let hash = 0x811c9dc5;
  for (let index = 0; index < canonicalJson.length; index += 1) {
    hash ^= canonicalJson.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function prepareInput(input: OperationalMonteCarloInput): PreparedInput {
  if (!input || typeof input !== "object") {
    throw new Error("Operational Monte Carlo input is required.");
  }
  validateParameters(input.parameters);
  if (!Number.isFinite(input.riskFreeRate)) {
    throw new Error("Operational Monte Carlo risk-free rate must be finite.");
  }
  if (!input.account || !Array.isArray(input.account.positions)) {
    throw new Error("Operational Monte Carlo account positions must be an array.");
  }
  if (input.account.positions.length === 0) {
    throw new Error("Operational Monte Carlo requires at least one position.");
  }
  if (!Array.isArray(input.contracts)) {
    throw new Error("Operational Monte Carlo contracts must be an array.");
  }
  if (!Array.isArray(input.assets)) {
    throw new Error("Operational Monte Carlo assets must be an array.");
  }
  if (!input.initialPrices || typeof input.initialPrices !== "object") {
    throw new Error("Operational Monte Carlo initial prices are required.");
  }

  const contractsById = new Map(input.contracts.map((contract) => [contract.id, contract]));
  const assetsByTicker = new Map(input.assets.map((asset) => [asset.ticker, asset]));
  const heldContracts: OptionContract[] = [];
  const heldContractIds = new Set<string>();
  const requiredTickers = new Set<string>();

  for (const position of input.account.positions) {
    if (isOptionPosition(position)) {
      const contractId = position.optionContractId;
      if (typeof contractId !== "string" || contractId.trim().length === 0) {
        throw new Error(`Option position ${position.id} must reference a contract.`);
      }
      const contract = contractsById.get(contractId);
      if (!contract) {
        throw new Error(`Option position ${position.id} references missing contract ${contractId}.`);
      }
      if (!heldContractIds.has(contract.id)) {
        heldContractIds.add(contract.id);
        heldContracts.push(contract);
      }
      requiredTickers.add(contract.underlyingTicker);
    } else {
      requiredTickers.add(position.ticker);
    }
  }

  const requiredAssets = [...requiredTickers]
    .sort(compareText)
    .map((ticker) => {
      const asset = assetsByTicker.get(ticker);
      if (!asset) {
        throw new Error(`Missing catalog asset for ${ticker}.`);
      }
      requireInitialPrice(input.initialPrices, ticker);
      return asset;
    });

  return { heldContracts, heldContractsById: contractsById, requiredAssets };
}

function validateParameters(parameters: OperationalMonteCarloParameters): void {
  if (!parameters || typeof parameters !== "object") {
    throw new Error("Operational Monte Carlo parameters are required.");
  }
  if (!OPERATIONAL_MONTE_CARLO_SIMULATION_COUNTS.includes(
    parameters.simulationCount as (typeof OPERATIONAL_MONTE_CARLO_SIMULATION_COUNTS)[number],
  )) {
    throw new Error("Operational Monte Carlo simulation count is not supported.");
  }
  if (!OPERATIONAL_MONTE_CARLO_HORIZONS.includes(
    parameters.durationDays as (typeof OPERATIONAL_MONTE_CARLO_HORIZONS)[number],
  )) {
    throw new Error("Operational Monte Carlo duration is not supported.");
  }
  if (!Number.isFinite(parameters.seed) || !Number.isInteger(parameters.seed)) {
    throw new Error("Operational Monte Carlo seed must be a finite integer.");
  }
}

function requireInitialPrice(
  initialPrices: Readonly<Record<string, number>>,
  ticker: string,
): number {
  const price = initialPrices[ticker];
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`Initial price for ${ticker} must be finite and positive.`);
  }
  return price;
}

function isOptionPosition(position: SimulatedPosition): boolean {
  return position.assetClass === "call" || position.assetClass === "put";
}

function canonicalPosition(
  position: SimulatedPosition,
  contractsById: ReadonlyMap<string, OptionContract>,
): Record<string, unknown> {
  if (isOptionPosition(position)) {
    const contract = contractsById.get(position.optionContractId ?? "");
    if (!contract) {
      throw new Error(`Option position ${position.id} references missing contract.`);
    }
    return {
      assetClass: position.assetClass,
      quantity: position.quantity,
      lastPrice: position.lastPrice,
      contract: canonicalContract(contract),
    };
  }

  return {
    ticker: position.ticker,
    assetClass: position.assetClass,
    quantity: position.quantity,
    lastPrice: position.lastPrice,
  };
}

function canonicalContract(contract: OptionContract): Record<string, unknown> {
  return {
    underlyingTicker: contract.underlyingTicker,
    type: contract.type,
    strike: contract.strike,
    expirationDay: contract.expirationDay,
  };
}

function canonicalAsset(asset: CatalogAsset): Record<string, unknown> {
  return {
    ticker: asset.ticker,
    class: asset.class,
    volatilityAnnual: asset.volatilityAnnual,
    driftAnnual: asset.driftAnnual,
  };
}

function canonicalParameters(
  parameters: OperationalMonteCarloParameters,
): OperationalMonteCarloParameters {
  return {
    simulationCount: parameters.simulationCount,
    seed: parameters.seed,
    durationDays: parameters.durationDays,
  };
}

function compareCanonicalValue(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): number {
  return compareText(JSON.stringify(left), JSON.stringify(right));
}

function compareByTicker(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): number {
  return compareText(String(left.ticker), String(right.ticker));
}

function compareText(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}
