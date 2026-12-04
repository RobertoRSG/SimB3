import {
  calculateBlackScholesTerms,
  intrinsicValue,
  priceEuropeanOption,
  validateBlackScholesInput,
  type BlackScholesInput,
  type OptionType,
} from "../pricing/blackScholes";
import { normalCdf } from "../pricing/normal";
import type { OptionMoneyness } from "./optionTypes";

export interface OptionMetrics {
  theoreticalPrice: number;
  intrinsicValue: number;
  timeValue: number;
  delta: number;
  theta: number;
  moneyness: OptionMoneyness;
}

export function calculateOptionMetrics(input: BlackScholesInput): OptionMetrics {
  validateBlackScholesInput(input);
  const intrinsic = intrinsicValue(input.type, input.spot, input.strike);
  const moneyness = classifyMoneyness(input.type, input.spot, input.strike);

  if (input.daysToExpiration <= 0) {
    return {
      theoreticalPrice: roundMoney(intrinsic),
      intrinsicValue: roundMoney(intrinsic),
      timeValue: 0,
      delta: terminalDelta(input.type, input.spot, input.strike),
      theta: 0,
      moneyness,
    };
  }

  const theoreticalPrice = priceEuropeanOption(input);
  const { delta, theta } = input.volatility <= 0
    ? zeroVolatilityGreeks(input)
    : blackScholesGreeks(input);

  return {
    theoreticalPrice: roundMoney(theoreticalPrice),
    intrinsicValue: roundMoney(intrinsic),
    timeValue: roundMoney(Math.max(theoreticalPrice - intrinsic, 0)),
    delta: roundMetric(delta),
    theta: roundMetric(theta),
    moneyness,
  };
}

function classifyMoneyness(
  type: OptionType,
  spot: number,
  strike: number,
): OptionMoneyness {
  const atmTolerance = Math.max(0.01, spot * 0.005);
  if (Math.abs(spot - strike) <= atmTolerance) {
    return "ATM";
  }

  const isInTheMoney = type === "call" ? spot > strike : spot < strike;
  return isInTheMoney ? "ITM" : "OTM";
}

function terminalDelta(type: OptionType, spot: number, strike: number): number {
  if (spot === strike) {
    return type === "call" ? 0.5 : -0.5;
  }
  if (type === "call") {
    return spot > strike ? 1 : 0;
  }
  return spot < strike ? -1 : 0;
}

function blackScholesGreeks(
  input: BlackScholesInput,
): { delta: number; theta: number } {
  const { d1, d2, timeYears, discountedStrike } = calculateBlackScholesTerms(input);
  const densityD1 = Math.exp(-0.5 * d1 ** 2) / Math.sqrt(2 * Math.PI);
  const diffusionTheta =
    -(input.spot * densityD1 * input.volatility) / (2 * Math.sqrt(timeYears));

  if (input.type === "call") {
    return {
      delta: normalCdf(d1),
      theta:
        (diffusionTheta - input.riskFreeRate * discountedStrike * normalCdf(d2)) / 365,
    };
  }

  return {
    delta: normalCdf(d1) - 1,
    theta:
      (diffusionTheta + input.riskFreeRate * discountedStrike * normalCdf(-d2)) / 365,
  };
}

function zeroVolatilityGreeks(
  input: BlackScholesInput,
): { delta: number; theta: number } {
  const timeYears = input.daysToExpiration / 365;
  const discountedStrike = input.strike * Math.exp(-input.riskFreeRate * timeYears);
  const difference = input.spot - discountedStrike;
  const boundaryDelta = difference === 0 ? 0.5 : difference > 0 ? 1 : 0;
  const strikeDecayPerDay = input.riskFreeRate * discountedStrike / 365;

  if (input.type === "call") {
    return {
      delta: boundaryDelta,
      theta:
        difference === 0
          ? -0.5 * strikeDecayPerDay
          : difference > 0
            ? -strikeDecayPerDay
            : 0,
    };
  }

  return {
    delta: boundaryDelta - 1,
    theta:
      difference === 0
        ? 0.5 * strikeDecayPerDay
        : difference < 0
          ? strikeDecayPerDay
          : 0,
  };
}

function roundMoney(value: number): number {
  return roundSymmetrically(value, 100);
}

function roundMetric(value: number): number {
  return roundSymmetrically(value, 1_000_000);
}

function roundSymmetrically(value: number, factor: number): number {
  const roundedMagnitude =
    Math.round((Math.abs(value) + Number.EPSILON) * factor) / factor;
  if (roundedMagnitude === 0) {
    return 0;
  }
  return Math.sign(value) * roundedMagnitude;
}
