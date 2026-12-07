import { describe, expect, it } from "vitest";
import {
  createDefaultPortfolio,
  createDefaultSimulation,
  createDefaultTradeThesis,
} from "../domain/factories";
import type { ProjectState } from "../domain/types";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import { removeSimulationFromProjectState } from "../ui/simulationState";

function buildProjectState(): ProjectState {
  const first = {
    ...createDefaultSimulation(),
    id: "simulation-first",
    portfolioIds: ["portfolio-first"],
    runIds: ["run-first"],
    journalEntryIds: ["journal-first"],
  };
  const second = {
    ...createDefaultSimulation(),
    id: "simulation-second",
    portfolioIds: ["portfolio-second"],
  };
  const firstPortfolio = {
    ...createDefaultPortfolio(first.id),
    id: "portfolio-first",
  };
  const secondPortfolio = {
    ...createDefaultPortfolio(second.id),
    id: "portfolio-second",
  };

  return {
    simulations: [first, second],
    portfolios: [firstPortfolio, secondPortfolio],
    runs: [
      {
        id: "run-first",
        simulationId: first.id,
        portfolioIds: [firstPortfolio.id],
        type: "temporal",
        createdAt: first.createdAt,
        parameters: {},
        results: { temporal: { pricePath: [], portfolioValuations: [], legValuations: [] } },
      },
    ],
    journalEntries: [
      {
        id: "journal-first",
        simulationId: first.id,
        createdAt: first.createdAt,
        kind: "note",
        content: "nota",
      },
    ],
    tradeTheses: [createDefaultTradeThesis(first), createDefaultTradeThesis(second)],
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
    assumptionRevisions: ensureInitialAssumptionRevisions([first, second], []).revisions,
  };
}

