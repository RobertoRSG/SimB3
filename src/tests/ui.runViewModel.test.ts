import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { createSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";
import type { Portfolio, Simulation } from "../domain/types";
import { buildTemporalRunViewModel } from "../ui/runViewModel";

const simulation: Simulation = {
  id: "simulation-1",
  name: "Temporal dashboard",
  createdAt: "2026-05-08T00:00:00.000Z",
  updatedAt: "2026-05-08T00:00:00.000Z",
  baseAsset: {
    ticker: "PETR4",
    name: "PETR4 sintetica",
    initialPrice: 32,
  },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-gradual_up",
  portfolioIds: ["portfolio-stock"],
  runIds: [],
  journalEntryIds: [],
};

const stockOnlyPortfolio: Portfolio = {
  id: "portfolio-stock",
  simulationId: "simulation-1",
  name: "Stock only",
  legs: [
    {
      id: "stock-1",
      assetClass: "stock",
      side: "buy",
      quantity: 100,
      entryPrice: 32,
      theoreticalPrice: null,
      manualPriceOverride: null,
      strike: null,
      expirationDays: null,
      volatility: null,
    },
  ],
  createdAt: "2026-05-08T00:00:00.000Z",
  updatedAt: "2026-05-08T00:00:00.000Z",
};

const assumptionRevision = createSimulationAssumptionRevision({
  simulation,
  assets: ASSET_CATALOG,
  effectiveFromDay: 0,
  id: "assumption-revision-0",
  createdAt: simulation.createdAt,
});

describe("buildTemporalRunViewModel", () => {
  it("builds a temporal view model with price path and valuation points", () => {
    const viewModel = buildTemporalRunViewModel(
      simulation,
      stockOnlyPortfolio,
      undefined,
      assumptionRevision,
    );

    expect(viewModel.pricePath.length).toBeGreaterThan(1);
    expect(viewModel.portfolioValuations).toHaveLength(viewModel.pricePath.length);
    expect(viewModel.pricePath[0]).toMatchObject({
      day: 0,
      underlyingPrice: 32,
    });
    expect(viewModel.portfolioValuations[0]).toEqual({
      portfolioId: "portfolio-stock",
      day: 0,
      value: 3200,
      pnl: 0,
    });
  });

  it("summarizes final, min, and max pnl from the simulated portfolio", () => {
    const viewModel = buildTemporalRunViewModel(
      simulation,
      stockOnlyPortfolio,
      undefined,
      assumptionRevision,
    );
    const pnlValues = viewModel.portfolioValuations.map((point) => point.pnl);
    const finalPoint = viewModel.portfolioValuations[viewModel.portfolioValuations.length - 1];

    expect(viewModel.summary).toEqual({
      finalPnl: finalPoint.pnl,
      minPnl: Math.min(...pnlValues),
      maxPnl: Math.max(...pnlValues),
    });
  });

  it("uses the selected scenario from simulation.scenarioId", () => {
    const selectedScenario = buildTemporalRunViewModel(
      simulation,
      stockOnlyPortfolio,
      undefined,
      assumptionRevision,
    );
    const fallbackScenario = buildTemporalRunViewModel(
      { ...simulation, scenarioId: null },
      stockOnlyPortfolio,
      undefined,
      assumptionRevision,
    );

    expect(selectedScenario.scenarioName).toBe("Alta gradual");
    expect(selectedScenario.pricePath).toHaveLength(61);
    expect(fallbackScenario.scenarioName).toBe("Lateral calmo");
    expect(fallbackScenario.pricePath).toHaveLength(31);
  });

  it("uses the effective scenario duration when provided", () => {
    const temporalRun = buildTemporalRunViewModel(
      simulation,
      stockOnlyPortfolio,
      {
        id: "custom-effective",
        name: "Prazo customizado",
        kind: "calm_sideways",
        driftAnnual: 0,
        volatilityAnnual: 0.1,
        durationDays: 90,
        shockDay: null,
        shockPercent: null,
        volatilityShiftPercent: null,
      },
      assumptionRevision,
    );

    expect(temporalRun.pricePath[temporalRun.pricePath.length - 1]?.day).toBe(90);
    expect(temporalRun.scenarioName).toBe("Prazo customizado");
  });
});
