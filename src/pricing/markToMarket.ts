import type { Leg } from "../domain/types";
import { priceEuropeanOption } from "./blackScholes";
import type { PricePoint } from "../simulation/scenarioTypes";

export function valueLegAtDay(
  leg: Leg,
  point: PricePoint,
  riskFreeRate: number,
): number {
  validatePoint(point);

  if (!Number.isFinite(riskFreeRate)) {
    throw new Error("Risk-free rate must be finite.");
  }

  const direction = leg.side === "buy" ? 1 : -1;

  if (leg.assetClass === "stock" || leg.assetClass === "etf") {
    validateQuantity(leg.quantity);
    return roundCurrency(point.underlyingPrice * leg.quantity * direction);
  }

  validateOptionLeg(leg);

  const remainingDays = Math.max((leg.expirationDays ?? 0) - point.day, 0);
  const optionPrice = priceEuropeanOption({
    type: leg.assetClass,
    spot: point.underlyingPrice,
    strike: leg.strike,
    daysToExpiration: remainingDays,
    volatility: point.volatilityAnnual,
    riskFreeRate,
  });

  return roundCurrency(optionPrice * leg.quantity * direction);
}

function validatePoint(point: PricePoint): void {
  if (!Number.isFinite(point.underlyingPrice) || point.underlyingPrice <= 0) {
    throw new Error("Price point underlying price must be greater than zero.");
  }

  if (!Number.isFinite(point.volatilityAnnual) || point.volatilityAnnual < 0) {
    throw new Error("Price point volatility must be greater than or equal to zero.");
  }

  if (!Number.isFinite(point.day) || point.day < 0) {
    throw new Error("Price point day must be greater than or equal to zero.");
  }
}

function validateOptionLeg(leg: Leg): asserts leg is Leg & {
  strike: number;
  expirationDays: number;
} {
  validateQuantity(leg.quantity);

  if (leg.strike === null || !Number.isFinite(leg.strike) || leg.strike <= 0) {
    throw new Error("Option legs require a strike greater than zero for mark-to-market valuation.");
  }

  if (
    leg.expirationDays === null ||
    !Number.isFinite(leg.expirationDays) ||
    leg.expirationDays < 0
  ) {
    throw new Error(
      "Option legs require expiration days greater than or equal to zero for mark-to-market valuation.",
    );
  }
}

function validateQuantity(quantity: number): void {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Leg quantity must be greater than zero.");
  }
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
