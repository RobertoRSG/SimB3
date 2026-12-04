import { openDB, type DBSchema } from "idb";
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
import { normalizeSimulation } from "./normalization";
import { buildProjectStateDiff, PROJECT_STORE_FIELDS } from "./projectStateDiff";

interface AlphaDb extends DBSchema {
  simulations: {
    key: string;
    value: Simulation;
  };
  assumptionRevisions: {
    key: string;
    value: SimulationAssumptionRevision;
    indexes: { "by-simulation": string; "by-effective-day": number };
  };
  portfolios: {
    key: string;
    value: Portfolio;
    indexes: { "by-simulation": string };
  };
  runs: {
    key: string;
    value: SimulationRun;
    indexes: { "by-simulation": string };
  };
  journalEntries: {
    key: string;
    value: JournalEntry;
    indexes: { "by-simulation": string };
  };
  tradeTheses: {
    key: string;
    value: TradeThesis;
    indexes: { "by-simulation": string };
  };
  simulatedAccounts: {
    key: string;
    value: SimulatedAccount;
    indexes: { "by-simulation": string };
  };
  simulatedOrders: {
    key: string;
    value: SimulatedOrder;
    indexes: { "by-account": string; "by-simulation": string };
  };
  pendingOrders: {
    key: string;
    value: SimulatedPendingOrder;
    indexes: { "by-account": string; "by-simulation": string; "by-status": string };
  };
  timelineEvents: {
    key: string;
    value: TimelineEvent;
    indexes: { "by-account": string; "by-simulation": string };
  };
  accountCheckpoints: {
    key: string;
    value: AccountCheckpoint;
    indexes: { "by-account": string; "by-simulation": string };
  };
  marketSegments: {
    key: string;
    value: MarketSegment;
    indexes: { "by-account": string; "by-simulation": string };
  };
  marketCandles: {
    key: string;
    value: MarketCandle;
    indexes: { "by-account": string; "by-segment": string; "by-simulation": string };
  };
  dailyAccountSnapshots: {
    key: string;
    value: DailyAccountSnapshot;
    indexes: { "by-account": string; "by-simulation": string };
  };
  optionContracts: {
    key: string;
    value: OptionContract;
    indexes: { "by-account": string; "by-simulation": string; "by-underlying": string };
  };
  optionQuotes: {
    key: string;
    value: OptionQuote;
    indexes: { "by-account": string; "by-simulation": string; "by-contract": string };
  };
}

const DB_NAME = "simulador-estrategias-b3";
const DB_VERSION = 8;
type StoreName =
  | "simulations"
  | "assumptionRevisions"
  | "portfolios"
  | "runs"
  | "journalEntries"
  | "tradeTheses"
  | "simulatedAccounts"
  | "simulatedOrders"
  | "pendingOrders"
  | "timelineEvents"
  | "accountCheckpoints"
  | "marketSegments"
  | "marketCandles"
  | "dailyAccountSnapshots"
  | "optionContracts"
  | "optionQuotes";

