import { validateScenarioConfig } from "../domain/validation";
import type { PricePoint, ScenarioConfig } from "./scenarioTypes";

const MIN_PRICE = 0.01;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function floorPrice(value: number): number {
  return Math.max(MIN_PRICE, value);
}

function getShiftedVolatility(scenario: ScenarioConfig): number {
  const shift = scenario.volatilityShiftPercent ?? 0;
  return Math.max(0, scenario.volatilityAnnual * (1 + shift));
}

export function generateScenarioPath(
  initialPrice: number,
  scenario: ScenarioConfig,
): PricePoint[] {
  if (!Number.isFinite(initialPrice) || initialPrice <= 0) {
    throw new Error("Initial price must be finite and greater than zero.");
  }

  const scenarioErrors = validateScenarioConfig(scenario);
  if (scenarioErrors.length > 0) {
    throw new Error(`Invalid scenario config: ${scenarioErrors.join(" ")}`);
  }

  const path: PricePoint[] = [
    {
      day: 0,
      underlyingPrice: roundTo(initialPrice, 2),
      volatilityAnnual: roundTo(scenario.volatilityAnnual, 6),
    },
  ];

  const dailyDrift = scenario.driftAnnual / 365;
  const shiftedVolatility = roundTo(getShiftedVolatility(scenario), 6);
  let price = initialPrice;

  for (let day = 1; day <= scenario.durationDays; day += 1) {
    price *= 1 + dailyDrift;

    if (scenario.shockDay === day && scenario.shockPercent !== null) {
      price *= 1 + scenario.shockPercent;
    }

    price = floorPrice(price);

    path.push({
      day,
      underlyingPrice: roundTo(price, 2),
      volatilityAnnual: shiftedVolatility,
    });
  }

  return path;
}
