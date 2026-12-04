import type { AssetClass, Leg, Portfolio, Side } from "../domain/types";
import type { PricePoint } from "../simulation/scenarioTypes";
import { valueLegAtDay } from "./markToMarket";

export interface ExerciseComparisonRow {
  legId: string;
  assetClass: Extract<AssetClass, "call" | "put">;
  side: Side;
  quantity: number;
  strike: number;
  expirationDay: number;
  exerciseValue: number;
  closeValue: number;
  difference: number;
}

export interface ExerciseComparisonTotals {
  exerciseValue: number;
  closeValue: number;
  difference: number;
}

export interface ExerciseComparisonResult {
  rows: ExerciseComparisonRow[];
  totals: ExerciseComparisonTotals;
}

export function compareExerciseAndClose(
  portfolio: Portfolio,
  point: PricePoint,
  riskFreeRate: number,
): ExerciseComparisonResult {
  const rows = portfolio.legs
    .filter(isOptionLegWithModelInputs)
    .map((leg): ExerciseComparisonRow => {
      const exerciseValue = calculateOptionExerciseValue(leg, point);
      const closeValue = valueLegAtDay(leg, point, riskFreeRate);

      return {
        legId: leg.id,
        assetClass: leg.assetClass,
        side: leg.side,
        quantity: leg.quantity,
        strike: leg.strike,
        expirationDay: leg.expirationDays,
        exerciseValue,
        closeValue,
        difference: roundCurrency(closeValue - exerciseValue),
      };
    });

  const totals = rows.reduce<ExerciseComparisonTotals>(
    (acc, row) => ({
      exerciseValue: roundCurrency(acc.exerciseValue + row.exerciseValue),
      closeValue: roundCurrency(acc.closeValue + row.closeValue),
      difference: roundCurrency(acc.difference + row.difference),
    }),
    { exerciseValue: 0, closeValue: 0, difference: 0 },
  );

  return { rows, totals };
}

export function calculateOptionExerciseValue(
  leg: Leg & { assetClass: "call" | "put"; strike: number },
  point: PricePoint,
): number {
  validateQuantity(leg.quantity);
  validateStrike(leg.strike);
  validateUnderlyingPrice(point.underlyingPrice);

  const direction = leg.side === "buy" ? 1 : -1;
  const intrinsic =
    leg.assetClass === "call"
      ? Math.max(point.underlyingPrice - leg.strike, 0)
      : Math.max(leg.strike - point.underlyingPrice, 0);

  return roundCurrency(intrinsic * leg.quantity * direction);
}

function isOptionLegWithModelInputs(
  leg: Leg,
): leg is Leg & {
  assetClass: "call" | "put";
  strike: number;
  expirationDays: number;
} {
  return (
    (leg.assetClass === "call" || leg.assetClass === "put") &&
    typeof leg.strike === "number" &&
    Number.isFinite(leg.strike) &&
    leg.strike > 0 &&
    typeof leg.expirationDays === "number" &&
    Number.isFinite(leg.expirationDays) &&
    leg.expirationDays >= 0
  );
}

function validateQuantity(quantity: number): void {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Leg quantity must be greater than zero.");
  }
}

function validateStrike(strike: number): void {
  if (!Number.isFinite(strike) || strike <= 0) {
    throw new Error("Option legs require a strike greater than zero for exercise comparison.");
  }
}

function validateUnderlyingPrice(underlyingPrice: number): void {
  if (!Number.isFinite(underlyingPrice) || underlyingPrice <= 0) {
    throw new Error("Price point underlying price must be greater than zero.");
  }
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