async function getDb() {
  return openDB<AlphaDb>(DB_NAME, DB_VERSION, {
    upgrade(db, _oldVersion, _newVersion, transaction) {
      const upgradeDb = db as unknown as UpgradeDb;
      const upgradeTransaction = transaction as unknown as UpgradeTransaction;

      if (!upgradeDb.objectStoreNames.contains("simulations")) {
        upgradeDb.createObjectStore("simulations", { keyPath: "id" });
      }

      const assumptionRevisions = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "assumptionRevisions",
      );
      createIndexIfMissing(assumptionRevisions, "by-simulation", "simulationId");
      createIndexIfMissing(assumptionRevisions, "by-effective-day", "effectiveFromDay");

      const portfolios = getOrCreateObjectStore(upgradeDb, upgradeTransaction, "portfolios");
      createIndexIfMissing(portfolios, "by-simulation", "simulationId");

      const runs = getOrCreateObjectStore(upgradeDb, upgradeTransaction, "runs");
      createIndexIfMissing(runs, "by-simulation", "simulationId");

      const journalEntries = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "journalEntries",
      );
      createIndexIfMissing(journalEntries, "by-simulation", "simulationId");

      const tradeTheses = getOrCreateObjectStore(upgradeDb, upgradeTransaction, "tradeTheses");
      createIndexIfMissing(tradeTheses, "by-simulation", "simulationId");

      const simulatedAccounts = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "simulatedAccounts",
      );
      createIndexIfMissing(simulatedAccounts, "by-simulation", "simulationId");

      const simulatedOrders = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "simulatedOrders",
      );
      createIndexIfMissing(simulatedOrders, "by-account", "accountId");
      createIndexIfMissing(simulatedOrders, "by-simulation", "simulationId");

      const pendingOrders = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "pendingOrders",
      );
      createIndexIfMissing(pendingOrders, "by-account", "accountId");
      createIndexIfMissing(pendingOrders, "by-simulation", "simulationId");
      createIndexIfMissing(pendingOrders, "by-status", "status");

      const timelineEvents = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "timelineEvents",
      );
      createIndexIfMissing(timelineEvents, "by-account", "accountId");
      createIndexIfMissing(timelineEvents, "by-simulation", "simulationId");

      const accountCheckpoints = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "accountCheckpoints",
      );
      createIndexIfMissing(accountCheckpoints, "by-account", "accountId");
      createIndexIfMissing(accountCheckpoints, "by-simulation", "simulationId");

      const marketSegments = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "marketSegments",
      );
      createIndexIfMissing(marketSegments, "by-account", "accountId");
      createIndexIfMissing(marketSegments, "by-simulation", "simulationId");

      const marketCandles = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "marketCandles",
      );
      createIndexIfMissing(marketCandles, "by-account", "accountId");
      createIndexIfMissing(marketCandles, "by-segment", "segmentId");
      createIndexIfMissing(marketCandles, "by-simulation", "simulationId");

      const dailyAccountSnapshots = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "dailyAccountSnapshots",
      );
      createIndexIfMissing(dailyAccountSnapshots, "by-account", "accountId");
      createIndexIfMissing(dailyAccountSnapshots, "by-simulation", "simulationId");

      const optionContracts = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "optionContracts",
      );
      createIndexIfMissing(optionContracts, "by-account", "accountId");
      createIndexIfMissing(optionContracts, "by-simulation", "simulationId");
      createIndexIfMissing(optionContracts, "by-underlying", "underlyingTicker");

      const optionQuotes = getOrCreateObjectStore(
        upgradeDb,
        upgradeTransaction,
        "optionQuotes",
      );
      createIndexIfMissing(optionQuotes, "by-account", "accountId");
      createIndexIfMissing(optionQuotes, "by-simulation", "simulationId");
      createIndexIfMissing(optionQuotes, "by-contract", "contractId");
    },
  });
}

type UpgradeObjectStore = {
  indexNames: { contains: (indexName: string) => boolean };
  createIndex: (indexName: string, keyPath: string) => unknown;
};

type UpgradeDb = {
  objectStoreNames: { contains: (storeName: StoreName) => boolean };
  createObjectStore: (
    storeName: StoreName,
    options: { keyPath: string },
  ) => UpgradeObjectStore;
};

type UpgradeTransaction = {
  objectStore: (storeName: StoreName) => UpgradeObjectStore;
};

function getOrCreateObjectStore(
  db: UpgradeDb,
  transaction: UpgradeTransaction,
  storeName: StoreName,
): UpgradeObjectStore {
  if (db.objectStoreNames.contains(storeName)) {
    return transaction.objectStore(storeName);
  }

  return db.createObjectStore(storeName, { keyPath: "id" });
}

function createIndexIfMissing(store: UpgradeObjectStore, indexName: string, keyPath: string): void {
  if (!store.indexNames.contains(indexName)) {
    store.createIndex(indexName, keyPath);
  }
}

export async function saveSimulation(simulation: Simulation): Promise<void> {
  const db = await getDb();
  await db.put("simulations", simulation);
}

export async function listSimulations(): Promise<Simulation[]> {
  const db = await getDb();
  const simulations = await db.getAll("simulations");
  return simulations.map(normalizeSimulation);
}

export async function listAssumptionRevisionsBySimulation(
  simulationId: string,
): Promise<SimulationAssumptionRevision[]> {
  const db = await getDb();
  return db.getAllFromIndex("assumptionRevisions", "by-simulation", simulationId);
}

export async function savePortfolio(portfolio: Portfolio): Promise<void> {
  const db = await getDb();
  await db.put("portfolios", portfolio);
}