describe("removeSimulationFromProjectState", () => {
  it("removes a study and all related records", () => {
    const project = buildProjectState();
    const result = removeSimulationFromProjectState(project, "simulation-first");

    expect(result.project.simulations).toHaveLength(1);
    expect(result.project.simulations[0].id).toBe("simulation-second");
    expect(result.project.portfolios).toHaveLength(1);
    expect(result.project.portfolios[0].simulationId).toBe("simulation-second");
    expect(result.project.runs).toHaveLength(0);
    expect(result.project.journalEntries).toHaveLength(0);
    expect(result.project.tradeTheses).toHaveLength(1);
    expect(result.project.tradeTheses[0].simulationId).toBe("simulation-second");
    expect(result.project.assumptionRevisions).toEqual([
      expect.objectContaining({
        id: "assumptions:simulation-second:0",
        simulationId: "simulation-second",
      }),
    ]);
    expect(result.selectedSimulationId).toBe("simulation-second");
    expect(result.selectedPortfolioId).toBe("portfolio-second");
  });

  it("removes V2 account records for the removed study while preserving the remaining study", () => {
    const project = buildProjectState();
    const projectWithV2Records: ProjectState = {
      ...project,
      simulatedAccounts: [
        {
          id: "account-first",
          simulationId: "simulation-first",
          name: "Carteira simulada 1",
          initialCapital: 50000,
          cashBalance: 50000,
          currentDay: 0,
          positions: [],
          createdAt: "2026-06-08T12:00:00.000Z",
          updatedAt: "2026-06-08T12:00:00.000Z",
        },
        {
          id: "account-second",
          simulationId: "simulation-second",
          name: "Carteira simulada 2",
          initialCapital: 60000,
          cashBalance: 60000,
          currentDay: 0,
          positions: [],
          createdAt: "2026-06-08T12:05:00.000Z",
          updatedAt: "2026-06-08T12:05:00.000Z",
        },
      ],
      simulatedOrders: [
        {
          id: "order-first",
          simulationId: "simulation-first",
          accountId: "account-first",
          day: 0,
          side: "buy",
          ticker: "PETR4",
          assetClass: "stock",
          quantity: 100,
          price: 32,
          grossValue: 3200,
          optionContractId: null,
          createdAt: "2026-06-08T12:01:00.000Z",
        },
        {
          id: "order-second",
          simulationId: "simulation-second",
          accountId: "account-second",
          day: 0,
          side: "buy",
          ticker: "VALE3",
          assetClass: "stock",
          quantity: 100,
          price: 60,
          grossValue: 6000,
          optionContractId: null,
          createdAt: "2026-06-08T12:06:00.000Z",
        },
      ],
      timelineEvents: [
        {
          id: "event-first",
          simulationId: "simulation-first",
          accountId: "account-first",
          day: 0,
          kind: "account_created",
          label: "Capital inicial definido",
          detail: "Saldo inicial da primeira simulacao.",
          cashImpact: 50000,
          portfolioValueAfter: 50000,
          createdAt: "2026-06-08T12:02:00.000Z",
          metadata: { initialCapital: 50000 },
        },
        {
          id: "event-second",
          simulationId: "simulation-second",
          accountId: "account-second",
          day: 0,
          kind: "account_created",
          label: "Capital inicial definido",
          detail: "Saldo inicial da segunda simulacao.",
          cashImpact: 60000,
          portfolioValueAfter: 60000,
          createdAt: "2026-06-08T12:07:00.000Z",
          metadata: { initialCapital: 60000 },
        },
      ],
      accountCheckpoints: [
        {
          id: "checkpoint-first",
          simulationId: "simulation-first",
          accountId: "account-first",
          day: 0,
          name: "Inicio",
          cashBalance: 50000,
          equity: 50000,
          positionsValue: 0,
          positionCount: 0,
          createdAt: "2026-06-08T12:03:00.000Z",
        },
        {
          id: "checkpoint-second",
          simulationId: "simulation-second",
          accountId: "account-second",
          day: 0,
          name: "Inicio",
          cashBalance: 60000,
          equity: 60000,
          positionsValue: 0,
          positionCount: 0,
          createdAt: "2026-06-08T12:08:00.000Z",
        },
      ],
    };

    const result = removeSimulationFromProjectState(projectWithV2Records, "simulation-first");

    expect(result.project.simulatedAccounts).toEqual([
      expect.objectContaining({ id: "account-second", simulationId: "simulation-second" }),
    ]);
    expect(result.project.simulatedOrders).toEqual([
      expect.objectContaining({ id: "order-second", simulationId: "simulation-second" }),
    ]);
    expect(result.project.timelineEvents).toEqual([
      expect.objectContaining({ id: "event-second", simulationId: "simulation-second" }),
    ]);
    expect(result.project.accountCheckpoints).toEqual([
      expect.objectContaining({ id: "checkpoint-second", simulationId: "simulation-second" }),
    ]);
  });

  it("removes market history only for the removed study", () => {
    const project = buildProjectState();
    const projectWithMarketHistory: ProjectState = {
      ...project,
      marketSegments: [
        {
          id: "segment-first",
          simulationId: "simulation-first",
          accountId: "account-first",
          startDay: 0,
          endDay: 2,
          scenario: {
            id: "scenario-first",
            name: "Alta gradual",
            kind: "gradual_up",
            driftAnnual: 0.08,
            volatilityAnnual: 0.28,
            shockDay: null,
            shockPercent: null,
            volatilityShiftPercent: null,
          },
          seed: 101,
          algorithmVersion: "1",
          tickers: ["PETR4"],
          revealedThroughDay: 1,
          status: "playing",
          createdAt: "2026-06-15T12:00:00.000Z",
          updatedAt: "2026-06-15T12:01:00.000Z",
        },
        {
          id: "segment-second",
          simulationId: "simulation-second",
          accountId: "account-second",
          startDay: 0,
          endDay: 2,
          scenario: {
            id: "scenario-second",
            name: "Queda gradual",
            kind: "gradual_down",
            driftAnnual: -0.08,
            volatilityAnnual: 0.3,
            shockDay: null,
            shockPercent: null,
            volatilityShiftPercent: null,
          },
          seed: 202,
          algorithmVersion: "1",
          tickers: ["VALE3"],
          revealedThroughDay: 1,
          status: "playing",
          createdAt: "2026-06-15T12:05:00.000Z",
          updatedAt: "2026-06-15T12:06:00.000Z",
        },
      ],
      marketCandles: [
        {
          id: "candle-first",
          segmentId: "segment-first",
          simulationId: "simulation-first",
          accountId: "account-first",
          ticker: "PETR4",
          day: 1,
          open: 32,
          high: 33,
          low: 31.8,
          close: 32.5,
          effectiveVolatilityAnnual: 0.28,
        },
        {
          id: "candle-second",
          segmentId: "segment-second",
          simulationId: "simulation-second",
          accountId: "account-second",
          ticker: "VALE3",
          day: 1,
          open: 60,
          high: 60.5,
          low: 59,
          close: 59.4,
          effectiveVolatilityAnnual: 0.3,
        },
      ],
      dailyAccountSnapshots: [
        {
          id: "snapshot-first",
          segmentId: "segment-first",
          simulationId: "simulation-first",
          accountId: "account-first",
          day: 1,
          cashBalance: 46800,
          positionsValue: 3250,
          equity: 50050,
          absoluteResult: 50,
          returnPercent: 0.001,
          positionCount: 1,
          closingPrices: { PETR4: 32.5 },
          positions: [],
          pendingOrders: [],
          createdAt: "2026-06-15T12:01:00.000Z",
        },
        {
          id: "snapshot-second",
          segmentId: "segment-second",
          simulationId: "simulation-second",
          accountId: "account-second",
          day: 1,
          cashBalance: 54000,
          positionsValue: 5940,
          equity: 59940,
          absoluteResult: -60,
          returnPercent: -0.001,
          positionCount: 1,
          closingPrices: { VALE3: 59.4 },
          positions: [],
          pendingOrders: [],
          createdAt: "2026-06-15T12:06:00.000Z",
        },
      ],
    };

    const result = removeSimulationFromProjectState(projectWithMarketHistory, "simulation-first");

    expect(result.project.marketSegments).toEqual([
      expect.objectContaining({ id: "segment-second", simulationId: "simulation-second" }),
    ]);
    expect(result.project.marketCandles).toEqual([
      expect.objectContaining({ id: "candle-second", simulationId: "simulation-second" }),
    ]);
    expect(result.project.dailyAccountSnapshots).toEqual([
      expect.objectContaining({ id: "snapshot-second", simulationId: "simulation-second" }),
    ]);
  });

  it("selects an empty portfolio id when the remaining study has no portfolio", () => {
    const project = buildProjectState();
    const projectWithoutSecondPortfolio = {
      ...project,
      portfolios: project.portfolios.filter((portfolio) => portfolio.id !== "portfolio-second"),
    };
    const result = removeSimulationFromProjectState(
      projectWithoutSecondPortfolio,
      "simulation-first",
    );

    expect(result.selectedSimulationId).toBe("simulation-second");
    expect(result.selectedPortfolioId).toBe("");
  });

  it("blocks removing the last study", () => {
    const project = buildProjectState();
    const singleStudyProject = {
      ...project,
      simulations: [project.simulations[0]],
      portfolios: [project.portfolios[0]],
      tradeTheses: [project.tradeTheses[0]],
    };

    expect(() =>
      removeSimulationFromProjectState(singleStudyProject, "simulation-first"),
    ).toThrow("Não é possível remover o último estudo.");
  });
});
