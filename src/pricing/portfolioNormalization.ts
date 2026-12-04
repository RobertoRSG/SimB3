import type { Leg, Portfolio, Simulation } from "../domain/types";
import { priceEuropeanOption } from "./blackScholes";

export function repriceOptionLegs(portfolio: Portfolio, simulation: Simulation): Portfolio {
  return {
    ...portfolio,
    legs: portfolio.legs.map((leg) => repriceOptionLeg(leg, simulation)),
  };
}

export function buildPayoffPortfolio(portfolio: Portfolio): Portfolio {
  return {
    ...portfolio,
    legs: portfolio.legs.filter((leg) => !hasInvalidOptionModelInputs(leg)),
  };
}

export function countInvalidOptionLegs(portfolio: Portfolio): number {
  return portfolio.legs.filter(hasInvalidOptionModelInputs).length;
}

export function repriceOptionLeg(leg: Leg, simulation: Simulation): Leg {
  if (leg.assetClass !== "call" && leg.assetClass !== "put") {
    return leg;
  }

  if (
    !isPositiveFinite(simulation.baseAsset.initialPrice) ||
    !isPositiveFinite(leg.strike) ||
    !isNonNegativeFinite(leg.expirationDays) ||
    !isNonNegativeFinite(leg.volatility) ||
    !isFiniteNumber(simulation.riskFreeRate)
  ) {
    return {
      ...leg,
      theoreticalPrice: null,
      entryPrice: leg.manualPriceOverride ?? 0,
    };
  }

  const theoreticalPrice = priceEuropeanOption({
    type: leg.assetClass,
    spot: simulation.baseAsset.initialPrice,
    strike: leg.strike,
    daysToExpiration: leg.expirationDays,
    volatility: leg.volatility,
    riskFreeRate: simulation.riskFreeRate,
  });

  return {
    ...leg,
    theoreticalPrice,
    entryPrice: leg.manualPriceOverride ?? theoreticalPrice,
  };
}

function hasInvalidOptionModelInputs(leg: Leg): boolean {
  if (leg.assetClass !== "call" && leg.assetClass !== "put") {
    return false;
  }

  return (
    !isPositiveFinite(leg.strike) ||
    !isNonNegativeFinite(leg.expirationDays) ||
    !isNonNegativeFinite(leg.volatility)
  );
}

function isPositiveFinite(value: number | null): value is number {
  return isFiniteNumber(value) && value > 0;
}

function isNonNegativeFinite(value: number | null): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isFiniteNumber(value: number | null): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