export async function listPortfoliosBySimulation(simulationId: string): Promise<Portfolio[]> {
  const db = await getDb();
  return db.getAllFromIndex("portfolios", "by-simulation", simulationId);
}

export async function saveSimulationRun(run: SimulationRun): Promise<void> {
  const db = await getDb();
  await db.put("runs", run);
}

export async function saveSimulationRunWithSimulation(
  simulation: Simulation,
  run: SimulationRun,
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["simulations", "runs"], "readwrite");
  const simulations = tx.objectStore("simulations");
  const runs = tx.objectStore("runs");

  await Promise.all([
    simulations.put(simulation),
    runs.put(run),
    tx.done,
  ]);
}

export async function saveSimulationRunWithJournalEntry(
  simulation: Simulation,
  simulationPortfolios: Portfolio[],
  run: SimulationRun,
  entry: JournalEntry,
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["simulations", "portfolios", "runs", "journalEntries"], "readwrite");
  const simulations = tx.objectStore("simulations");
  const portfolios = tx.objectStore("portfolios");
  const runs = tx.objectStore("runs");
  const journalEntries = tx.objectStore("journalEntries");
  const portfolioWrites = await syncSimulationPortfolios(
    portfolios,
    simulation,
    simulationPortfolios,
  );

  await Promise.all([
    simulations.put(simulation),
    ...portfolioWrites,
    runs.put(run),
    journalEntries.put(entry),
    tx.done,
  ]);
}

export async function listRunsBySimulation(simulationId: string): Promise<SimulationRun[]> {
  const db = await getDb();
  return db.getAllFromIndex("runs", "by-simulation", simulationId);
}

export async function saveJournalEntry(entry: JournalEntry): Promise<void> {
  const db = await getDb();
  await db.put("journalEntries", entry);
}

export async function saveTradeThesis(thesis: TradeThesis): Promise<void> {
  const db = await getDb();
  await db.put("tradeTheses", thesis);
}

export async function saveJournalEntryWithSimulation(
  simulation: Simulation,
  simulationPortfolios: Portfolio[],
  entry: JournalEntry,
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["simulations", "portfolios", "journalEntries"], "readwrite");
  const simulations = tx.objectStore("simulations");
  const portfolios = tx.objectStore("portfolios");
  const journalEntries = tx.objectStore("journalEntries");
  const portfolioWrites = await syncSimulationPortfolios(
    portfolios,
    simulation,
    simulationPortfolios,
  );

  await Promise.all([
    simulations.put(simulation),
    ...portfolioWrites,
    journalEntries.put(entry),
    tx.done,
  ]);
}

export async function listJournalEntriesBySimulation(
  simulationId: string,
): Promise<JournalEntry[]> {
  const db = await getDb();
  return db.getAllFromIndex("journalEntries", "by-simulation", simulationId);
}

export async function listTradeThesesBySimulation(simulationId: string): Promise<TradeThesis[]> {
  const db = await getDb();
  return db.getAllFromIndex("tradeTheses", "by-simulation", simulationId);
}

export async function saveSimulatedAccount(account: SimulatedAccount): Promise<void> {
  const db = await getDb();
  await db.put("simulatedAccounts", account);
}

export async function listSimulatedAccountsBySimulation(
  simulationId: string,
): Promise<SimulatedAccount[]> {
  const db = await getDb();
  return db.getAllFromIndex("simulatedAccounts", "by-simulation", simulationId);
}

export async function saveSimulatedOrder(order: SimulatedOrder): Promise<void> {
  const db = await getDb();
  await db.put("simulatedOrders", order);
}

export async function listSimulatedOrdersBySimulation(
  simulationId: string,
): Promise<SimulatedOrder[]> {
  const db = await getDb();
  return db.getAllFromIndex("simulatedOrders", "by-simulation", simulationId);
}

export async function listPendingOrdersBySimulation(
  simulationId: string,
): Promise<SimulatedPendingOrder[]> {
  const db = await getDb();
  return db.getAllFromIndex("pendingOrders", "by-simulation", simulationId);
}

export async function saveTimelineEvent(event: TimelineEvent): Promise<void> {
  const db = await getDb();
  await db.put("timelineEvents", event);
}

export async function listTimelineEventsBySimulation(
  simulationId: string,
): Promise<TimelineEvent[]> {
  const db = await getDb();
  return db.getAllFromIndex("timelineEvents", "by-simulation", simulationId);
}

