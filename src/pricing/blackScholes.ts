import { normalCdf } from "./normal";

const DAYS_PER_YEAR = 365;

export type OptionType = "call" | "put";

export interface BlackScholesInput {
  type: OptionType;
  spot: number;
  strike: number;
  daysToExpiration: number;
  volatility: number;
  riskFreeRate: number;
}

export interface BlackScholesTerms {
  d1: number;
  d2: number;
  timeYears: number;
  discountedStrike: number;
}

export function validateBlackScholesInput(input: BlackScholesInput): void {
  if (
    !Number.isFinite(input.spot) ||
    !Number.isFinite(input.strike) ||
    input.spot <= 0 ||
    input.strike <= 0
  ) {
    throw new Error("Spot and strike must be finite numbers greater than zero.");
  }
  if (!Number.isFinite(input.daysToExpiration)) {
    throw new Error("Days to expiration must be finite.");
  }
  if (!Number.isFinite(input.volatility) || input.volatility < 0) {
    throw new Error("Volatility must be a finite non-negative number.");
  }
  if (!Number.isFinite(input.riskFreeRate)) {
    throw new Error("Risk-free rate must be finite.");
  }
}

export function calculateBlackScholesTerms(input: BlackScholesInput): BlackScholesTerms {
  const { spot, strike, daysToExpiration, volatility, riskFreeRate } = input;

  validateBlackScholesInput(input);
  if (daysToExpiration <= 0 || volatility <= 0) {
    throw new Error("Black-Scholes terms require positive time and volatility.");
  }

  const timeYears = daysToExpiration / DAYS_PER_YEAR;
  const discountedStrike = strike * Math.exp(-riskFreeRate * timeYears);
  const sqrtTime = Math.sqrt(timeYears);
  const d1 =
    (Math.log(spot / strike) + (riskFreeRate + 0.5 * volatility ** 2) * timeYears) /
    (volatility * sqrtTime);

  return {
    d1,
    d2: d1 - volatility * sqrtTime,
    timeYears,
    discountedStrike,
  };
}

export function priceEuropeanOption(input: BlackScholesInput): number {
  const { type, spot, strike, daysToExpiration, volatility, riskFreeRate } = input;

  validateBlackScholesInput(input);

  if (daysToExpiration <= 0) {
    return intrinsicValue(type, spot, strike);
  }

  if (volatility <= 0) {
    const timeYears = daysToExpiration / DAYS_PER_YEAR;
    const discountedStrike = strike * Math.exp(-riskFreeRate * timeYears);
    return zeroVolatilityLimit(type, spot, discountedStrike);
  }

  const { d1, d2, discountedStrike } = calculateBlackScholesTerms(input);

  if (type === "call") {
    return spot * normalCdf(d1) - discountedStrike * normalCdf(d2);
  }

  return discountedStrike * normalCdf(-d2) - spot * normalCdf(-d1);
}

export function intrinsicValue(type: OptionType, spot: number, strike: number): number {
  if (type === "call") {
    return Math.max(spot - strike, 0);
  }

  return Math.max(strike - spot, 0);
}

function zeroVolatilityLimit(
  type: OptionType,
  spot: number,
  discountedStrike: number,
): number {
  if (type === "call") {
    return Math.max(spot - discountedStrike, 0);
  }

  return Math.max(discountedStrike - spot, 0);
}
