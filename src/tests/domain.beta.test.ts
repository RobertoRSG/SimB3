import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultScenarioConfig, createDefaultSimulation } from "../domain/factories";
import { validateScenarioConfig } from "../domain/validation";

describe("Beta domain model", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("creates a conservative default scenario config", () => {
    const scenario = createDefaultScenarioConfig();

    expect(scenario.id).toMatch(/^scenario-/);
    expect(scenario.kind).toBe("calm_sideways");
    expect(scenario.durationDays).toBe(30);
    expect(scenario.volatilityAnnual).toBe(0.28);
  });

  it("creates default simulations without a selected scenario", () => {
    expect(createDefaultSimulation().scenarioId).toBeNull();
  });

  it("creates local ids when browser crypto is unavailable", () => {
    vi.stubGlobal("crypto", undefined);

    const simulation = createDefaultSimulation();
    const scenario = createDefaultScenarioConfig();

    expect(simulation.id).toMatch(/^sim-/);
    expect(scenario.id).toMatch(/^scenario-/);
  });

  it("accepts the default scenario config", () => {
    expect(validateScenarioConfig(createDefaultScenarioConfig())).toEqual([]);
  });

  it("rejects invalid scenario timing and market parameters", () => {
    const scenario = createDefaultScenarioConfig();

    expect(validateScenarioConfig({ ...scenario, durationDays: 0 })).toContain(
      "Scenario durationDays must be an integer greater than zero.",
    );
    expect(validateScenarioConfig({ ...scenario, durationDays: 10.5 })).toContain(
      "Scenario durationDays must be an integer greater than zero.",
    );
    expect(validateScenarioConfig({ ...scenario, volatilityAnnual: -0.01 })).toContain(
      "Scenario volatilityAnnual must be non-negative.",
    );
    expect(validateScenarioConfig({ ...scenario, driftAnnual: Infinity })).toContain(
      "Scenario driftAnnual must be finite.",
    );
    expect(validateScenarioConfig({ ...scenario, shockDay: -1 })).toContain(
      "Scenario shockDay must be an integer between 0 and durationDays.",
    );
    expect(validateScenarioConfig({ ...scenario, shockDay: 31 })).toContain(
      "Scenario shockDay must be an integer between 0 and durationDays.",
    );
    expect(validateScenarioConfig({ ...scenario, shockPercent: Number.NaN })).toContain(
      "Scenario shockPercent must be finite.",
    );
    expect(validateScenarioConfig({ ...scenario, volatilityShiftPercent: Infinity })).toContain(
      "Scenario volatilityShiftPercent must be finite.",
    );
  });
});