export async function saveAccountCheckpoint(checkpoint: AccountCheckpoint): Promise<void> {
  const db = await getDb();
  await db.put("accountCheckpoints", checkpoint);
}

export async function listAccountCheckpointsBySimulation(
  simulationId: string,
): Promise<AccountCheckpoint[]> {
  const db = await getDb();
  return db.getAllFromIndex("accountCheckpoints", "by-simulation", simulationId);
}

export async function listMarketSegmentsBySimulation(
  simulationId: string,
): Promise<MarketSegment[]> {
  const db = await getDb();
  return db.getAllFromIndex("marketSegments", "by-simulation", simulationId);
}

export async function listMarketCandlesBySimulation(simulationId: string): Promise<MarketCandle[]> {
  const db = await getDb();
  return db.getAllFromIndex("marketCandles", "by-simulation", simulationId);
}

export async function listDailyAccountSnapshotsBySimulation(
  simulationId: string,
): Promise<DailyAccountSnapshot[]> {
  const db = await getDb();
  return db.getAllFromIndex("dailyAccountSnapshots", "by-simulation", simulationId);
}

export async function listOptionContractsBySimulation(
  simulationId: string,
): Promise<OptionContract[]> {
  const db = await getDb();
  return db.getAllFromIndex("optionContracts", "by-simulation", simulationId);
}

export async function listOptionQuotesBySimulation(simulationId: string): Promise<OptionQuote[]> {
  const db = await getDb();
  return db.getAllFromIndex("optionQuotes", "by-simulation", simulationId);
}

type IncrementalProjectObjectStore = {
  delete: (id: string) => unknown;
  put: (record: { id: string }) => unknown;
};

export async function updateStoredProjectState(
  previous: ProjectState,
  next: ProjectState,
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction([...PROJECT_STORE_FIELDS], "readwrite");
  const diff = buildProjectStateDiff(previous, next);
  const operations: unknown[] = [];

  for (const field of PROJECT_STORE_FIELDS) {
    const store = tx.objectStore(field) as unknown as IncrementalProjectObjectStore;
    const mutation = diff[field];

    operations.push(
      ...mutation.deleteIds.map((id) => store.delete(id)),
      ...mutation.putRecords.map((record) => store.put(record)),
    );
  }

  await Promise.all([...operations, tx.done]);
}

export async function clearStoredProjectState(): Promise<void> {
  const db = await getDb();
  const storeNames = [...PROJECT_STORE_FIELDS];
  const tx = db.transaction(storeNames, "readwrite");
  const transactionStores = storeNames.map((storeName) => ({
    storeName,
    store: tx.objectStore(storeName),
  }));
  const clearOperations = transactionStores.map(({ store }) => store.clear());
  const countOperations = transactionStores.map(async ({ storeName, store }) => ({
    storeName,
    count: await store.count(),
  }));

  try {
    await Promise.all(clearOperations);
    const remainingRecords = await Promise.all(countOperations);
    const storesWithResidue = remainingRecords
      .filter(({ count }) => count !== 0)
      .map(({ storeName }) => storeName);

    if (storesWithResidue.length > 0) {
      tx.abort();
      throw new Error(
        `A limpeza local não pôde ser verificada nas coleções: ${storesWithResidue.join(", ")}.`,
      );
    }

    await tx.done;
  } catch (error) {
    try {
      await tx.done;
    } catch {
      // Consumir a rejeição da transação preserva como causa o erro específico acima.
    }
    throw error;
  }
}

