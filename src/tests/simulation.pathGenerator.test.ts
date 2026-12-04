import { describe, expect, it } from "vitest";
import { generateScenarioPath } from "../simulation/pathGenerator";
import { getScenarioPreset } from "../simulation/scenarioPresets";
import type { ScenarioConfig } from "../simulation/scenarioTypes";

describe("generateScenarioPath", () => {
  it("returns one point per day from day 0 through durationDays", () => {
    const path = generateScenarioPath(100, getScenarioPreset("calm_sideways"));

    expect(path).toHaveLength(getScenarioPreset("calm_sideways").durationDays + 1);
    expect(path[0]?.day).toBe(0);
    expect(path[path.length - 1]?.day).toBe(getScenarioPreset("calm_sideways").durationDays);
  });

  it("anchors the first point at day 0 with initial price and starting volatility", () => {
    const scenario = getScenarioPreset("vol_crush");
    const path = generateScenarioPath(123.45, scenario);

    expect(path[0]).toEqual({
      day: 0,
      underlyingPrice: 123.45,
      volatilityAnnual: scenario.volatilityAnnual,
    });
  });

  it("ends above the initial price for gradual_up", () => {
    const path = generateScenarioPath(100, getScenarioPreset("gradual_up"));

    expect(path[path.length - 1]?.underlyingPrice).toBeGreaterThan(100);
  });

  it("applies a visible drop on the sharp_drop shock day", () => {
    const scenario = getScenarioPreset("sharp_drop");
    const path = generateScenarioPath(100, scenario);
    const shockDay = scenario.shockDay ?? 0;

    expect(path[shockDay].underlyingPrice).toBeLessThan(path[shockDay - 1].underlyingPrice);
  });

  it("reduces volatility from day 1 onward for vol_crush", () => {
    const scenario = getScenarioPreset("vol_crush");
    const path = generateScenarioPath(100, scenario);

    expect(path[0].volatilityAnnual).toBe(0.36);
    expect(path[1].volatilityAnnual).toBe(0.198);
    expect(path[path.length - 1]?.volatilityAnnual).toBe(0.198);
  });

  it("keeps prices at or above 0.01 after an extreme negative shock", () => {
    const scenario: ScenarioConfig = {
      ...getScenarioPreset("sharp_drop"),
      shockDay: 1,
      shockPercent: -2,
    };

    const path = generateScenarioPath(100, scenario);

    expect(path.every((point) => point.underlyingPrice >= 0.01)).toBe(true);
    expect(path[1].underlyingPrice).toBe(0.01);
  });

  it("keeps day 0 anchored when a shock is configured for day 0", () => {
    const scenario: ScenarioConfig = {
      ...getScenarioPreset("explosive_up"),
      driftAnnual: 0,
      durationDays: 2,
      shockDay: 0,
      shockPercent: -0.5,
    };

    const path = generateScenarioPath(100, scenario);

    expect(path[0].underlyingPrice).toBe(100);
    expect(path[1].underlyingPrice).toBe(100);
  });

  it("throws a stable error for invalid initial price", () => {
    expect(() => generateScenarioPath(0, getScenarioPreset("calm_sideways"))).toThrow(
      "Initial price must be finite and greater than zero.",
    );
  });

  it("throws a stable error for invalid scenario config", () => {
    const invalidScenario: ScenarioConfig = {
      ...getScenarioPreset("calm_sideways"),
      durationDays: 0,
    };

    expect(() => generateScenarioPath(100, invalidScenario)).toThrow(
      "Invalid scenario config: Scenario durationDays must be an integer greater than zero.",
    );
  });

  it("returns equal arrays for repeated calls with the same input", () => {
    const scenario = getScenarioPreset("crisis_recovery");

    expect(generateScenarioPath(100, scenario)).toEqual(generateScenarioPath(100, scenario));
  });
});
