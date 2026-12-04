import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AccountCheckpoint,
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrder,
  TimelineEvent,
} from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import type {
  JournalEntry,
  Portfolio,
  ProjectState,
  Simulation,
  SimulationRun,
  TradeThesis,
} from "../domain/types";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import type { OptionContract, OptionQuote } from "../options/optionTypes";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";

const {
  fakeDb,
  fakePortfolioIndex,
  fakeStores,
  fakeTransactionStores,
  fakeTx,
  fakeUpgradeDb,
  fakeUpgradeTransaction,
  openDB,
} = vi.hoisted(() => {
  const fakeDb = {
    count: vi.fn(),
    put: vi.fn(),
    getAll: vi.fn(),
    getAllFromIndex: vi.fn(),
    transaction: vi.fn(),
  };
  const fakePortfolioIndex = { getAll: vi.fn() };
  const fakeTransactionStores = {
    simulations: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    assumptionRevisions: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    portfolios: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), index: vi.fn(), put: vi.fn() },
    runs: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    journalEntries: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    tradeTheses: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    simulatedAccounts: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    simulatedOrders: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    pendingOrders: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    timelineEvents: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    accountCheckpoints: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    marketSegments: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    marketCandles: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    dailyAccountSnapshots: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    optionContracts: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
    optionQuotes: { clear: vi.fn(), count: vi.fn(), delete: vi.fn(), put: vi.fn() },
  };
  const fakeTx = {
    abort: vi.fn(),
    objectStore: vi.fn(),
    done: Promise.resolve(),
  };
  const fakeStores = {
    simulations: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    assumptionRevisions: { createIndex: vi.fn(), indexNames: { contains: vi.fn() }, put: vi.fn() },
    portfolios: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    runs: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    journalEntries: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    tradeTheses: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    simulatedAccounts: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    simulatedOrders: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    pendingOrders: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    timelineEvents: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    accountCheckpoints: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    marketSegments: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    marketCandles: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    dailyAccountSnapshots: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    optionContracts: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
    optionQuotes: { createIndex: vi.fn(), indexNames: { contains: vi.fn() } },
  };
  const fakeUpgradeDb = {
    createObjectStore: vi.fn(),
    objectStoreNames: { contains: vi.fn() },
  };
  const fakeUpgradeTransaction = {
    objectStore: vi.fn(),
  };
  const openDB = vi.fn();

  return {
    fakeDb,
    fakePortfolioIndex,
    fakeStores,
    fakeTransactionStores,
    fakeTx,
    fakeUpgradeDb,
    fakeUpgradeTransaction,
    openDB,
  };
});

vi.mock("idb", () => ({ openDB }));

const simulation: Simulation = {
  id: "sim-1",
  name: "Estudo PETR4",
  createdAt: "2026-05-06T12:00:00.000Z",
  updatedAt: "2026-05-06T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  initialAssetPrices: { ...buildCatalogInitialAssetPrices(), PETR4: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: null,
  portfolioIds: ["portfolio-1"],
  runIds: [],
  journalEntryIds: [],
};

const portfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: "sim-1",
  name: "Carteira 1",
  createdAt: "2026-05-06T12:00:00.000Z",
  updatedAt: "2026-05-06T12:00:00.000Z",
  legs: [],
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

const run: SimulationRun = {
  id: "run-1",
  simulationId: "sim-1",
  portfolioIds: ["portfolio-1"],
  type: "temporal",
  createdAt: "2026-05-06T12:01:00.000Z",
  parameters: { scenarioId: "scenario-1" },
  results: { temporal: { pricePath: [], portfolioValuations: [], legValuations: [] } },
};

const journalEntry: JournalEntry = {
  id: "journal-1",
  simulationId: "sim-1",
  createdAt: "2026-05-06T12:02:00.000Z",
  kind: "note",
  content: "Initial thesis.",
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
  notes: "Validar assimetria antes da entrada.",
  createdAt: "2026-05-06T12:00:00.000Z",
  updatedAt: "2026-05-06T12:00:00.000Z",
};

