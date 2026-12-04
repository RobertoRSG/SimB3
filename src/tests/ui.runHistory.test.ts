import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { applyAssumptionChange } from "../assumptions/applyAssumptionChange";
import { createSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";
import type { Portfolio, Simulation, SimulationRun } from "../domain/types";
import { RunHistory } from "../ui/components/RunHistory";
import {
  buildRunHistoryItems,
  createTemporalSimulationRun,
  findSelectedRunForSimulation,
  getRunPreview,
} from "../ui/runHistoryViewModel";
import type { TemporalRunViewModel } from "../ui/runViewModel";
import { buildTemporalRunViewModel } from "../ui/runViewModel";

const simulation: Simulation = {
  id: "sim-1",
  name: "Estudo PETR4",
  createdAt: "2026-05-08T09:00:00.000Z",
  updatedAt: "2026-05-08T09:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-gradual_up",
  portfolioIds: ["portfolio-1"],
  runIds: [],
  journalEntryIds: [],
};

const portfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: "sim-1",
  name: "Carteira base",
  createdAt: "2026-05-08T09:00:00.000Z",
  updatedAt: "2026-05-08T09:00:00.000Z",
  legs: [],
};

const temporalRun: TemporalRunViewModel = {
  assumptionRevisionId: "assumption-revision-0",
  riskFreeRate: 0.105,
  scenarioName: "Alta gradual",
  pricePath: [
    { day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 },
    { day: 1, underlyingPrice: 32.2, volatilityAnnual: 0.28 },
  ],
  portfolioValuations: [
    { portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 },
    { portfolioId: "portfolio-1", day: 1, value: 3220, pnl: 20 },
  ],
  summary: { finalPnl: 20, minPnl: 0, maxPnl: 20 },
};

function makeRun(overrides: Partial<SimulationRun> = {}): SimulationRun {
  return {
    id: "run-1",
    simulationId: "sim-1",
    portfolioIds: ["portfolio-1"],
    type: "temporal",
    createdAt: "2026-05-08T09:15:00.000Z",
    parameters: {
      scenarioId: "scenario-gradual_up",
      scenarioName: "Alta gradual",
      simulationName: "Estudo PETR4",
      portfolioNames: ["Carteira base"],
      baseTicker: "PETR4",
      baseName: "PETR4 sintetica",
      initialPrice: 32,
      riskFreeRate: 0.105,
      assumptionRevisionId: "assumption-revision-0",
    },
    results: {
      temporal: {
        pricePath: temporalRun.pricePath,
        portfolioValuations: temporalRun.portfolioValuations,
        legValuations: [],
      },
      summary: temporalRun.summary,
    },
    ...overrides,
  };
}

