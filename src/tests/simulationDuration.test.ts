import { describe, expect, it } from "vitest";
import { normalizeSimulationDuration } from "../ui/simulationDuration";

describe("normalizeSimulationDuration", () => {
  it("returns valid duration values unchanged", () => {
    expect(normalizeSimulationDuration(90, 30)).toBe(90);
  });

  it("rounds decimal duration values to integers", () => {
    expect(normalizeSimulationDuration("10.5", 30)).toBe(11);
    expect(normalizeSimulationDuration(10.5, 30)).toBe(11);
  });

  it("rounds decimal fallback values to integers", () => {
    expect(normalizeSimulationDuration("invalid", 44.6)).toBe(45);
  });

  it("uses fallback for blank, NaN, and negative values", () => {
    expect(normalizeSimulationDuration("", 45)).toBe(45);
    expect(normalizeSimulationDuration(Number.NaN, 45)).toBe(45);
    expect(normalizeSimulationDuration(-1, 45)).toBe(45);
  });

  it("enforces the valid duration bounds", () => {
    expect(normalizeSimulationDuration(0, 30)).toBe(30);
    expect(normalizeSimulationDuration(1, 30)).toBe(1);
    expect(normalizeSimulationDuration(999, 30)).toBe(252);
  });
});