const simulatedAccount: SimulatedAccount = {
  id: "account-1",
  simulationId: "sim-1",
  name: "Conta operacional",
  initialCapital: 50000,
  cashBalance: 46800,
  currentDay: 2,
  positions: [],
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

const pendingOrder: SimulatedPendingOrder = {
  id: "pending-1",
  simulationId: "sim-1",
  accountId: "account-1",
  kind: "limit",
  side: "buy",
  ticker: "PETR4",
  assetClass: "stock",
  quantity: 100,
  limitPrice: 31,
  reservedCash: 3100,
  blockedQuantity: 0,
  status: "pending",
  createdDay: 1,
  createdAt: "2026-06-08T12:01:30.000Z",
  updatedAt: "2026-06-08T12:01:30.000Z",
  filledDay: null,
  filledPrice: null,
  filledOrderId: null,
  filledSegmentId: null,
  filledCandleId: null,
  cancelledAt: null,
  discardedAt: null,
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
  metadata: { orderId: "order-1" },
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

const marketSegment: MarketSegment = {
  id: "segment-1",
  simulationId: "sim-1",
  accountId: "account-1",
  startDay: 0,
  endDay: 2,
  scenario: {
    id: "scenario-1",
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

const marketCandle: MarketCandle = {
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
};

const dailyAccountSnapshot: DailyAccountSnapshot = {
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
  positionCount: 0,
  closingPrices: { PETR4: 33 },
  positions: [],
  pendingOrders: [],
  createdAt: "2026-06-15T12:02:00.000Z",
};

const optionContract: OptionContract = {
  id: "contract-1",
  code: "PETR4-C-30-3200",
  simulationId: "sim-1",
  accountId: "account-1",
  underlyingTicker: "PETR4",
  type: "call",
  strike: 32,
  expirationDay: 30,
  source: "automatic",
  exerciseStyle: "european",
  multiplier: 1,
  createdAt: "2026-06-15T12:00:00.000Z",
};

const optionQuote: OptionQuote = {
  id: "contract-1:1",
  contractId: "contract-1",
  simulationId: "sim-1",
  accountId: "account-1",
  day: 1,
  underlyingPrice: 33,
  marketPrice: 2.35,
  theoreticalPrice: 2.3,
  intrinsicValue: 1,
  timeValue: 1.3,
  delta: 0.61,
  theta: -0.03,
  volatilityAnnual: 0.28,
  moneyness: "ITM",
};

describe("indexedDb persistence adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let hasRunUpgrade = false;
    fakeUpgradeDb.objectStoreNames.contains.mockReturnValue(false);
    Object.values(fakeStores).forEach((store) => {
      store.indexNames.contains.mockReturnValue(false);
    });
    fakeUpgradeDb.createObjectStore.mockImplementation((storeName: keyof typeof fakeStores) => {
      return fakeStores[storeName];
    });
    fakeUpgradeTransaction.objectStore.mockImplementation(
      (storeName: keyof typeof fakeStores) => fakeStores[storeName],
    );
    fakeTx.done = Promise.resolve();
    fakeTx.objectStore.mockImplementation((storeName: keyof typeof fakeTransactionStores) => {
      return fakeTransactionStores[storeName];
    });
    Object.values(fakeTransactionStores).forEach((store) => {
      store.count.mockResolvedValue(0);
    });
    fakePortfolioIndex.getAll.mockResolvedValue([]);
    fakeTransactionStores.portfolios.index.mockReturnValue(fakePortfolioIndex);
    fakeDb.transaction.mockReturnValue(fakeTx);
    fakeDb.count.mockResolvedValue(0);
    openDB.mockImplementation((_name: string, _version: number, options: { upgrade: (...args: unknown[]) => void }) => {
      if (!hasRunUpgrade) {
        options.upgrade(fakeUpgradeDb, 7, 8, fakeUpgradeTransaction);
        hasRunUpgrade = true;
      }
      return Promise.resolve(fakeDb);
    });
  });

  it("opens the beta database with versioned object stores and indexes", async () => {
    const { listPortfoliosBySimulation, listSimulations } = await import("../storage/indexedDb");
    fakeDb.getAll.mockResolvedValueOnce([]);
    fakeDb.getAllFromIndex.mockResolvedValueOnce([]);

    await listSimulations();
    await listPortfoliosBySimulation("sim-1");

    expect(openDB).toHaveBeenCalledWith(
      "simulador-estrategias-b3",
      8,
      expect.objectContaining({ upgrade: expect.any(Function) }),
    );
    expect(openDB).toHaveBeenCalledTimes(2);
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("simulations", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("assumptionRevisions", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("portfolios", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("runs", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("journalEntries", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("tradeTheses", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("simulatedAccounts", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("simulatedOrders", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("pendingOrders", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("timelineEvents", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("accountCheckpoints", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("marketSegments", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("marketCandles", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("dailyAccountSnapshots", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("optionContracts", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("optionQuotes", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledTimes(16);
    expect(fakeStores.assumptionRevisions.createIndex).toHaveBeenCalledWith(
      "by-simulation",
      "simulationId",
    );
    expect(fakeStores.assumptionRevisions.createIndex).toHaveBeenCalledWith(
      "by-effective-day",
      "effectiveFromDay",
    );
    expect(fakeStores.assumptionRevisions.put).not.toHaveBeenCalled();
    expect(fakeStores.portfolios.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.runs.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.journalEntries.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.tradeTheses.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.simulatedAccounts.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.simulatedOrders.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.simulatedOrders.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.pendingOrders.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.pendingOrders.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.pendingOrders.createIndex).toHaveBeenCalledWith("by-status", "status");
    expect(fakeStores.timelineEvents.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.timelineEvents.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.accountCheckpoints.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.accountCheckpoints.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.marketSegments.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.marketSegments.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.marketCandles.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.marketCandles.createIndex).toHaveBeenCalledWith("by-segment", "segmentId");
    expect(fakeStores.marketCandles.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.dailyAccountSnapshots.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.dailyAccountSnapshots.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.optionContracts.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.optionContracts.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.optionContracts.createIndex).toHaveBeenCalledWith("by-underlying", "underlyingTicker");
    expect(fakeStores.optionQuotes.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.optionQuotes.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.optionQuotes.createIndex).toHaveBeenCalledWith("by-contract", "contractId");
    expect(fakeStores.simulations.createIndex).not.toHaveBeenCalled();
  });

  it("migrates old v1 databases by creating only missing beta stores", async () => {
    const { listSimulations } = await import("../storage/indexedDb");
    fakeUpgradeDb.objectStoreNames.contains.mockImplementation((storeName: string) =>
      ["simulations", "portfolios", "runs", "journalEntries", "tradeTheses"].includes(storeName),
    );
    fakeDb.getAll.mockResolvedValueOnce([]);

    await listSimulations();

    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("simulatedAccounts", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("assumptionRevisions", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("simulatedOrders", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("pendingOrders", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("timelineEvents", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("accountCheckpoints", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("marketSegments", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("marketCandles", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("dailyAccountSnapshots", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("optionContracts", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("optionQuotes", { keyPath: "id" });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledTimes(11);
    expect(fakeUpgradeTransaction.objectStore).toHaveBeenCalledWith("portfolios");
    expect(fakeStores.portfolios.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.runs.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.journalEntries.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.tradeTheses.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.simulatedAccounts.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.simulatedOrders.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.simulatedOrders.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.pendingOrders.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.pendingOrders.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.pendingOrders.createIndex).toHaveBeenCalledWith("by-status", "status");
    expect(fakeStores.timelineEvents.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.timelineEvents.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.accountCheckpoints.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.accountCheckpoints.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.marketSegments.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.marketSegments.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.marketCandles.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.marketCandles.createIndex).toHaveBeenCalledWith("by-segment", "segmentId");
    expect(fakeStores.marketCandles.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.dailyAccountSnapshots.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.dailyAccountSnapshots.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.optionContracts.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.optionContracts.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.optionContracts.createIndex).toHaveBeenCalledWith("by-underlying", "underlyingTicker");
    expect(fakeStores.optionQuotes.createIndex).toHaveBeenCalledWith("by-account", "accountId");
    expect(fakeStores.optionQuotes.createIndex).toHaveBeenCalledWith("by-simulation", "simulationId");
    expect(fakeStores.optionQuotes.createIndex).toHaveBeenCalledWith("by-contract", "contractId");
  });

  it("upgrades a complete v7 database by adding only the assumption revisions store", async () => {
    const { listSimulations } = await import("../storage/indexedDb");
    fakeUpgradeDb.objectStoreNames.contains.mockImplementation(
      (storeName: string) => storeName !== "assumptionRevisions",
    );
    Object.entries(fakeStores).forEach(([storeName, store]) => {
      store.indexNames.contains.mockReturnValue(
        storeName !== "assumptionRevisions",
      );
    });
    fakeDb.getAll.mockResolvedValueOnce([]);

    await listSimulations();

    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledWith("assumptionRevisions", {
      keyPath: "id",
    });
    expect(fakeUpgradeDb.createObjectStore).toHaveBeenCalledTimes(1);
    expect(fakeStores.assumptionRevisions.createIndex).toHaveBeenCalledWith(
      "by-simulation",
      "simulationId",
    );
    expect(fakeStores.assumptionRevisions.createIndex).toHaveBeenCalledWith(
      "by-effective-day",
      "effectiveFromDay",
    );
    expect(fakeStores.assumptionRevisions.put).not.toHaveBeenCalled();
  });

  it("saves and lists simulations and portfolios through typed stores", async () => {
    const { listPortfoliosBySimulation, listSimulations, savePortfolio, saveSimulation } = await import(
      "../storage/indexedDb"
    );
    fakeDb.getAll.mockResolvedValueOnce([simulation]);
    fakeDb.getAllFromIndex.mockResolvedValueOnce([portfolio]);

    await saveSimulation(simulation);
    await savePortfolio(portfolio);

    await expect(listSimulations()).resolves.toEqual([simulation]);
    await expect(listPortfoliosBySimulation("sim-1")).resolves.toEqual([portfolio]);
    expect(fakeDb.put).toHaveBeenCalledWith("simulations", simulation);
    expect(fakeDb.put).toHaveBeenCalledWith("portfolios", portfolio);
    expect(fakeDb.getAll).toHaveBeenCalledWith("simulations");
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("portfolios", "by-simulation", "sim-1");
  });

  it("saves and lists simulation runs by simulation", async () => {
    const { listRunsBySimulation, saveSimulationRun } = await import("../storage/indexedDb");
    fakeDb.getAllFromIndex.mockResolvedValueOnce([run]);

    await saveSimulationRun(run);

    await expect(listRunsBySimulation("sim-1")).resolves.toEqual([run]);
    expect(fakeDb.put).toHaveBeenCalledWith("runs", run);
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("runs", "by-simulation", "sim-1");
  });

  it("saves a simulation and its new run in one readwrite transaction", async () => {
    const { saveSimulationRunWithSimulation } = await import("../storage/indexedDb");

    await saveSimulationRunWithSimulation(simulation, run);

    expect(fakeDb.transaction).toHaveBeenCalledWith(
      ["simulations", "runs"],
      "readwrite",
    );
    expect(fakeTransactionStores.simulations.put).toHaveBeenCalledWith(simulation);
    expect(fakeTransactionStores.runs.put).toHaveBeenCalledWith(run);
  });

  it("saves a simulation, its portfolios, and its new journal entry in one readwrite transaction", async () => {
    const { saveJournalEntryWithSimulation } = await import("../storage/indexedDb");

    await saveJournalEntryWithSimulation(simulation, [portfolio], journalEntry);

    expect(fakeDb.transaction).toHaveBeenCalledWith(
      ["simulations", "portfolios", "journalEntries"],
      "readwrite",
    );
    expect(fakeTransactionStores.portfolios.index).toHaveBeenCalledWith("by-simulation");
    expect(fakePortfolioIndex.getAll).toHaveBeenCalledWith("sim-1");
    expect(fakeTransactionStores.simulations.put).toHaveBeenCalledWith(simulation);
    expect(fakeTransactionStores.portfolios.put).toHaveBeenCalledWith(portfolio);
    expect(fakeTransactionStores.journalEntries.put).toHaveBeenCalledWith(journalEntry);
  });

  it("saves a simulation, portfolios, run, and journal entry in one readwrite transaction", async () => {
    const { saveSimulationRunWithJournalEntry } = await import("../storage/indexedDb");

    await saveSimulationRunWithJournalEntry(simulation, [portfolio], run, journalEntry);

    expect(fakeDb.transaction).toHaveBeenCalledWith(
      ["simulations", "portfolios", "runs", "journalEntries"],
      "readwrite",
    );
    expect(fakeTransactionStores.portfolios.index).toHaveBeenCalledWith("by-simulation");
    expect(fakePortfolioIndex.getAll).toHaveBeenCalledWith("sim-1");
    expect(fakeTransactionStores.simulations.put).toHaveBeenCalledWith(simulation);
    expect(fakeTransactionStores.portfolios.put).toHaveBeenCalledWith(portfolio);
    expect(fakeTransactionStores.runs.put).toHaveBeenCalledWith(run);
    expect(fakeTransactionStores.journalEntries.put).toHaveBeenCalledWith(journalEntry);
  });

  it("saves and lists journal entries by simulation", async () => {
    const { listJournalEntriesBySimulation, saveJournalEntry } = await import("../storage/indexedDb");
    fakeDb.getAllFromIndex.mockResolvedValueOnce([journalEntry]);

    await saveJournalEntry(journalEntry);

    await expect(listJournalEntriesBySimulation("sim-1")).resolves.toEqual([journalEntry]);
    expect(fakeDb.put).toHaveBeenCalledWith("journalEntries", journalEntry);
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("journalEntries", "by-simulation", "sim-1");
  });

  it("saves and lists trade theses by simulation", async () => {
    const { listTradeThesesBySimulation, saveTradeThesis } = await import("../storage/indexedDb");
    fakeDb.getAllFromIndex.mockResolvedValueOnce([tradeThesis]);

    await saveTradeThesis(tradeThesis);

    await expect(listTradeThesesBySimulation("sim-1")).resolves.toEqual([tradeThesis]);
    expect(fakeDb.put).toHaveBeenCalledWith("tradeTheses", tradeThesis);
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("tradeTheses", "by-simulation", "sim-1");
  });

  it("lists assumption revisions by simulation", async () => {
    const { listAssumptionRevisionsBySimulation } = await import("../storage/indexedDb");
    fakeDb.getAllFromIndex.mockResolvedValueOnce([assumptionRevision]);

    await expect(listAssumptionRevisionsBySimulation("sim-1")).resolves.toEqual([
      assumptionRevision,
    ]);
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith(
      "assumptionRevisions",
      "by-simulation",
      "sim-1",
    );
  });

  it("saves and lists operational V2 records by simulation", async () => {
    const {
      listAccountCheckpointsBySimulation,
      listSimulatedAccountsBySimulation,
      listSimulatedOrdersBySimulation,
      listPendingOrdersBySimulation,
      listTimelineEventsBySimulation,
      saveAccountCheckpoint,
      saveSimulatedAccount,
      saveSimulatedOrder,
      saveTimelineEvent,
    } = await import("../storage/indexedDb");
    fakeDb.getAllFromIndex
      .mockResolvedValueOnce([simulatedAccount])
      .mockResolvedValueOnce([simulatedOrder])
      .mockResolvedValueOnce([pendingOrder])
      .mockResolvedValueOnce([timelineEvent])
      .mockResolvedValueOnce([accountCheckpoint]);

    await saveSimulatedAccount(simulatedAccount);
    await saveSimulatedOrder(simulatedOrder);
    await saveTimelineEvent(timelineEvent);
    await saveAccountCheckpoint(accountCheckpoint);

    await expect(listSimulatedAccountsBySimulation("sim-1")).resolves.toEqual([simulatedAccount]);
    await expect(listSimulatedOrdersBySimulation("sim-1")).resolves.toEqual([simulatedOrder]);
    await expect(listPendingOrdersBySimulation("sim-1")).resolves.toEqual([pendingOrder]);
    await expect(listTimelineEventsBySimulation("sim-1")).resolves.toEqual([timelineEvent]);
    await expect(listAccountCheckpointsBySimulation("sim-1")).resolves.toEqual([
      accountCheckpoint,
    ]);
    expect(fakeDb.put).toHaveBeenCalledWith("simulatedAccounts", simulatedAccount);
    expect(fakeDb.put).toHaveBeenCalledWith("simulatedOrders", simulatedOrder);
    expect(fakeDb.put).toHaveBeenCalledWith("timelineEvents", timelineEvent);
    expect(fakeDb.put).toHaveBeenCalledWith("accountCheckpoints", accountCheckpoint);
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("simulatedAccounts", "by-simulation", "sim-1");
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("simulatedOrders", "by-simulation", "sim-1");
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("pendingOrders", "by-simulation", "sim-1");
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("timelineEvents", "by-simulation", "sim-1");
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("accountCheckpoints", "by-simulation", "sim-1");
  });

  it("lists continuous market records by simulation", async () => {
    const {
      listDailyAccountSnapshotsBySimulation,
      listMarketCandlesBySimulation,
      listMarketSegmentsBySimulation,
    } = await import("../storage/indexedDb");
    fakeDb.getAllFromIndex
      .mockResolvedValueOnce([marketSegment])
      .mockResolvedValueOnce([marketCandle])
      .mockResolvedValueOnce([dailyAccountSnapshot]);

    await expect(listMarketSegmentsBySimulation("sim-1")).resolves.toEqual([marketSegment]);
    await expect(listMarketCandlesBySimulation("sim-1")).resolves.toEqual([marketCandle]);
    await expect(listDailyAccountSnapshotsBySimulation("sim-1")).resolves.toEqual([
      dailyAccountSnapshot,
    ]);
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("marketSegments", "by-simulation", "sim-1");
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith("marketCandles", "by-simulation", "sim-1");
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith(
      "dailyAccountSnapshots",
      "by-simulation",
      "sim-1",
    );
  });

  it("lists option contracts and quotes by simulation", async () => {
    const { listOptionContractsBySimulation, listOptionQuotesBySimulation } = await import(
      "../storage/indexedDb"
    );
    fakeDb.getAllFromIndex
      .mockResolvedValueOnce([optionContract])
      .mockResolvedValueOnce([optionQuote]);

    await expect(listOptionContractsBySimulation("sim-1")).resolves.toEqual([optionContract]);
    await expect(listOptionQuotesBySimulation("sim-1")).resolves.toEqual([optionQuote]);
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith(
      "optionContracts",
      "by-simulation",
      "sim-1",
    );
    expect(fakeDb.getAllFromIndex).toHaveBeenCalledWith(
      "optionQuotes",
      "by-simulation",
      "sim-1",
    );
  });

  it("normalizes older stored simulations without scenarioId", async () => {
    const { listSimulations } = await import("../storage/indexedDb");
    const { scenarioId: _scenarioId, ...legacySimulation } = simulation;
    fakeDb.getAll.mockResolvedValueOnce([legacySimulation]);

    await expect(listSimulations()).resolves.toEqual([simulation]);
  });

  it("updates only changed project records in one readwrite transaction", async () => {
    const { updateStoredProjectState } = await import("../storage/indexedDb");
    const previousProject: ProjectState = {
      simulations: [simulation],
      assumptionRevisions: [assumptionRevision],
      portfolios: [portfolio],
      runs: [run],
      journalEntries: [journalEntry],
      tradeTheses: [tradeThesis],
      simulatedAccounts: [simulatedAccount],
      simulatedOrders: [simulatedOrder],
      pendingOrders: [pendingOrder],
      timelineEvents: [],
      accountCheckpoints: [accountCheckpoint],
      marketSegments: [marketSegment],
      marketCandles: [marketCandle],
      dailyAccountSnapshots: [],
      optionContracts: [optionContract],
      optionQuotes: [],
    };
    const updatedAccount = { ...simulatedAccount, currentDay: 3 };
    const updatedSegment = { ...marketSegment, revealedThroughDay: 2 };
    const updatedRevision = { ...assumptionRevision, riskFreeRate: 0.11 };
    const addedRevision = {
      ...assumptionRevision,
      id: "assumptions:sim-1:3",
      effectiveFromDay: 3,
      previousRevisionId: assumptionRevision.id,
    };
    const nextProject: ProjectState = {
      ...previousProject,
      assumptionRevisions: [updatedRevision, addedRevision],
      simulatedAccounts: [updatedAccount],
      pendingOrders: [],
      timelineEvents: [timelineEvent],
      marketSegments: [updatedSegment],
      dailyAccountSnapshots: [dailyAccountSnapshot],
      optionQuotes: [optionQuote],
    };
    let releaseTransaction: (() => void) | undefined;
    fakeTx.done = new Promise<void>((resolve) => {
      releaseTransaction = resolve;
    });

    let settled = false;
    const update = updateStoredProjectState(previousProject, nextProject).then(() => {
      settled = true;
    });

    await vi.waitFor(() => {
      expect(fakeDb.transaction).toHaveBeenCalledWith(
        [
          "simulations",
          "assumptionRevisions",
          "portfolios",
          "runs",
          "journalEntries",
          "tradeTheses",
          "simulatedAccounts",
          "simulatedOrders",
          "pendingOrders",
          "timelineEvents",
          "accountCheckpoints",
          "marketSegments",
          "marketCandles",
          "dailyAccountSnapshots",
          "optionContracts",
          "optionQuotes",
        ],
        "readwrite",
      );
    });
    for (const store of Object.values(fakeTransactionStores)) {
      expect(store.clear).not.toHaveBeenCalled();
    }
    expect(fakeTransactionStores.simulatedAccounts.put).toHaveBeenCalledWith(updatedAccount);
    expect(fakeTransactionStores.assumptionRevisions.put).toHaveBeenCalledTimes(2);
    expect(fakeTransactionStores.assumptionRevisions.put).toHaveBeenCalledWith(updatedRevision);
    expect(fakeTransactionStores.assumptionRevisions.put).toHaveBeenCalledWith(addedRevision);
    expect(fakeTransactionStores.marketSegments.put).toHaveBeenCalledWith(updatedSegment);
    expect(fakeTransactionStores.timelineEvents.put).toHaveBeenCalledWith(timelineEvent);
    expect(fakeTransactionStores.dailyAccountSnapshots.put).toHaveBeenCalledWith(
      dailyAccountSnapshot,
    );
    expect(fakeTransactionStores.optionQuotes.put).toHaveBeenCalledWith(optionQuote);
    expect(fakeTransactionStores.marketCandles.put).not.toHaveBeenCalled();
    expect(fakeTransactionStores.optionContracts.put).not.toHaveBeenCalled();
    expect(fakeTransactionStores.pendingOrders.delete).toHaveBeenCalledWith(pendingOrder.id);
    for (const [storeName, store] of Object.entries(fakeTransactionStores)) {
      if (storeName !== "pendingOrders") {
        expect(store.delete).not.toHaveBeenCalled();
      }
    }
    expect(settled).toBe(false);

    releaseTransaction?.();
    await update;

    expect(settled).toBe(true);
  });

  it("propagates an incremental transaction rejection", async () => {
    const { updateStoredProjectState } = await import("../storage/indexedDb");
    const project: ProjectState = {
      simulations: [simulation],
      assumptionRevisions: [assumptionRevision],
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
    };
    let rejectTransaction: ((error: Error) => void) | undefined;
    fakeTx.done = new Promise<void>((_resolve, reject) => {
      rejectTransaction = reject;
    });

    const update = updateStoredProjectState(project, project);
    rejectTransaction?.(new Error("transaction aborted"));

    await expect(update).rejects.toThrow(
      "transaction aborted",
    );
  });

  it("replaces project state including operational V2 stores in one readwrite transaction", async () => {
    const { replaceStoredProjectState } = await import("../storage/indexedDb");

    await replaceStoredProjectState({
      simulations: [simulation],
      assumptionRevisions: [assumptionRevision],
      portfolios: [portfolio],
      runs: [run],
      journalEntries: [journalEntry],
      tradeTheses: [tradeThesis],
      simulatedAccounts: [simulatedAccount],
      simulatedOrders: [simulatedOrder],
      pendingOrders: [pendingOrder],
      timelineEvents: [timelineEvent],
      accountCheckpoints: [accountCheckpoint],
      marketSegments: [marketSegment],
      marketCandles: [marketCandle],
      dailyAccountSnapshots: [dailyAccountSnapshot],
      optionContracts: [optionContract],
      optionQuotes: [optionQuote],
    });

    expect(fakeDb.transaction).toHaveBeenCalledWith(
      [
        "simulations",
        "assumptionRevisions",
        "portfolios",
        "runs",
        "journalEntries",
        "tradeTheses",
        "simulatedAccounts",
        "simulatedOrders",
        "pendingOrders",
        "timelineEvents",
        "accountCheckpoints",
        "marketSegments",
        "marketCandles",
        "dailyAccountSnapshots",
        "optionContracts",
        "optionQuotes",
      ],
      "readwrite",
    );
    expect(fakeTx.objectStore).toHaveBeenCalledWith("simulations");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("assumptionRevisions");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("portfolios");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("runs");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("journalEntries");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("tradeTheses");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("simulatedAccounts");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("simulatedOrders");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("pendingOrders");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("timelineEvents");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("accountCheckpoints");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("marketSegments");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("marketCandles");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("dailyAccountSnapshots");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("optionContracts");
    expect(fakeTx.objectStore).toHaveBeenCalledWith("optionQuotes");
    expect(fakeTransactionStores.simulations.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.assumptionRevisions.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.portfolios.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.runs.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.journalEntries.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.tradeTheses.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.simulatedAccounts.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.simulatedOrders.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.pendingOrders.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.timelineEvents.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.accountCheckpoints.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.marketSegments.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.marketCandles.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.dailyAccountSnapshots.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.optionContracts.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.optionQuotes.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.simulations.put).toHaveBeenCalledWith(simulation);
    expect(fakeTransactionStores.assumptionRevisions.put).toHaveBeenCalledWith(assumptionRevision);
    expect(fakeTransactionStores.portfolios.put).toHaveBeenCalledWith(portfolio);
    expect(fakeTransactionStores.runs.put).toHaveBeenCalledWith(run);
    expect(fakeTransactionStores.journalEntries.put).toHaveBeenCalledWith(journalEntry);
    expect(fakeTransactionStores.tradeTheses.put).toHaveBeenCalledWith(tradeThesis);
    expect(fakeTransactionStores.simulatedAccounts.put).toHaveBeenCalledWith(simulatedAccount);
    expect(fakeTransactionStores.simulatedOrders.put).toHaveBeenCalledWith(simulatedOrder);
    expect(fakeTransactionStores.pendingOrders.put).toHaveBeenCalledWith(pendingOrder);
    expect(fakeTransactionStores.timelineEvents.put).toHaveBeenCalledWith(timelineEvent);
    expect(fakeTransactionStores.accountCheckpoints.put).toHaveBeenCalledWith(accountCheckpoint);
    expect(fakeTransactionStores.marketSegments.put).toHaveBeenCalledWith(marketSegment);
    expect(fakeTransactionStores.marketCandles.put).toHaveBeenCalledWith(marketCandle);
    expect(fakeTransactionStores.dailyAccountSnapshots.put).toHaveBeenCalledWith(dailyAccountSnapshot);
    expect(fakeTransactionStores.optionContracts.put).toHaveBeenCalledWith(optionContract);
    expect(fakeTransactionStores.optionQuotes.put).toHaveBeenCalledWith(optionQuote);
  });

  it("clears and verifies all 16 project stores in one transaction", async () => {
    const { clearStoredProjectState } = await import("../storage/indexedDb");

    await clearStoredProjectState();

    const storeNames = Object.keys(fakeTransactionStores);
    expect(storeNames).toHaveLength(16);
    expect(fakeDb.transaction).toHaveBeenCalledWith(storeNames, "readwrite");
    for (const [storeName, store] of Object.entries(fakeTransactionStores)) {
      expect(store.clear).toHaveBeenCalledOnce();
      expect(store.count).toHaveBeenCalledOnce();
    }
    expect(fakeDb.count).not.toHaveBeenCalled();
    expect(fakeTx.abort).not.toHaveBeenCalled();
  });

  it("aborts the clearing transaction when verification finds any residue", async () => {
    const { clearStoredProjectState } = await import("../storage/indexedDb");
    fakeTransactionStores.timelineEvents.count.mockResolvedValue(1);

    await expect(clearStoredProjectState()).rejects.toThrow(
      "timelineEvents",
    );
    expect(fakeTx.abort).toHaveBeenCalledOnce();
    expect(fakeDb.count).not.toHaveBeenCalled();
  });

  it("clears option and assumption revision residues when replacing a project", async () => {
    const { replaceStoredProjectState } = await import("../storage/indexedDb");

    await replaceStoredProjectState({
      simulations: [simulation],
      assumptionRevisions: [],
      portfolios: [portfolio],
      optionContracts: [],
      optionQuotes: [],
    });

    expect(fakeTransactionStores.optionContracts.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.optionQuotes.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.assumptionRevisions.clear).toHaveBeenCalledOnce();
    expect(fakeTransactionStores.optionContracts.put).not.toHaveBeenCalled();
    expect(fakeTransactionStores.optionQuotes.put).not.toHaveBeenCalled();
    expect(fakeTransactionStores.assumptionRevisions.put).not.toHaveBeenCalled();
  });

  it("saves a simulation with its portfolios in one readwrite transaction", async () => {
    const { saveSimulationWithPortfolios } = await import("../storage/indexedDb");

    await saveSimulationWithPortfolios(simulation, [portfolio]);

    expect(fakeDb.transaction).toHaveBeenCalledWith(
      ["simulations", "portfolios"],
      "readwrite",
    );
    expect(fakeTransactionStores.simulations.clear).not.toHaveBeenCalled();
    expect(fakeTransactionStores.portfolios.clear).not.toHaveBeenCalled();
    expect(fakeTransactionStores.portfolios.index).toHaveBeenCalledWith("by-simulation");
    expect(fakePortfolioIndex.getAll).toHaveBeenCalledWith("sim-1");
    expect(fakeTransactionStores.simulations.put).toHaveBeenCalledWith(simulation);
    expect(fakeTransactionStores.portfolios.put).toHaveBeenCalledWith(portfolio);
  });

  it("removes portfolios no longer linked to the saved simulation", async () => {
    const { saveSimulationWithPortfolios } = await import("../storage/indexedDb");
    fakePortfolioIndex.getAll.mockResolvedValueOnce([
      portfolio,
      { ...portfolio, id: "portfolio-stale" },
    ]);

    await saveSimulationWithPortfolios(simulation, [portfolio]);

    expect(fakeTransactionStores.portfolios.delete).toHaveBeenCalledWith("portfolio-stale");
    expect(fakeTransactionStores.portfolios.delete).toHaveBeenCalledTimes(1);
  });
});
