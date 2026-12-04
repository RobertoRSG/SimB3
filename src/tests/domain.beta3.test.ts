import { describe, expect, it } from "vitest";
import { createDefaultSimulation, createDefaultTradeThesis } from "../domain/factories";

describe("Beta 3 thesis domain", () => {
  it("creates a default thesis linked to the simulation", () => {
    const simulation = createDefaultSimulation();
    const thesis = createDefaultTradeThesis(simulation);

    expect(thesis.simulationId).toBe(simulation.id);
    expect(thesis.direction).toBe("bullish");
    expect(thesis.intensity).toBe("moderate");
    expect(thesis.horizonDays).toBe(simulation.durationDays);
    expect(thesis.targetPrice).toBe(45.37);
    expect(thesis.invalidationPrice).toBe(40.03);
    expect(thesis.availableCapital).toBe(5000);
    expect(thesis.maxAcceptableLoss).toBe(1000);
    expect(thesis.notes).toContain("Hipotese");
  });
});