export async function replaceStoredProjectState(
  project: Pick<ProjectState, "simulations" | "portfolios"> &
    Partial<
      Pick<
        ProjectState,
        | "assumptionRevisions"
        | "runs"
        | "journalEntries"
        | "tradeTheses"
        | "simulatedAccounts"
        | "simulatedOrders"
        | "pendingOrders"
        | "timelineEvents"
        | "accountCheckpoints"
        | "marketSegments"
        | "marketCandles"
        | "dailyAccountSnapshots"
        | "optionContracts"
        | "optionQuotes"
      >
    >,
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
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
  const simulations = tx.objectStore("simulations");
  const assumptionRevisions = tx.objectStore("assumptionRevisions");
  const portfolios = tx.objectStore("portfolios");
  const runs = tx.objectStore("runs");
  const journalEntries = tx.objectStore("journalEntries");
  const tradeTheses = tx.objectStore("tradeTheses");
  const simulatedAccounts = tx.objectStore("simulatedAccounts");
  const simulatedOrders = tx.objectStore("simulatedOrders");
  const pendingOrders = tx.objectStore("pendingOrders");
  const timelineEvents = tx.objectStore("timelineEvents");
  const accountCheckpoints = tx.objectStore("accountCheckpoints");
  const marketSegments = tx.objectStore("marketSegments");
  const marketCandles = tx.objectStore("marketCandles");
  const dailyAccountSnapshots = tx.objectStore("dailyAccountSnapshots");
  const optionContracts = tx.objectStore("optionContracts");
  const optionQuotes = tx.objectStore("optionQuotes");

  await simulations.clear();
  await assumptionRevisions.clear();
  await portfolios.clear();
  await runs.clear();
  await journalEntries.clear();
  await tradeTheses.clear();
  await simulatedAccounts.clear();
  await simulatedOrders.clear();
  await pendingOrders.clear();
  await timelineEvents.clear();
  await accountCheckpoints.clear();
  await marketSegments.clear();
  await marketCandles.clear();
  await dailyAccountSnapshots.clear();
  await optionContracts.clear();
  await optionQuotes.clear();

  await Promise.all([
    ...project.simulations.map((simulation) => simulations.put(simulation)),
    ...(project.assumptionRevisions ?? []).map((revision) => assumptionRevisions.put(revision)),
    ...project.portfolios.map((portfolio) => portfolios.put(portfolio)),
    ...(project.runs ?? []).map((run) => runs.put(run)),
    ...(project.journalEntries ?? []).map((entry) => journalEntries.put(entry)),
    ...(project.tradeTheses ?? []).map((thesis) => tradeTheses.put(thesis)),
    ...(project.simulatedAccounts ?? []).map((account) => simulatedAccounts.put(account)),
    ...(project.simulatedOrders ?? []).map((order) => simulatedOrders.put(order)),
    ...(project.pendingOrders ?? []).map((order) => pendingOrders.put(order)),
    ...(project.timelineEvents ?? []).map((event) => timelineEvents.put(event)),
    ...(project.accountCheckpoints ?? []).map((checkpoint) =>
      accountCheckpoints.put(checkpoint),
    ),
    ...(project.marketSegments ?? []).map((segment) => marketSegments.put(segment)),
    ...(project.marketCandles ?? []).map((candle) => marketCandles.put(candle)),
    ...(project.dailyAccountSnapshots ?? []).map((snapshot) =>
      dailyAccountSnapshots.put(snapshot),
    ),
    ...(project.optionContracts ?? []).map((contract) => optionContracts.put(contract)),
    ...(project.optionQuotes ?? []).map((quote) => optionQuotes.put(quote)),
    tx.done,
  ]);
}

export async function saveSimulationWithPortfolios(
  simulation: Simulation,
  simulationPortfolios: Portfolio[],
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["simulations", "portfolios"], "readwrite");
  const simulations = tx.objectStore("simulations");
  const portfolios = tx.objectStore("portfolios");
  const portfolioWrites = await syncSimulationPortfolios(
    portfolios,
    simulation,
    simulationPortfolios,
  );

  await Promise.all([
    simulations.put(simulation),
    ...portfolioWrites,
    tx.done,
  ]);
}

type PortfolioObjectStore = {
  index: (indexName: "by-simulation") => {
    getAll: (simulationId: string) => Promise<Portfolio[]>;
  };
  delete: (portfolioId: string) => unknown;
  put: (portfolio: Portfolio) => unknown;
};

async function syncSimulationPortfolios(
  portfolios: PortfolioObjectStore,
  simulation: Simulation,
  simulationPortfolios: Portfolio[],
): Promise<unknown[]> {
  const existingPortfolios = await portfolios.index("by-simulation").getAll(simulation.id);
  const nextPortfolioIds = new Set(simulation.portfolioIds);

  return [
    ...existingPortfolios
      .filter((portfolio) => !nextPortfolioIds.has(portfolio.id))
      .map((portfolio) => portfolios.delete(portfolio.id)),
    ...simulationPortfolios.map((portfolio) => portfolios.put(portfolio)),
  ];
}
