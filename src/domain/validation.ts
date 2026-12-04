import type { Leg, ScenarioConfig } from "./types";

export function isOptionLeg(leg: Leg): boolean {
  return leg.assetClass === "call" || leg.assetClass === "put";
}

export function validateLeg(leg: Leg): string[] {
  const errors: string[] = [];

  if (leg.quantity <= 0) {
    errors.push("Quantity must be greater than zero.");
  }

  if (leg.entryPrice < 0) {
    errors.push("Entry price cannot be negative.");
  }

  if (isOptionLeg(leg)) {
    if (leg.strike === null) {
      errors.push("Option legs require strike.");
    } else if (!Number.isFinite(leg.strike) || leg.strike <= 0) {
      errors.push("Option strike must be greater than zero.");
    }
    if (leg.expirationDays === null) {
      errors.push("Option legs require expirationDays.");
    }
    if (leg.volatility === null) {
      errors.push("Option legs require volatility.");
    }
  }

  return errors;
}

export function validateScenarioConfig(scenario: ScenarioConfig): string[] {
  const errors: string[] = [];

  if (!Number.isFinite(scenario.durationDays) || !Number.isInteger(scenario.durationDays) || scenario.durationDays <= 0) {
    errors.push("Scenario durationDays must be an integer greater than zero.");
  }

  if (!Number.isFinite(scenario.volatilityAnnual) || scenario.volatilityAnnual < 0) {
    errors.push("Scenario volatilityAnnual must be non-negative.");
  }

  if (!Number.isFinite(scenario.driftAnnual)) {
    errors.push("Scenario driftAnnual must be finite.");
  }

  if (
    scenario.shockDay !== null &&
    (!Number.isInteger(scenario.shockDay) || scenario.shockDay < 0 || scenario.shockDay > scenario.durationDays)
  ) {
    errors.push("Scenario shockDay must be an integer between 0 and durationDays.");
  }

  if (scenario.shockPercent !== null && !Number.isFinite(scenario.shockPercent)) {
    errors.push("Scenario shockPercent must be finite.");
  }

  if (scenario.volatilityShiftPercent !== null && !Number.isFinite(scenario.volatilityShiftPercent)) {
    errors.push("Scenario volatilityShiftPercent must be finite.");
  }

  return errors;
}
