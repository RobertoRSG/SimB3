import { describe, expect, it } from "vitest";
import type {
  AccountCheckpoint,
  SimulatedAccount,
  SimulatedOrder,
  TimelineEvent,
} from "../account/accountTypes";
import type { ProjectState, Simulation, TradeThesis } from "../domain/types";
import { exportProject, importProject } from "../storage/projectExport";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";
import { resolveSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";

const simulation: Simulation = {
  id: "sim-1",
  name: "Estudo operacional PETR4",
  createdAt: "2026-06-08T12:00:00.000Z",
  updatedAt: "2026-06-08T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  initialAssetPrices: { ...buildCatalogInitialAssetPrices(), PETR4: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-1",
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

const tradeThesis: TradeThesis = {
  id: "thesis-1",
  simulationId: "sim-1",
  direction: "bullish",
  intensity: "moderate",
  horizonDays: 30,
  targetPrice: 34,
  invalidationPrice: 30,
  availableCapital: 5000,
  maxAcceptableLoss: 1000,
  notes: "Validar conta operacional sintetica.",
  createdAt: "2026-06-08T12:00:00.000Z",
  updatedAt: "2026-06-08T12:00:00.000Z",
};

const simulatedAccount: SimulatedAccount = {
  id: "account-1",
  simulationId: "sim-1",
  name: "Conta operacional",
  initialCapital: 50000,
  cashBalance: 46800,
  currentDay: 2,
  positions: [
    {
      id: "position-1",
      accountId: "account-1",
      ticker: "PETR4",
      name: "PETR4 sintetica",
      assetClass: "stock",
      sector: "Energia",
      quantity: 100,
      averagePrice: 32,
      lastPrice: 33,
      volatilityAnnual: 0.28,
      driftAnnual: 0.08,
      openedAtDay: 1,
      updatedAtDay: 2,
      optionContractId: null,
      underlyingTicker: null,
      strike: null,
      expirationDay: null,
    },
  ],
  createdAt: "2026-06-08T12:01:00.000Z",
  updatedAt: "2026-06-08T12:02:00.000Z",
};

const simulatedOrder: SimulatedOrder = {
  id: "order-1",
  simulationId: "sim-1",
  accountId: "account-1",
  day: 1,
  side: "buy",
  ticker: "PETR4",
  assetClass: "stock",
  quantity: 100,
  price: 32,
  grossValue: 3200,
  optionContractId: null,
  createdAt: "2026-06-08T12:01:30.000Z",
};

const timelineEvent: TimelineEvent = {
  id: "event-1",
  simulationId: "sim-1",
  accountId: "account-1",
  day: 1,
  kind: "order_executed",
  label: "Compra executada",
  detail: "Compra sintetica de PETR4.",
  cashImpact: -3200,
  portfolioValueAfter: 50000,
  createdAt: "2026-06-08T12:01:30.000Z",
  metadata: { orderId: "order-1", quantity: 100 },
};

const accountCheckpoint: AccountCheckpoint = {
  id: "checkpoint-1",
  simulationId: "sim-1",
  accountId: "account-1",
  day: 2,
  name: "Fechamento D2",
  cashBalance: 46800,
  equity: 50100,
  positionsValue: 3300,
  positionCount: 1,
  createdAt: "2026-06-08T12:02:30.000Z",
};

const assumptionRevision: SimulationAssumptionRevision = {
  id: "assumptions:sim-1:0",
  simulationId: simulation.id,
  effectiveFromDay: 0,
  createdAt: simulation.createdAt,
  previousRevisionId: null,
  riskFreeRate: simulation.riskFreeRate,
  assets: ASSET_CATALOG.map(({ ticker, volatilityAnnual, driftAnnual }) => ({
    ticker,
    volatilityAnnual,
    driftAnnual,
  })),
};

const state: ProjectState = {
  simulations: [simulation],
  portfolios: [],
  runs: [],
  journalEntries: [],
  tradeTheses: [tradeThesis],
  assumptionRevisions: [assumptionRevision],
  simulatedAccounts: [simulatedAccount],
  simulatedOrders: [simulatedOrder],
  pendingOrders: [],
  timelineEvents: [timelineEvent],
  accountCheckpoints: [accountCheckpoint],
  marketSegments: [],
  marketCandles: [],
  dailyAccountSnapshots: [],
  optionContracts: [],
  optionQuotes: [],
};

describe("v2 operational project schema", () => {
  it("exports schema 1.8.0 with operational arrays, assumptions and initial prices", () => {
    const parsed = JSON.parse(exportProject(state, "2026-06-08T12:03:00.000Z"));

    expect(parsed.schemaVersion).toBe("1.8.0");
    expect(parsed.assumptionRevisions).toEqual([assumptionRevision]);
    expect(parsed.simulatedAccounts).toEqual([simulatedAccount]);
    expect(parsed.simulatedOrders).toEqual([simulatedOrder]);
    expect(parsed.timelineEvents).toEqual([timelineEvent]);
    expect(parsed.accountCheckpoints).toEqual([accountCheckpoint]);
  });

  it("imports old projects with empty operational state", () => {
    const json = JSON.stringify({
      schemaVersion: "1.2.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      simulations: [simulation],
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [tradeThesis],
    });

    expect(importProject(json)).toEqual({
      simulations: [simulation],
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [tradeThesis],
      assumptionRevisions: [assumptionRevision],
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
    });
  });

  it("rejects schema 1.7.0 without assumption revisions", () => {
    const { assumptionRevisions: _assumptionRevisions, ...missing } = state;

    expect(() => importProject(JSON.stringify({
      schemaVersion: "1.7.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      ...missing,
    }))).toThrow("Project field assumptionRevisions must be an array.");
  });

  it.each([
    ["unknown simulation", [{ ...assumptionRevision, simulationId: "sim-foreign" }]],
    ["duplicate id", [assumptionRevision, { ...assumptionRevision }]],
    ["missing ticker", [{ ...assumptionRevision, assets: assumptionRevision.assets.slice(1) }]],
    ["duplicate ticker", [{
      ...assumptionRevision,
      assets: assumptionRevision.assets.map((asset, index) => (
        index === 1 ? { ...asset, ticker: assumptionRevision.assets[0].ticker } : asset
      )),
    }]],
    ["non-finite rate", [{ ...assumptionRevision, riskFreeRate: Number.NaN }]],
    ["invalid timestamp", [{ ...assumptionRevision, createdAt: "zzzz" }]],
    ["noncanonical timestamp", [{
      ...assumptionRevision,
      createdAt: "2026-06-08T12:00:00Z",
    }]],
    ["non-finite asset", [{
      ...assumptionRevision,
      assets: assumptionRevision.assets.map((asset, index) => (
        index === 0 ? { ...asset, driftAnnual: Number.POSITIVE_INFINITY } : asset
      )),
    }]],
  ])("rejects schema 1.7.0 revisions with %s", (_label, assumptionRevisions) => {
    expect(() => importProject(JSON.stringify({
      schemaVersion: "1.7.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      ...state,
      assumptionRevisions,
    }))).toThrow(/assumption revision/i);
  });

  it("rejects a previous revision owned by another simulation", () => {
    const secondSimulation = { ...simulation, id: "sim-2" };
    const secondRevision = {
      ...assumptionRevision,
      id: "assumptions:sim-2:1",
      simulationId: secondSimulation.id,
      previousRevisionId: assumptionRevision.id,
    };

    expect(() => importProject(JSON.stringify({
      schemaVersion: "1.7.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      ...state,
      simulations: [simulation, secondSimulation],
      assumptionRevisions: [assumptionRevision, secondRevision],
    }))).toThrow(/previousRevisionId.*same simulation/i);
  });

  it("rejects a current project whose simulation has no day-zero assumption root", () => {
    const dayOneOnly = {
      ...assumptionRevision,
      id: "assumptions:sim-1:1",
      effectiveFromDay: 1,
    };

    expect(() => importProject(JSON.stringify({
      schemaVersion: "1.7.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      ...state,
      assumptionRevisions: [dayOneOnly],
    }))).toThrow(/exactly one day 0 root.*sim-1/i);
  });

  it.each([
    [
      "a branched same-day predecessor",
      [
        assumptionRevision,
        {
          ...assumptionRevision,
          id: "assumptions:sim-1:1-a",
          effectiveFromDay: 1,
          createdAt: "2026-06-08T12:01:00.000Z",
          previousRevisionId: assumptionRevision.id,
        },
        {
          ...assumptionRevision,
          id: "assumptions:sim-1:1-b",
          effectiveFromDay: 1,
          createdAt: "2026-06-08T12:02:00.000Z",
          previousRevisionId: assumptionRevision.id,
        },
      ],
      /assumptions:sim-1:1-b.*chronological predecessor.*assumptions:sim-1:1-a/i,
    ],
    [
      "a second null chain root",
      [
        assumptionRevision,
        {
          ...assumptionRevision,
          id: "assumptions:sim-1:1",
          effectiveFromDay: 1,
          previousRevisionId: null,
        },
      ],
      /must reference its chronological predecessor/i,
    ],
    [
      "a skipped chronological predecessor",
      [
        assumptionRevision,
        {
          ...assumptionRevision,
          id: "assumptions:sim-1:1",
          effectiveFromDay: 1,
          previousRevisionId: assumptionRevision.id,
        },
        {
          ...assumptionRevision,
          id: "assumptions:sim-1:2",
          effectiveFromDay: 2,
          previousRevisionId: assumptionRevision.id,
        },
      ],
      /assumptions:sim-1:2.*chronological predecessor.*assumptions:sim-1:1/i,
    ],
  ])("rejects a current assumption history with %s", (_label, assumptionRevisions, error) => {
    expect(() => importProject(JSON.stringify({
      schemaVersion: "1.7.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      ...state,
      assumptionRevisions,
    }))).toThrow(error);
  });

  it("accepts a linear same-day history using createdAt and id as deterministic tie-breakers", () => {
    const sameDayFirst = {
      ...assumptionRevision,
      id: "assumptions:sim-1:1-a",
      effectiveFromDay: 1,
      createdAt: "2026-06-08T12:01:00.000Z",
      previousRevisionId: assumptionRevision.id,
    };
    const sameTimestampSecond = {
      ...sameDayFirst,
      id: "assumptions:sim-1:1-b",
      previousRevisionId: sameDayFirst.id,
    };

    const imported = importProject(JSON.stringify({
      schemaVersion: "1.7.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      ...state,
      assumptionRevisions: [sameTimestampSecond, assumptionRevision, sameDayFirst],
    }));

    expect(
      resolveSimulationAssumptionRevision(imported.assumptionRevisions, simulation.id, 1).id,
    ).toBe(sameTimestampSecond.id);
  });

  it("allows accountId null only for assumptions_changed events", () => {
    const assumptionsChanged: TimelineEvent = {
      ...timelineEvent,
      id: "event-assumptions",
      accountId: null,
      kind: "assumptions_changed",
    };
    const invalidAccountEvent = { ...timelineEvent, accountId: null };

    expect(() => importProject(JSON.stringify({
      schemaVersion: "1.7.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      ...state,
      timelineEvents: [assumptionsChanged],
    }))).not.toThrow();
    expect(() => importProject(JSON.stringify({
      schemaVersion: "1.7.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      ...state,
      timelineEvents: [invalidAccountEvent],
    }))).toThrow("Invalid timeline event at index 0.");
  });

  it("imports schema 1.2.0 projects with valid operational arrays", () => {
    const json = JSON.stringify({
      schemaVersion: "1.2.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      simulations: [simulation],
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [tradeThesis],
      simulatedAccounts: [simulatedAccount],
      simulatedOrders: [simulatedOrder],
      timelineEvents: [timelineEvent],
      accountCheckpoints: [accountCheckpoint],
    });

    expect(importProject(json)).toEqual(state);
  });

  it("rejects invalid operational records with exact simulated account error", () => {
    const json = JSON.stringify({
      schemaVersion: "1.3.0",
      exportedAt: "2026-06-08T12:03:00.000Z",
      simulations: [simulation],
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [tradeThesis],
      simulatedAccounts: [{ ...simulatedAccount, cashBalance: Number.NaN }],
      simulatedOrders: [],
      timelineEvents: [],
      accountCheckpoints: [],
    });

    expect(() => importProject(json)).toThrow("Invalid simulated account at index 0.");
  });

  it("round-trips valid non-empty operational state", () => {
    const json = exportProject(state, "2026-06-08T12:03:00.000Z");

    expect(importProject(json)).toEqual(state);
  });
});
