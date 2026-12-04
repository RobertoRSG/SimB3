import { describe, expect, it } from "vitest";
import type { Simulation } from "../domain/types";
import { applyStrategyPreset } from "../strategies/applyStrategyPreset";
import { STRATEGY_PRESETS } from "../strategies/strategyPresets";

const simulation: Simulation = {
  id: "sim-1",
  name: "Estudo",
  createdAt: "2026-05-12T00:00:00.000Z",
  updatedAt: "2026-05-12T00:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.31,
  scenarioId: null,
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

describe("strategy presets", () => {
  it("contains the approved initial presets in product order", () => {
    expect(STRATEGY_PRESETS.map((preset) => preset.id)).toEqual([
      "long-stock",
      "covered-call",
      "protective-put",
      "collar",
      "bull-call-spread",
      "bear-put-spread",
    ]);
  });

  it("creates a new covered call portfolio without mutating simulation", () => {
    const originalSimulation = structuredClone(simulation);

    const portfolio = applyStrategyPreset({
      presetId: "covered-call",
      simulation,
      now: new Date("2026-05-12T12:00:00.000Z"),
      idFactory: (prefix) => `${prefix}-fixed`,
    });

    expect(portfolio).toMatchObject({
      id: "portfolio-fixed",
      simulationId: "sim-1",
      name: "Venda coberta",
      createdAt: "2026-05-12T12:00:00.000Z",
      updatedAt: "2026-05-12T12:00:00.000Z",
    });
    expect(portfolio.legs.map((leg) => [leg.assetClass, leg.side])).toEqual([
      ["stock", "buy"],
      ["call", "sell"],
    ]);
    expect(portfolio.legs[0]).toMatchObject({
      entryPrice: 32,
      strike: null,
      volatility: null,
    });
    expect(portfolio.legs[1]).toMatchObject({
      entryPrice: 0,
      strike: 34,
      expirationDays: 30,
      volatility: 0.31,
    });
    expect(simulation).toEqual(originalSimulation);
  });

  it("floors generated option strikes at one cent and rounds to two decimals", () => {
    const portfolio = applyStrategyPreset({
      presetId: "bear-put-spread",
      simulation: {
        ...simulation,
        baseAsset: { ...simulation.baseAsset, initialPrice: 1.005 },
      },
      now: new Date("2026-05-12T12:00:00.000Z"),
      idFactory: (prefix) => `${prefix}-fixed`,
    });

    expect(portfolio.legs.map((leg) => leg.strike)).toEqual([1, 0.01]);
  });
});
