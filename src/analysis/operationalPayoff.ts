import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import type { AnalysisBound } from "./analysisTypes";
import { buildPayoffDiagnostics } from "./payoffDiagnostics";
import type { PayoffPoint } from "../pricing/portfolio";

export interface OperationalPayoffAnalysis {
  selectedTicker: string;
  referencePrice: number;
  positionCount: number;
  points: PayoffPoint[];
  payoffAtReference: number;
  breakevens: number[];
  maxGain: AnalysisBound;
  maxLoss: AnalysisBound;
  expirationDays: number[];
  hasMixedExpirations: boolean;
}

export interface BuildOperationalPayoffAnalysisInput {
  account: SimulatedAccount;
  selectedTicker: string;
  referencePrice: number;
}

export function buildOperationalPayoffAnalysis({
  account,
  selectedTicker,
  referencePrice,
}: BuildOperationalPayoffAnalysisInput): OperationalPayoffAnalysis {
  const ticker = selectedTicker.trim().toUpperCase();
  requireNonNegativeFinite(referencePrice, "Operational payoff reference price");
  const positions = account.positions.filter(
    (position) => position.quantity !== 0 && belongsToUnderlying(position, ticker),
  );
  const expirationDays = [
    ...new Set(
      positions.flatMap((position) =>
        (position.assetClass === "call" || position.assetClass === "put") &&
        position.expirationDay !== null
          ? [position.expirationDay]
          : [],
      ),
    ),
  ].sort((left, right) => left - right);

  if (positions.length === 0) {
    const diagnostics = buildPayoffDiagnostics([], referencePrice);
    return {
      selectedTicker: ticker,
      referencePrice,
      positionCount: 0,
      points: [],
      payoffAtReference: 0,
      breakevens: [],
      maxGain: diagnostics.maxGain,
      maxLoss: diagnostics.maxLoss,
      expirationDays,
      hasMixedExpirations: false,
    };
  }

  const prices = buildOperationalPayoffPriceRange(positions, referencePrice);
  const points = prices.map((price) => ({
    price,
    payoff: roundCurrency(
      positions.reduce(
        (total, position) => total + calculateOperationalPositionPayoff(position, price),
        0,
      ),
    ),
  }));
  const diagnostics = buildPayoffDiagnostics(points, referencePrice);

  return {
    selectedTicker: ticker,
    referencePrice,
    positionCount: positions.length,
    points,
    payoffAtReference: roundCurrency(
      positions.reduce(
        (total, position) =>
          total + calculateOperationalPositionPayoff(position, referencePrice),
        0,
      ),
    ),
    breakevens: diagnostics.breakevens,
    maxGain: diagnostics.maxGain,
    maxLoss: diagnostics.maxLoss,
    expirationDays,
    hasMixedExpirations: expirationDays.length > 1,
  };
}

export function calculateOperationalPositionPayoff(
  position: SimulatedPosition,
  finalUnderlyingPrice: number,
): number {
  requireNonNegativeFinite(finalUnderlyingPrice, "Operational payoff scenario price");
  requireFinite(position.quantity, "Operational payoff position quantity");
  requireFinite(position.averagePrice, "Operational payoff average price");

  if (position.assetClass === "stock" || position.assetClass === "etf") {
    return roundCurrency(
      (finalUnderlyingPrice - position.averagePrice) * position.quantity,
    );
  }

  if (position.strike === null || !Number.isFinite(position.strike) || position.strike <= 0) {
    throw new Error("Operational payoff option position requires a positive strike.");
  }

  const intrinsic =
    position.assetClass === "call"
      ? Math.max(finalUnderlyingPrice - position.strike, 0)
      : Math.max(position.strike - finalUnderlyingPrice, 0);

  return roundCurrency((intrinsic - position.averagePrice) * position.quantity);
}

function buildOperationalPayoffPriceRange(
  positions: readonly SimulatedPosition[],
  referencePrice: number,
): number[] {
  const anchors = [
    referencePrice,
    ...positions.map((position) => position.averagePrice),
    ...positions.flatMap((position) => (position.strike === null ? [] : [position.strike])),
  ].filter((value) => Number.isFinite(value) && value >= 0);
  const upperBound = Math.max(1, ...anchors) * 2;
  const steps = 180;
  const values = new Set<number>([0, ...anchors.map(roundPrice)]);

  for (let index = 0; index <= steps; index += 1) {
    values.add(roundPrice((upperBound * index) / steps));
  }

  return [...values].sort((left, right) => left - right);
}

function belongsToUnderlying(position: SimulatedPosition, ticker: string): boolean {
  if (position.assetClass === "stock" || position.assetClass === "etf") {
    return position.ticker.trim().toUpperCase() === ticker;
  }
  return position.underlyingTicker?.trim().toUpperCase() === ticker;
}

function requireNonNegativeFinite(value: number, label: string): void {
  requireFinite(value, label);
  if (value < 0) throw new Error(`${label} must be non-negative.`);
}

function requireFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite.`);
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundPrice(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
