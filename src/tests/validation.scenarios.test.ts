import { describe, expect, it } from "vitest";
import type { TradeThesis } from "../domain/types";
import { buildValidationScenarios } from "../validation/validationScenarios";

const baseThesis: TradeThesis = {
  id: "thesis-1",
  simulationId: "sim-1",
  direction: "bullish",
  intensity: "moderate",
  horizonDays: 30,
  targetPrice: 34,
  invalidationPrice: 30,
  availableCapital: 5000,
  maxAcceptableLoss: 1000,
  notes: "Alta moderada",
  createdAt: "2026-05-13T00:00:00.000Z",
  updatedAt: "2026-05-13T00:00:00.000Z",
};

describe("buildValidationScenarios", () => {
  it("creates the standard Beta 3 scenarios from a thesis", () => {
    const scenarios = buildValidationScenarios(baseThesis, 32);

    expect(scenarios.map((scenario) => scenario.kind)).toEqual([
      "target",
      "invalidation",
      "sideways",
      "strong_bullish",
      "strong_bearish",
      "half_time",
      "expiration",
    ]);
    expect(scenarios[0]).toMatchObject({
      label: "Tese correta",
      underlyingPrice: 34,
      day: 30,
    });
    expect(scenarios[1]).toMatchObject({
      label: "Tese invalidada",
      underlyingPrice: 30,
      day: 30,
    });
    expect(scenarios[2]).toMatchObject({
      label: "Ativo lateral",
      underlyingPrice: 32,
      day: 30,
    });
    expect(scenarios[5]).toMatchObject({
      label: "Meio do caminho",
      underlyingPrice: 33,
      day: 15,
    });
  });
});
