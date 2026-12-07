import { describe, expect, it } from "vitest";
import type { Portfolio, ProjectState, Simulation } from "../domain/types";
import { requirePortfoliosForSimulations } from "./projectState";

const simulation: Simulation = {
  id: "sim-1",
  name: "Sim 1",
  createdAt: "2026-05-07T12:00:00.000Z",
  updatedAt: "2026-05-07T12:00:00.000Z",
  baseAsset: {
    ticker: "PETR4",
    name: "PETR4 sintética",
    initialPrice: 32,
  },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: null,
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

const portfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: simulation.id,
  name: "Carteira 1",
  createdAt: simulation.createdAt,
  updatedAt: simulation.updatedAt,
  legs: [],
};

describe("project state helpers", () => {
  it("rejects an imported project when a simulation has no portfolio", () => {
    const project: ProjectState = {
      simulations: [simulation],
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [],
      simulatedAccounts: [],
      simulatedOrders: [],
      pendingOrders: [],
      timelineEvents: [],
      accountCheckpoints: [],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      optionContracts: [],
      optionQuotes: [],
      assumptionRevisions: [],
    };

    expect(() => requirePortfoliosForSimulations(project)).toThrow(
      "Project file must include a portfolio for simulation Sim 1.",
    );
  });

  it("returns the imported project when every simulation has a portfolio", () => {
    const project: ProjectState = {
      simulations: [simulation],
      portfolios: [portfolio],
      runs: [],
      journalEntries: [],
      tradeTheses: [],
      simulatedAccounts: [],
      simulatedOrders: [],
      pendingOrders: [],
      timelineEvents: [],
      accountCheckpoints: [],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      optionContracts: [],
      optionQuotes: [],
      assumptionRevisions: [],
    };

    expect(requirePortfoliosForSimulations(project)).toBe(project);
  });
});