describe("Run History", () => {
  it("creates a temporal simulation run from the selected simulation and portfolio", () => {
    const input = {
      simulation,
      portfolio,
      temporalRun,
      now: new Date("2026-05-08T09:15:00.000Z"),
      id: "run-1",
    };

    expect(createTemporalSimulationRun(input)).toEqual(makeRun());
  });

  it("does not relabel a calculated run with a later simulation mirror", () => {
    const run = createTemporalSimulationRun({
      simulation: { ...simulation, riskFreeRate: 0.15 },
      portfolio,
      temporalRun: {
        ...temporalRun,
        assumptionRevisionId: "revision-current-day",
        riskFreeRate: 0.0725,
      },
      now: new Date("2026-05-08T09:20:00.000Z"),
      id: "run-current-day",
    });

    expect(run.parameters).toMatchObject({
      assumptionRevisionId: "revision-current-day",
      riskFreeRate: 0.0725,
    });
    expect(getRunPreview(run)?.riskFreeRate).toBe(0.0725);
  });

  it("saves the exact D-plus-one revision used to compute a V1 run before the account advances", () => {
    const initialRevision = createSimulationAssumptionRevision({
      simulation,
      assets: ASSET_CATALOG,
      effectiveFromDay: 0,
      id: "revision-day-0",
      createdAt: simulation.createdAt,
    });
    const account = {
      id: "account-1",
      simulationId: simulation.id,
      name: "Conta operacional",
      initialCapital: 50_000,
      cashBalance: 50_000,
      currentDay: 20,
      positions: [],
      createdAt: simulation.createdAt,
      updatedAt: simulation.updatedAt,
    };
    const applied = applyAssumptionChange({
      simulation,
      account,
      revisions: [initialRevision],
      values: {
        riskFreeRate: 0.2,
        assets: initialRevision.assets.map((asset) => ({ ...asset })),
      },
      marketSegments: [],
      marketCandles: [],
      pendingOrders: [],
      timelineEvents: [],
      optionQuotes: [],
      createdAt: "2026-05-08T09:16:00.000Z",
      revisionId: "revision-day-21",
    });
    const optionPortfolio: Portfolio = {
      ...portfolio,
      legs: [{
        id: "call-1",
        assetClass: "call",
        side: "buy",
        quantity: 100,
        entryPrice: 1,
        theoreticalPrice: null,
        manualPriceOverride: null,
        strike: 32,
        expirationDays: 30,
        volatility: 0.32,
      }],
    };
    const calculated = buildTemporalRunViewModel(
      applied.simulation,
      optionPortfolio,
      undefined,
      applied.revision,
    );
    const oldAssumptionCalculation = buildTemporalRunViewModel(
      simulation,
      optionPortfolio,
      undefined,
      initialRevision,
    );
    const run = createTemporalSimulationRun({
      simulation: applied.simulation,
      portfolio: optionPortfolio,
      temporalRun: calculated,
      now: new Date("2026-05-08T09:17:00.000Z"),
      id: "run-before-advance",
    });

    expect(calculated.portfolioValuations).not.toEqual(
      oldAssumptionCalculation.portfolioValuations,
    );
    expect(run.parameters).toMatchObject({
      assumptionRevisionId: "revision-day-21",
      riskFreeRate: 0.2,
    });
    expect(run.results.temporal?.portfolioValuations).toEqual(
      calculated.portfolioValuations,
    );
    expect(run.results.summary).toEqual(calculated.summary);
  });

  it("lists saved runs for the selected simulation with latest execution first", () => {
    const olderRun = makeRun({
      id: "run-older",
      createdAt: "2026-05-08T09:10:00.000Z",
      results: { summary: { finalPnl: -5, minPnl: -8, maxPnl: 1 } },
    });
    const latestRun = makeRun({ id: "run-latest", createdAt: "2026-05-08T09:20:00.000Z" });
    const otherSimulationRun = makeRun({ id: "run-other", simulationId: "sim-other" });

    expect(buildRunHistoryItems([olderRun, latestRun, otherSimulationRun], "sim-1")).toEqual([
      {
        id: "run-latest",
        createdAt: "2026-05-08T09:20:00.000Z",
        title: "Alta gradual",
        subtitle: "Carteira base",
        summary: { finalPnl: 20, minPnl: 0, maxPnl: 20 },
      },
      {
        id: "run-older",
        createdAt: "2026-05-08T09:10:00.000Z",
        title: "Alta gradual",
        subtitle: "Carteira base",
        summary: { finalPnl: -5, minPnl: -8, maxPnl: 1 },
      },
    ]);
  });

  it("builds a preview without mutating the active simulation state", () => {
    expect(getRunPreview(makeRun())).toEqual({
      simulationName: "Estudo PETR4",
      scenarioName: "Alta gradual",
      portfolioNames: ["Carteira base"],
      baseAsset: "PETR4 - PETR4 sintetica",
      initialPrice: 32,
      riskFreeRate: 0.105,
      summary: { finalPnl: 20, minPnl: 0, maxPnl: 20 },
      pointCount: 2,
    });
  });

  it("keeps the selected preview inside the current simulation", () => {
    const selectedFromOtherSimulation = makeRun({
      id: "run-other",
      simulationId: "sim-other",
      createdAt: "2026-05-08T09:30:00.000Z",
      parameters: { scenarioName: "Outra simulacao" },
    });
    const currentSimulationRun = makeRun({ id: "run-current" });

    expect(
      findSelectedRunForSimulation(
        [selectedFromOtherSimulation, currentSimulationRun],
        "sim-1",
        "run-other",
      ),
    ).toEqual(currentSimulationRun);
  });

  it("renders the save action, saved run list, and selected preview", () => {
    const html = renderToStaticMarkup(
      createElement(RunHistory, {
        runs: [makeRun()],
        simulationId: "sim-1",
        canSaveRun: true,
        onSaveRun: vi.fn(),
      }),
    );

    expect(html).toContain("Salvar execucao");
    expect(html).toContain("Alta gradual");
    expect(html).toContain("Carteira base");
    expect(html).toContain("Resultado final");
    expect(html).toContain("R$ 20,00");
  });
});
