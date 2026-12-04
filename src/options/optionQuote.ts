import { calculateOptionMetrics } from "./optionMetrics";
import type { OptionContract, OptionQuote } from "./optionTypes";

export interface BuildOptionQuoteInput {
  contract: OptionContract;
  day: number;
  spot: number;
  volatility: number;
  riskFreeRate: number;
  seed: number;
}

export function buildOptionQuote(input: BuildOptionQuoteInput): OptionQuote {
  validateInput(input);

  const metrics = calculateOptionMetrics({
    type: input.contract.type,
    spot: input.spot,
    strike: input.contract.strike,
    daysToExpiration: input.contract.expirationDay - input.day,
    volatility: input.volatility,
    riskFreeRate: input.riskFreeRate,
  });
  const marketPrice = buildMarketPrice(input, metrics.theoreticalPrice, metrics.intrinsicValue);

  return {
    id: `${input.contract.id}:${input.day}`,
    contractId: input.contract.id,
    simulationId: input.contract.simulationId,
    accountId: input.contract.accountId,
    day: input.day,
    underlyingPrice: input.spot,
    marketPrice,
    theoreticalPrice: metrics.theoreticalPrice,
    intrinsicValue: metrics.intrinsicValue,
    timeValue: metrics.timeValue,
    delta: metrics.delta,
    theta: metrics.theta,
    volatilityAnnual: input.volatility,
    moneyness: metrics.moneyness,
  };
}

function validateInput(input: BuildOptionQuoteInput): void {
  if (
    !Number.isInteger(input.day) ||
    input.day < 0 ||
    input.day > input.contract.expirationDay
  ) {
    throw new Error("Day must be a non-negative integer no later than expiration.");
  }
  if (!Number.isFinite(input.seed) || !Number.isInteger(input.seed)) {
    throw new Error("Seed must be a finite integer.");
  }
  requireNonBlank(input.contract.simulationId, "Simulation id");
  requireNonBlank(input.contract.accountId, "Account id");
}

function requireNonBlank(value: string, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must not be blank.`);
  }
}

function stableHash(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function buildMarketPrice(
  input: BuildOptionQuoteInput,
  theoreticalPrice: number,
  intrinsicValue: number,
): number {
  if (input.day === input.contract.expirationDay) {
    return intrinsicValue;
  }

  const basisPoints = stableHash(`${input.contract.id}:${input.day}:${input.seed}`) % 601 - 300;
  const timeYears = (input.contract.expirationDay - input.day) / 365;
  const discountedStrike =
    input.contract.strike * Math.exp(-input.riskFreeRate * timeYears);
  const spotCents = toExactInputCents(input.spot);
  const strikeCents = toExactInputCents(input.contract.strike);
  let minimumTradableCents: number;
  let maximumTradableCents: number;

  if (input.riskFreeRate === 0 && spotCents !== null && strikeCents !== null) {
    const europeanLowerCents =
      input.contract.type === "call"
        ? Math.max(0, spotCents - strikeCents)
        : Math.max(0, strikeCents - spotCents);
    minimumTradableCents = Math.max(1, europeanLowerCents);
    maximumTradableCents = input.contract.type === "call" ? spotCents : strikeCents;
  } else {
    const europeanLower =
      input.contract.type === "call"
        ? Math.max(0, input.spot - discountedStrike)
        : Math.max(0, discountedStrike - input.spot);
    minimumTradableCents = Math.max(1, ceilToCents(europeanLower));
    maximumTradableCents =
      input.contract.type === "call" && spotCents !== null
        ? spotCents
        : floorToCents(input.contract.type === "call" ? input.spot : discountedStrike);
  }

  if (maximumTradableCents < minimumTradableCents) {
    throw new Error("No valid cent price exists within European option bounds.");
  }

  const candidate = theoreticalPrice * (1 + basisPoints / 10_000);
  const candidateCents = Math.round(candidate * 100);
  const boundedCents = Math.min(
    maximumTradableCents,
    Math.max(minimumTradableCents, candidateCents),
  );
  return boundedCents / 100;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function floorToCents(value: number): number {
  return Math.floor(value * 100);
}

function ceilToCents(value: number): number {
  return Math.ceil(value * 100);
}

function toExactInputCents(value: number): number | null {
  if (!Number.isFinite(value)) {
    return null;
  }

  const cents = Math.round(value * 100);
  if (!Number.isSafeInteger(cents) || cents / 100 !== value) {
    return null;
  }
  return cents;
}
