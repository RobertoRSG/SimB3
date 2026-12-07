import { describe, expect, it } from "vitest";
import {
  createDefaultPortfolio,
  createDefaultSimulation,
  createDefaultTradeThesis,
} from "../domain/factories";
import { buildStudyViewModel } from "../ui/studyViewModel";
import type { TemporalRunViewModel } from "../ui/runViewModel";

const simulation = {
  ...createDefaultSimulation(),
  id: "sim-1",
  scenarioId: "scenario-crisis_recovery",
};
const portfolio = {
  ...createDefaultPortfolio("sim-1"),
  id: "portfolio-1",
  name: "Carteira teste",
};
const thesis = createDefaultTradeThesis(simulation);

const temporalRun: TemporalRunViewModel = {
  assumptionRevisionId: "assumption-revision-0",
  riskFreeRate: simulation.riskFreeRate,
  scenarioName: "Crise e recuperacao",
  pricePath: [
    { day: 0, underlyingPrice: 32, volatilityAnnual: 0.5 },
    { day: 30, underlyingPrice: 35, volatilityAnnual: 0.5 },
  ],
  portfolioValuations: [
    { portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 },
    { portfolioId: "portfolio-1", day: 30, value: 3520, pnl: 320 },
  ],
  summary: { finalPnl: 320, minPnl: 0, maxPnl: 320 },
};

describe("buildStudyViewModel", () => {
  it("combines study context, guided scenario, replay, and diagnostic", () => {
    const viewModel = buildStudyViewModel({
      simulation,
      portfolio,
      thesis,
      temporalRun,
      initialAssetQuantity: 100,
    });

    expect(viewModel.studyName).toBe("Estudo PETR4 sintetica");
    expect(viewModel.strategyName).toBe("Carteira teste");
    expect(viewModel.scenario.title).toBe("Choque de mercado tipo Covid");
    expect(viewModel.diagnostic.totalResult).toBe(320);
    expect(viewModel.replay.bestPoint?.day).toBe(30);
    expect(viewModel.syntheticWarning).toContain("Não usa dados históricos reais");
  });

  it("keeps projections empty when capital used is zero", () => {
    const emptyPortfolio = { ...portfolio, legs: [] };
    const viewModel = buildStudyViewModel({
      simulation,
      portfolio: emptyPortfolio,
      thesis,
      temporalRun,
      initialAssetQuantity: 0,
    });

    expect(viewModel.diagnostic.returnPercent).toBeNull();
    expect(viewModel.diagnostic.monthlyProjectedReturn).toBeNull();
    expect(viewModel.diagnostic.annualProjectedReturn).toBeNull();
  });

  it("falls back to calm guided scenario metadata for an unknown scenario id", () => {
    const viewModel = buildStudyViewModel({
      simulation: { ...simulation, scenarioId: "scenario-stale" },
      portfolio,
      thesis,
      temporalRun,
      initialAssetQuantity: 100,
    });

    expect(viewModel.scenario.scenarioId).toBe("scenario-calm_sideways");
    expect(viewModel.scenario.title).toBe("Mercado lateral calmo");
  });

  it("sanitizes non-finite final replay valuation values", () => {
    const viewModel = buildStudyViewModel({
      simulation,
      portfolio,
      thesis,
      temporalRun: {
        ...temporalRun,
        portfolioValuations: [
          ...temporalRun.portfolioValuations,
          {
            portfolioId: "portfolio-1",
            day: 31,
            value: Number.NaN,
            pnl: Number.POSITIVE_INFINITY,
          },
        ],
      },
      initialAssetQuantity: 100,
    });

    expect(viewModel.replay.finalPoint).toEqual({
      portfolioId: "portfolio-1",
      day: 31,
      value: 0,
      pnl: 0,
    });
  });

  it("uses safe defaults when temporal arrays are empty", () => {
    const viewModel = buildStudyViewModel({
      simulation: { ...simulation, scenarioId: null },
      portfolio,
      thesis,
      temporalRun: {
        ...temporalRun,
        pricePath: [],
        portfolioValuations: [],
      },
      initialAssetQuantity: 100,
    });

    expect(viewModel.scenario.scenarioId).toBe("scenario-calm_sideways");
    expect(viewModel.replay.finalPoint).toBeNull();
    expect(viewModel.diagnostic.totalResult).toBe(0);
    expect(viewModel.diagnostic.reinvestment.referencePrice).toBe(42.7);
  });
});
