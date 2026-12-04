import { describe, expect, it } from "vitest";
import type { ScenarioKind } from "../simulation/scenarioTypes";
import { validateScenarioConfig } from "../domain/validation";
import { getScenarioPreset, SCENARIO_PRESET_KINDS, SCENARIO_PRESETS } from "../simulation/scenarioPresets";

const expectedKinds: ScenarioKind[] = [
  "gradual_up",
  "explosive_up",
  "gradual_down",
  "sharp_drop",
  "calm_sideways",
  "volatile_sideways",
  "crisis_recovery",
  "vol_crush",
];

describe("scenario presets", () => {
  it("exposes all Beta scenario presets once in stable order", () => {
    expect(SCENARIO_PRESET_KINDS).toEqual(expectedKinds);
    expect(SCENARIO_PRESETS.map((preset) => preset.kind)).toEqual(expectedKinds);
    expect(new Set(SCENARIO_PRESETS.map((preset) => preset.kind)).size).toBe(expectedKinds.length);
  });

  it("uses stable ids matching each scenario kind", () => {
    for (const kind of expectedKinds) {
      const preset = getScenarioPreset(kind);

      expect(preset.kind).toBe(kind);
      expect(preset.id).toBe(`scenario-${kind}`);
    }
  });

  it("uses valid numeric inputs for synthetic scenario studies", () => {
    for (const preset of SCENARIO_PRESETS) {
      expect(preset.durationDays).toBeGreaterThan(0);
      expect(Number.isFinite(preset.driftAnnual)).toBe(true);
      expect(Number.isFinite(preset.volatilityAnnual)).toBe(true);
      expect(preset.volatilityAnnual).toBeGreaterThanOrEqual(0);
    }
  });

  it("passes domain validation for every preset", () => {
    for (const preset of SCENARIO_PRESETS) {
      expect(validateScenarioConfig(preset)).toEqual([]);
    }
  });

  it("freezes the exported preset catalog and each source preset", () => {
    expect(Object.isFrozen(SCENARIO_PRESETS)).toBe(true);

    for (const preset of SCENARIO_PRESETS) {
      expect(Object.isFrozen(preset)).toBe(true);
    }
  });

  it("marks sharp_drop with a negative price shock", () => {
    expect(getScenarioPreset("sharp_drop").shockPercent).toBeLessThan(0);
  });

  it("marks vol_crush with a negative volatility shift", () => {
    expect(getScenarioPreset("vol_crush").volatilityShiftPercent).toBeLessThan(0);
  });

  it("returns an unfrozen editable copy from getScenarioPreset", () => {
    const preset = getScenarioPreset("calm_sideways");
    expect(Object.isFrozen(preset)).toBe(false);

    preset.name = "Mutated name";

    expect(preset.name).toBe("Mutated name");
    expect(getScenarioPreset("calm_sideways").name).toBe("Lateral calmo");
    expect(SCENARIO_PRESETS.find((source) => source.kind === "calm_sideways")?.name).toBe("Lateral calmo");
  });

  it("throws a stable error when an unknown kind is forced through typing", () => {
    expect(() => getScenarioPreset("unknown" as ScenarioKind)).toThrow("Unknown scenario preset kind: unknown");
  });
});
