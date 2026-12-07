import { describe, expect, it } from "vitest";
import type {
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedPosition,
} from "../account/accountTypes";
import { createSimulatedAccount } from "../account/accountFactory";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";
import {
  buildV2RevealDayState,
  buildV2SegmentGenerationState,
} from "../App";
import type { ProjectState, Simulation, TradeThesis } from "../domain/types";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import { exportProject, importProject } from "../storage/projectExport";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";

const simulation: Simulation = {
  id: "sim-1",
  name: "Mercado continuo PETR4",
  createdAt: "2026-06-15T12:00:00.000Z",
  updatedAt: "2026-06-15T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintética", initialPrice: 32 },
  initialAssetPrices: { ...buildCatalogInitialAssetPrices(), PETR4: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-gradual_up",
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

const assumptionRevisions = ensureInitialAssumptionRevisions([simulation], []).revisions;

const position: SimulatedPosition = {
  id: "position-1",
  accountId: "account-1",
  ticker: "PETR4",
  name: "PETR4 sintética",
  assetClass: "stock",
  sector: "Energia",
  quantity: 100,
  averagePrice: 32,
  lastPrice: 33,
  volatilityAnnual: 0.28,
  driftAnnual: 0.08,
  openedAtDay: 0,
  updatedAtDay: 1,
  optionContractId: null,
  underlyingTicker: null,
  strike: null,
  expirationDay: null,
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
  notes: "Validar mercado continuo sintético.",
  createdAt: "2026-06-15T12:00:00.000Z",
  updatedAt: "2026-06-15T12:00:00.000Z",
};

const simulatedAccount: SimulatedAccount = {
  id: "account-1",
  simulationId: "sim-1",
  name: "Carteira operacional PETR4",
  initialCapital: 50000,
  cashBalance: 46800,
  currentDay: 2,
  positions: [{ ...position, lastPrice: 33.7, updatedAtDay: 2 }],
  createdAt: "2026-06-15T12:00:00.000Z",
  updatedAt: "2026-06-15T12:03:00.000Z",
};

const marketSegment: MarketSegment = {
  id: "segment-1",
  simulationId: "sim-1",
  accountId: "account-1",
  startDay: 0,
  endDay: 2,
  scenario: {
    id: "scenario-gradual_up",
    name: "Alta gradual",
    kind: "gradual_up",
    driftAnnual: 0.08,
    volatilityAnnual: 0.28,
    shockDay: null,
    shockPercent: null,
    volatilityShiftPercent: null,
  },
  seed: 12345,
  algorithmVersion: "1",
  tickers: ["PETR4"],
  revealedThroughDay: 1,
  status: "playing",
  createdAt: "2026-06-15T12:01:00.000Z",
  updatedAt: "2026-06-15T12:02:00.000Z",
};

const marketCandles: MarketCandle[] = [
  {
    id: "segment-1:PETR4:1",
    segmentId: "segment-1",
    simulationId: "sim-1",
    accountId: "account-1",
    ticker: "PETR4",
    day: 1,
    open: 32,
    high: 33.2,
    low: 31.8,
    close: 33,
    effectiveVolatilityAnnual: 0.28,
  },
  {
    id: "segment-1:PETR4:2",
    segmentId: "segment-1",
    simulationId: "sim-1",
    accountId: "account-1",
    ticker: "PETR4",
    day: 2,
    open: 33,
    high: 34,
    low: 32.9,
    close: 33.7,
    effectiveVolatilityAnnual: 0.28,
  },
];

const dailyAccountSnapshots: DailyAccountSnapshot[] = [
  {
    id: "snapshot-1",
    segmentId: "segment-1",
    simulationId: "sim-1",
    accountId: "account-1",
    day: 1,
    cashBalance: 46800,
    positionsValue: 3300,
    equity: 50100,
    absoluteResult: 100,
    returnPercent: 0.002,
    positionCount: 1,
    closingPrices: { PETR4: 33 },
    positions: [position],
    pendingOrders: [],
    createdAt: "2026-06-15T12:02:00.000Z",
  },
  {
    id: "snapshot-2",
    segmentId: "segment-1",
    simulationId: "sim-1",
    accountId: "account-1",
    day: 2,
    cashBalance: 46800,
    positionsValue: 3370,
    equity: 50170,
    absoluteResult: 170,
    returnPercent: 0.0034,
    positionCount: 1,
    closingPrices: { PETR4: 33.7 },
    positions: [{ ...position, lastPrice: 33.7, updatedAtDay: 2 }],
    pendingOrders: [],
    createdAt: "2026-06-15T12:03:00.000Z",
  },
];

const state: ProjectState = {
  simulations: [simulation],
  assumptionRevisions,
  portfolios: [],
  runs: [],
  journalEntries: [],
  tradeTheses: [tradeThesis],
  simulatedAccounts: [simulatedAccount],
  simulatedOrders: [],
  pendingOrders: [],
  timelineEvents: [],
  accountCheckpoints: [],
  marketSegments: [marketSegment],
  marketCandles,
  dailyAccountSnapshots,
  optionContracts: [],
  optionQuotes: [],
};

function buildPausedDay2Project(): ProjectState {
  const account = createSimulatedAccount({
    simulationId: simulation.id,
    initialCapital: 50_000,
    createdAt: simulation.createdAt,
  });
  const generated = buildV2SegmentGenerationState({
    account,
    scenarioKind: "gradual_up",
    durationDaysInput: "5",
    seedInput: "314159",
    assets: ASSET_CATALOG.map((asset) => ({ ...asset })),
    riskFreeRate: assumptionRevisions[0].riskFreeRate,
    simulatedAccounts: [account],
    marketSegments: [],
    marketCandles: [],
    dailyAccountSnapshots: [],
    timelineEvents: [],
    createdAt: simulation.createdAt,
  });
  const day1 = buildV2RevealDayState({
    account: generated.simulatedAccounts[0],
    segment: generated.marketSegments[0],
    simulatedAccounts: generated.simulatedAccounts,
    marketSegments: generated.marketSegments,
    marketCandles: generated.marketCandles,
    dailyAccountSnapshots: generated.dailyAccountSnapshots,
    timelineEvents: generated.timelineEvents,
    assumptionRevisions,
    updatedAt: simulation.updatedAt,
  });
  const day2 = buildV2RevealDayState({
    account: day1.simulatedAccounts[0],
    segment: day1.marketSegments[0],
    simulatedAccounts: day1.simulatedAccounts,
    marketSegments: day1.marketSegments,
    marketCandles: day1.marketCandles,
    dailyAccountSnapshots: day1.dailyAccountSnapshots,
    timelineEvents: day1.timelineEvents,
    assumptionRevisions,
    updatedAt: simulation.updatedAt,
  });

  return {
    simulations: [simulation],
    assumptionRevisions,
    portfolios: [],
    runs: [],
    journalEntries: [],
    tradeTheses: [tradeThesis],
    simulatedAccounts: day2.simulatedAccounts,
    simulatedOrders: [],
    pendingOrders: [],
    timelineEvents: day2.timelineEvents,
    accountCheckpoints: [],
    marketSegments: day2.marketSegments,
    marketCandles: day2.marketCandles,
    dailyAccountSnapshots: day2.dailyAccountSnapshots,
    optionContracts: [],
    optionQuotes: [],
  };
}

describe("continuous market project schema", () => {
  it("exports schema 1.8.0 and round-trips market history arrays", () => {
    const json = exportProject(state, "2026-06-15T14:00:00.000Z");

    expect(JSON.parse(json).schemaVersion).toBe("1.8.0");
    expect(importProject(json)).toEqual(state);
  });

  it("imports schema 1.3.0 projects with empty market history arrays", () => {
    const json = JSON.stringify({
      schemaVersion: "1.3.0",
      exportedAt: "2026-06-15T14:00:00.000Z",
      simulations: [simulation],
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [tradeThesis],
      simulatedAccounts: [],
      simulatedOrders: [],
      timelineEvents: [],
      accountCheckpoints: [],
    });

    expect(importProject(json)).toMatchObject({
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
    });
  });

  it("round-trips a paused day-2 segment with reserved future candles", () => {
    const original = buildPausedDay2Project();
    const imported = importProject(exportProject(original, "2026-06-15T14:00:00.000Z"));

    expect(imported.marketSegments[0]).toMatchObject({
      revealedThroughDay: 2,
      status: "paused",
    });
    expect(imported.marketCandles).toHaveLength(ASSET_CATALOG.length * 5);
    expect(imported.marketCandles.filter((candle) => candle.day <= 2)).toEqual(
      original.marketCandles.filter((candle) => candle.day <= 2),
    );
    expect(imported.simulatedAccounts[0].currentDay).toBe(2);
  });

  it("rejects invalid market records with exact errors", () => {
    const baseExport = {
      schemaVersion: "1.4.0",
      exportedAt: "2026-06-15T14:00:00.000Z",
      simulations: [simulation],
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [tradeThesis],
      simulatedAccounts: [],
      simulatedOrders: [],
      timelineEvents: [],
      accountCheckpoints: [],
      marketSegments: [marketSegment],
      marketCandles,
      dailyAccountSnapshots,
    };

    expect(() =>
      importProject(JSON.stringify({ ...baseExport, marketSegments: [{ ...marketSegment, status: "done" }] })),
    ).toThrow("Invalid market segment at index 0.");
    expect(() =>
      importProject(JSON.stringify({ ...baseExport, marketCandles: [{ ...marketCandles[0], low: 34 }] })),
    ).toThrow("Invalid market candle at index 0.");
    expect(() =>
      importProject(
        JSON.stringify({
          ...baseExport,
          dailyAccountSnapshots: [{ ...dailyAccountSnapshots[0], closingPrices: { PETR4: -1 } }],
        }),
      ),
    ).toThrow("Invalid daily account snapshot at index 0.");
  });
});
