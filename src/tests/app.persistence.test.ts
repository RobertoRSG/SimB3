import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import type {
  AccountCheckpoint,
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrder,
  TimelineEvent,
} from "../account/accountTypes";
import { calculateAccountEquity, calculatePositionsValue } from "../account/accountValuation";
import { findCatalogAsset } from "../catalog/assetCatalog";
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
import { applyOptionMarketOrder } from "../options/optionOrderSimulator";
import { settleExpiredOptions } from "../options/optionLifecycle";
import { resolveOperationalMarketFocusTicker } from "../ui/operationalMarketFocus";
import { buildOperationalMarketViewModel } from "../ui/operationalMarketViewModel";
import { buildOperationalMarketChartOption } from "../ui/components/OperationalMarketChart";
import {
  buildImportedProjectState,
  buildSimulationCreationProjectState,
  buildCurrentProjectState,
  buildEffectiveScenarioForSimulation,
  buildMonteCarloParametersForSimulation,
  buildMonteCarloViewModelForPortfolio,
  buildPersistenceErrorMessage,
  coordinateProjectHydration,
  enqueueProjectReplacementUnlessV2CommitPending,
  findFirstPortfolioIdForSimulation,
  linkJournalEntryToSimulation,
  enqueuePersistenceWrite,
  loadPersistedProjectState,
  persistPortfolioChange,
  persistProjectState,
  replaceProjectStateAndRestorePersistenceBaseline,
  persistBeforeApplying,
  persistV2ProjectTransition,
  persistTradeThesisChange,
  runWithV2CommitPending,
  setSimulationPortfolioIds,
  initialAssumptionRevision,
  initialSimulation,
  upsertTradeThesis,
} from "../App";

const simulation: Simulation = {
  id: "sim-1",
  name: "Saved study",
  createdAt: "2026-05-07T12:00:00.000Z",
  updatedAt: "2026-05-07T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: null,
  portfolioIds: ["portfolio-1"],
  runIds: ["run-1"],
  journalEntryIds: ["journal-1"],
};

const portfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: simulation.id,
  name: "Saved portfolio",
  createdAt: simulation.createdAt,
  updatedAt: simulation.updatedAt,
  legs: [],
};

const run: SimulationRun = {
  id: "run-1",
  simulationId: simulation.id,
  portfolioIds: [portfolio.id],
  type: "temporal",
  createdAt: "2026-05-07T12:01:00.000Z",
  parameters: { scenarioId: "scenario-1" },
  results: { temporal: { pricePath: [], portfolioValuations: [], legValuations: [] } },
};

const journalEntry: JournalEntry = {
  id: "journal-1",
  simulationId: simulation.id,
  createdAt: "2026-05-07T12:02:00.000Z",
  kind: "note",
  content: "Saved note.",
};

const tradeThesis: TradeThesis = {
  id: "thesis-1",
  simulationId: simulation.id,
  direction: "bullish",
  intensity: "moderate",
  horizonDays: 30,
  targetPrice: 34,
  invalidationPrice: 30,
  availableCapital: 5000,
  maxAcceptableLoss: 1000,
  notes: "Validar assimetria antes da entrada.",
  createdAt: "2026-05-07T12:00:00.000Z",
  updatedAt: "2026-05-07T12:00:00.000Z",
};

const simulatedAccount: SimulatedAccount = {
  id: "account-1",
  simulationId: simulation.id,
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
  simulationId: simulation.id,
  accountId: simulatedAccount.id,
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
  simulationId: simulation.id,
  accountId: simulatedAccount.id,
  day: 1,
  kind: "order_executed",
  label: "Compra executada",
  detail: "Compra sintetica de PETR4.",
  cashImpact: -3200,
  portfolioValueAfter: 50000,
  createdAt: "2026-06-08T12:01:30.000Z",
  metadata: { orderId: simulatedOrder.id },
};

const accountCheckpoint: AccountCheckpoint = {
  id: "checkpoint-1",
  simulationId: simulation.id,
  accountId: simulatedAccount.id,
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
  simulationId: simulation.id,
  accountId: simulatedAccount.id,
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
  segmentId: marketSegment.id,
  simulationId: simulation.id,
  accountId: simulatedAccount.id,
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
  segmentId: marketSegment.id,
  simulationId: simulation.id,
  accountId: simulatedAccount.id,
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

const assumptionRevision = ensureInitialAssumptionRevisions([simulation], []).revisions[0]!;

const project: ProjectState = {
  simulations: [simulation],
  portfolios: [portfolio],
  runs: [run],
  journalEntries: [journalEntry],
  tradeTheses: [tradeThesis],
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
  assumptionRevisions: [assumptionRevision],
};

const projectWithOperationalState: ProjectState = {
  ...project,
  simulatedAccounts: [simulatedAccount],
  simulatedOrders: [simulatedOrder],
  timelineEvents: [timelineEvent],
  accountCheckpoints: [accountCheckpoint],
  marketSegments: [marketSegment],
  marketCandles: [marketCandle],
  dailyAccountSnapshots: [dailyAccountSnapshot],
};

function createReloadedOptionLifecycleProject(): ProjectState {
  const saleDay = 30;
  const exerciseDay = 60;
  const saleCreatedAt = "2026-07-20T12:30:00.000Z";
  const exerciseCreatedAt = "2026-07-20T13:00:00.000Z";
  const accountBeforeSale: SimulatedAccount = {
    ...simulatedAccount,
    id: "account-reload-1",
    cashBalance: 50000,
    currentDay: saleDay,
    positions: [],
    updatedAt: saleCreatedAt,
  };
  const contract: OptionContract = {
    ...optionContract,
    id: "contract-vale3-call-60",
    code: "VALE3-C-60-6000",
    accountId: accountBeforeSale.id,
    underlyingTicker: "VALE3",
    strike: 60,
    expirationDay: exerciseDay,
  };
  const contractQuantity = contract.multiplier;
  const saleQuote: OptionQuote = {
    ...optionQuote,
    id: "quote-vale3-call-30",
    contractId: contract.id,
    accountId: accountBeforeSale.id,
    day: saleDay,
    underlyingPrice: 60.5,
    marketPrice: 2.4,
    theoreticalPrice: 2.35,
    intrinsicValue: 0.5,
    timeValue: 1.9,
  };
  const sale = applyOptionMarketOrder({
    account: accountBeforeSale,
    pendingOrders: [],
    contract,
    quote: saleQuote,
    side: "sell",
    quantity: contractQuantity,
    createdAt: saleCreatedAt,
    idFactory: (prefix) => `sale-${prefix}`,
  });
  const vale3Asset = findCatalogAsset("VALE3");
  if (!vale3Asset) throw new Error("VALE3 must exist in the synthetic catalog.");
  const exercise = settleExpiredOptions({
    account: sale.account,
    contracts: [contract],
    underlyingPrices: { VALE3: 64 },
    underlyingAssets: [vale3Asset],
    day: exerciseDay,
    createdAt: exerciseCreatedAt,
    idFactory: (prefix) => `exercise-${prefix}`,
  });
  const accountAfterExercise = exercise.account;
  const segment: MarketSegment = {
    ...marketSegment,
    id: "segment-reload-1",
    accountId: accountAfterExercise.id,
    endDay: exerciseDay,
    tickers: ["PETR4", "VALE3"],
    revealedThroughDay: exerciseDay,
    status: "completed",
    updatedAt: exerciseCreatedAt,
  };
  const candles: MarketCandle[] = [
    {
      ...marketCandle,
      id: "segment-reload-1:VALE3:30",
      segmentId: segment.id,
      accountId: accountAfterExercise.id,
      ticker: "VALE3",
      day: saleDay,
      open: 59,
      high: 61,
      low: 58.5,
      close: 60.5,
    },
    {
      ...marketCandle,
      id: "segment-reload-1:VALE3:60",
      segmentId: segment.id,
      accountId: accountAfterExercise.id,
      ticker: "VALE3",
      day: exerciseDay,
      open: 63,
      high: 65,
      low: 62.5,
      close: 64,
    },
    {
      ...marketCandle,
      id: "segment-reload-1:PETR4:60",
      segmentId: segment.id,
      accountId: accountAfterExercise.id,
      ticker: "PETR4",
      day: exerciseDay,
      open: 31,
      high: 32,
      low: 30.5,
      close: 31.5,
    },
  ];
  const snapshotFor = (
    id: string,
    account: SimulatedAccount,
    day: number,
    closingPrices: Record<string, number>,
    createdAt: string,
  ): DailyAccountSnapshot => {
    const equity = calculateAccountEquity(account);
    return {
      id,
      segmentId: segment.id,
      simulationId: account.simulationId,
      accountId: account.id,
      day,
      cashBalance: account.cashBalance,
      positionsValue: calculatePositionsValue(account),
      equity,
      absoluteResult: equity - account.initialCapital,
      returnPercent: (equity - account.initialCapital) / account.initialCapital,
      positionCount: account.positions.length,
      closingPrices,
      positions: structuredClone(account.positions),
      pendingOrders: [],
      createdAt,
    };
  };

  return {
    ...project,
    simulations: [{ ...simulation, durationDays: exerciseDay }],
    simulatedAccounts: [accountAfterExercise],
    simulatedOrders: [sale.order],
    timelineEvents: [sale.event, exercise.events[0]!],
    marketSegments: [segment],
    marketCandles: candles,
    dailyAccountSnapshots: [
      snapshotFor("snapshot-reload-30", sale.account, saleDay, { VALE3: 60.5, PETR4: 31 }, saleCreatedAt),
      snapshotFor("snapshot-reload-60", accountAfterExercise, exerciseDay, { VALE3: 64, PETR4: 31.5 }, exerciseCreatedAt),
    ],
    optionContracts: [contract],
    optionQuotes: [saleQuote],
  };
}

function loadProjectThroughPersistenceMocks(
  projectToLoad: ProjectState,
  replaceStoredProjectState = vi.fn().mockResolvedValue(undefined),
) {
  return loadPersistedProjectState({
    listSimulations: vi.fn().mockResolvedValue(projectToLoad.simulations),
    listPortfoliosBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.portfolios.filter((item) => item.simulationId === simulationId),
    ),
    listRunsBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.runs.filter((item) => item.simulationId === simulationId),
    ),
    listJournalEntriesBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.journalEntries.filter((item) => item.simulationId === simulationId),
    ),
    listTradeThesesBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.tradeTheses.filter((item) => item.simulationId === simulationId),
    ),
    listSimulatedAccountsBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.simulatedAccounts.filter((item) => item.simulationId === simulationId),
    ),
    listSimulatedOrdersBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.simulatedOrders.filter((item) => item.simulationId === simulationId),
    ),
    listPendingOrdersBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.pendingOrders.filter((item) => item.simulationId === simulationId),
    ),
    listTimelineEventsBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.timelineEvents.filter((item) => item.simulationId === simulationId),
    ),
    listAccountCheckpointsBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.accountCheckpoints.filter((item) => item.simulationId === simulationId),
    ),
    listMarketSegmentsBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.marketSegments.filter((item) => item.simulationId === simulationId),
    ),
    listMarketCandlesBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.marketCandles.filter((item) => item.simulationId === simulationId),
    ),
    listDailyAccountSnapshotsBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.dailyAccountSnapshots.filter((item) => item.simulationId === simulationId),
    ),
    listOptionContractsBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.optionContracts.filter((item) => item.simulationId === simulationId),
    ),
    listOptionQuotesBySimulation: vi.fn().mockImplementation(async (simulationId: string) =>
      projectToLoad.optionQuotes.filter((item) => item.simulationId === simulationId),
    ),
    listAssumptionRevisionsBySimulation: vi.fn().mockImplementation(
      async (simulationId: string) =>
        projectToLoad.assumptionRevisions.filter((item) => item.simulationId === simulationId),
    ),
    replaceStoredProjectState,
  });
}

describe("App persistence orchestration", () => {
  it("starts the in-memory project with one initial assumption revision", () => {
    expect(initialAssumptionRevision).toMatchObject({
      simulationId: initialSimulation.id,
      effectiveFromDay: 0,
      previousRevisionId: null,
    });
    expect(initialAssumptionRevision.id).toBe(
      `assumptions:${initialSimulation.id}:0`,
    );
    expect(initialAssumptionRevision.assets).toHaveLength(8);
  });

  it("adds an initial assumption revision with a newly created simulation", () => {
    const nextSimulation = { ...simulation, id: "sim-2", portfolioIds: ["portfolio-2"] };
    const nextPortfolio = { ...portfolio, id: "portfolio-2", simulationId: nextSimulation.id };
    const nextTradeThesis = {
      ...tradeThesis,
      id: "thesis-2",
      simulationId: nextSimulation.id,
    };

    const next = buildSimulationCreationProjectState(project, {
      simulation: nextSimulation,
      portfolio: nextPortfolio,
      tradeThesis: nextTradeThesis,
    });

    expect(next.simulations).toEqual([simulation, nextSimulation]);
    expect(next.assumptionRevisions.map((revision) => revision.id)).toEqual([
      assumptionRevision.id,
      "assumptions:sim-2:0",
    ]);
  });

  it("restores a VALE3 call sale and exercise into focused chart markers after reload", async () => {
    const projectBeforeReload = createReloadedOptionLifecycleProject();
    const replaceStoredProjectState = vi.fn().mockResolvedValue(undefined);

    await persistProjectState(projectBeforeReload, { replaceStoredProjectState });

    expect(replaceStoredProjectState).toHaveBeenCalledTimes(1);
    const persistedPayload = replaceStoredProjectState.mock.calls[0]![0];
    expect(persistedPayload).toEqual(projectBeforeReload);

    const loaded = await loadProjectThroughPersistenceMocks(persistedPayload);

    expect(loaded).not.toBeNull();
    const projectAfterReload = loaded!;
    const accountAfterReload = projectAfterReload.simulatedAccounts[0]!;
    expect(accountAfterReload).toMatchObject({
      currentDay: 60,
      cashBalance: 50062.4,
      positions: [
        expect.objectContaining({
          ticker: "VALE3",
          assetClass: "stock",
          quantity: -1,
          averagePrice: 60,
          lastPrice: 64,
        }),
      ],
    });
    expect(projectAfterReload.timelineEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "order_executed", cashImpact: 2.4 }),
        expect.objectContaining({
          kind: "option_exercised",
          cashImpact: 60,
          portfolioValueAfter: 49998.4,
          metadata: expect.objectContaining({ signedQuantity: -1, underlyingDelta: -1 }),
        }),
      ]),
    );
    const focusedTicker = resolveOperationalMarketFocusTicker({
      account: accountAfterReload,
      events: projectAfterReload.timelineEvents,
      availableTickers: ["PETR4", "VALE3"],
      fallbackTicker: "PETR4",
    });

    expect(focusedTicker).toBe("VALE3");

    const reloadedViewModel = buildOperationalMarketViewModel({
      account: accountAfterReload,
      segments: projectAfterReload.marketSegments,
      candles: projectAfterReload.marketCandles,
      snapshots: projectAfterReload.dailyAccountSnapshots,
      events: projectAfterReload.timelineEvents,
      optionContracts: projectAfterReload.optionContracts,
      catalogTickers: ["PETR4", "VALE3"],
      selectedTicker: focusedTicker,
      selectedDay: accountAfterReload.currentDay,
    });

    expect(reloadedViewModel.markers.map((marker) => marker.label)).toEqual([
      "Venda de call",
      "Exercicio",
    ]);

    const chartOption = buildOperationalMarketChartOption(reloadedViewModel);
    const chartSeries = Array.isArray(chartOption.series) ? chartOption.series[0] : chartOption.series;
    const markerPoints = (chartSeries as {
      markPoint?: { data?: Array<{ name?: string; xAxis?: string }> };
    } | undefined)?.markPoint?.data;

    expect(markerPoints).toEqual([
      expect.objectContaining({ name: "Venda de call", xAxis: "30" }),
      expect.objectContaining({ name: "Exercicio", xAxis: "60" }),
    ]);

    const petr4ViewModel = buildOperationalMarketViewModel({
      account: accountAfterReload,
      segments: projectAfterReload.marketSegments,
      candles: projectAfterReload.marketCandles,
      snapshots: projectAfterReload.dailyAccountSnapshots,
      events: projectAfterReload.timelineEvents,
      optionContracts: projectAfterReload.optionContracts,
      catalogTickers: ["PETR4", "VALE3"],
      selectedTicker: "PETR4",
      selectedDay: accountAfterReload.currentDay,
    });

    expect(petr4ViewModel.markers).toEqual([]);
  });

  it("keeps seeded state when IndexedDB has no simulations", async () => {
    const listSimulations = vi.fn().mockResolvedValue([]);
    const listPortfoliosBySimulation = vi.fn();
    const listRunsBySimulation = vi.fn();
    const listJournalEntriesBySimulation = vi.fn();
    const listTradeThesesBySimulation = vi.fn();
    const listSimulatedAccountsBySimulation = vi.fn();
    const listSimulatedOrdersBySimulation = vi.fn();
    const listPendingOrdersBySimulation = vi.fn();
    const listTimelineEventsBySimulation = vi.fn();
    const listAccountCheckpointsBySimulation = vi.fn();
    const listMarketSegmentsBySimulation = vi.fn();
    const listMarketCandlesBySimulation = vi.fn();
    const listDailyAccountSnapshotsBySimulation = vi.fn();
    const listOptionContractsBySimulation = vi.fn();
    const listOptionQuotesBySimulation = vi.fn();
    const listAssumptionRevisionsBySimulation = vi.fn();
    const replaceStoredProjectState = vi.fn();

    await expect(
      loadPersistedProjectState({
        listSimulations,
        listPortfoliosBySimulation,
        listRunsBySimulation,
        listJournalEntriesBySimulation,
        listTradeThesesBySimulation,
        listSimulatedAccountsBySimulation,
        listSimulatedOrdersBySimulation,
        listPendingOrdersBySimulation,
        listTimelineEventsBySimulation,
        listAccountCheckpointsBySimulation,
        listMarketSegmentsBySimulation,
        listMarketCandlesBySimulation,
        listDailyAccountSnapshotsBySimulation,
        listOptionContractsBySimulation,
        listOptionQuotesBySimulation,
        listAssumptionRevisionsBySimulation,
        replaceStoredProjectState,
      }),
    ).resolves.toBeNull();
    expect(listPortfoliosBySimulation).not.toHaveBeenCalled();
    expect(listRunsBySimulation).not.toHaveBeenCalled();
    expect(listJournalEntriesBySimulation).not.toHaveBeenCalled();
    expect(listTradeThesesBySimulation).not.toHaveBeenCalled();
    expect(listSimulatedAccountsBySimulation).not.toHaveBeenCalled();
    expect(listSimulatedOrdersBySimulation).not.toHaveBeenCalled();
    expect(listPendingOrdersBySimulation).not.toHaveBeenCalled();
    expect(listTimelineEventsBySimulation).not.toHaveBeenCalled();
    expect(listAccountCheckpointsBySimulation).not.toHaveBeenCalled();
    expect(listMarketSegmentsBySimulation).not.toHaveBeenCalled();
    expect(listMarketCandlesBySimulation).not.toHaveBeenCalled();
    expect(listDailyAccountSnapshotsBySimulation).not.toHaveBeenCalled();
    expect(listOptionContractsBySimulation).not.toHaveBeenCalled();
    expect(listOptionQuotesBySimulation).not.toHaveBeenCalled();
    expect(listAssumptionRevisionsBySimulation).not.toHaveBeenCalled();
    expect(replaceStoredProjectState).not.toHaveBeenCalled();
  });

  it("loads portfolios, runs, journal entries, and trade theses for each persisted simulation", async () => {
    const otherSimulation = { ...simulation, id: "sim-2", portfolioIds: ["portfolio-2"] };
    const otherPortfolio = { ...portfolio, id: "portfolio-2", simulationId: "sim-2" };
    const otherRun = { ...run, id: "run-2", simulationId: "sim-2" };
    const otherJournalEntry = { ...journalEntry, id: "journal-2", simulationId: "sim-2" };
    const otherTradeThesis = { ...tradeThesis, id: "thesis-2", simulationId: "sim-2" };
    const otherSimulatedAccount = { ...simulatedAccount, id: "account-2", simulationId: "sim-2" };
    const otherSimulatedOrder = {
      ...simulatedOrder,
      id: "order-2",
      simulationId: "sim-2",
      accountId: "account-2",
    };
    const otherTimelineEvent = {
      ...timelineEvent,
      id: "event-2",
      simulationId: "sim-2",
      accountId: "account-2",
    };
    const otherAccountCheckpoint = {
      ...accountCheckpoint,
      id: "checkpoint-2",
      simulationId: "sim-2",
      accountId: "account-2",
    };
    const otherMarketSegment = {
      ...marketSegment,
      id: "segment-2",
      simulationId: "sim-2",
      accountId: "account-2",
    };
    const otherMarketCandle = {
      ...marketCandle,
      id: "segment-2:PETR4:1",
      segmentId: "segment-2",
      simulationId: "sim-2",
      accountId: "account-2",
    };
    const otherDailyAccountSnapshot = {
      ...dailyAccountSnapshot,
      id: "snapshot-2",
      segmentId: "segment-2",
      simulationId: "sim-2",
      accountId: "account-2",
    };
    const otherOptionContract = {
      ...optionContract,
      id: "contract-2",
      code: "PETR4-P-30-3200",
      simulationId: "sim-2",
      accountId: "account-2",
      type: "put" as const,
    };
    const otherOptionQuote = {
      ...optionQuote,
      id: "contract-2:1",
      contractId: "contract-2",
      simulationId: "sim-2",
      accountId: "account-2",
    };
    const otherAssumptionRevision = ensureInitialAssumptionRevisions(
      [otherSimulation],
      [],
    ).revisions[0]!;
    const listSimulations = vi.fn().mockResolvedValue([simulation, otherSimulation]);
    const listPortfoliosBySimulation = vi
      .fn()
      .mockResolvedValueOnce([portfolio])
      .mockResolvedValueOnce([otherPortfolio]);
    const listRunsBySimulation = vi
      .fn()
      .mockResolvedValueOnce([run])
      .mockResolvedValueOnce([otherRun]);
    const listJournalEntriesBySimulation = vi
      .fn()
      .mockResolvedValueOnce([journalEntry])
      .mockResolvedValueOnce([otherJournalEntry]);
    const listTradeThesesBySimulation = vi
      .fn()
      .mockResolvedValueOnce([tradeThesis])
      .mockResolvedValueOnce([otherTradeThesis]);
    const listSimulatedAccountsBySimulation = vi
      .fn()
      .mockResolvedValueOnce([simulatedAccount])
      .mockResolvedValueOnce([otherSimulatedAccount]);
    const listSimulatedOrdersBySimulation = vi
      .fn()
      .mockResolvedValueOnce([simulatedOrder])
      .mockResolvedValueOnce([otherSimulatedOrder]);
    const listPendingOrdersBySimulation = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const listTimelineEventsBySimulation = vi
      .fn()
      .mockResolvedValueOnce([timelineEvent])
      .mockResolvedValueOnce([otherTimelineEvent]);
    const listAccountCheckpointsBySimulation = vi
      .fn()
      .mockResolvedValueOnce([accountCheckpoint])
      .mockResolvedValueOnce([otherAccountCheckpoint]);
    const listMarketSegmentsBySimulation = vi
      .fn()
      .mockResolvedValueOnce([marketSegment])
      .mockResolvedValueOnce([otherMarketSegment]);
    const listMarketCandlesBySimulation = vi
      .fn()
      .mockResolvedValueOnce([marketCandle])
      .mockResolvedValueOnce([otherMarketCandle]);
    const listDailyAccountSnapshotsBySimulation = vi
      .fn()
      .mockResolvedValueOnce([dailyAccountSnapshot])
      .mockResolvedValueOnce([otherDailyAccountSnapshot]);
    const listOptionContractsBySimulation = vi
      .fn()
      .mockResolvedValueOnce([optionContract])
      .mockResolvedValueOnce([otherOptionContract]);
    const listOptionQuotesBySimulation = vi
      .fn()
      .mockResolvedValueOnce([optionQuote])
      .mockResolvedValueOnce([otherOptionQuote]);
    const listAssumptionRevisionsBySimulation = vi
      .fn()
      .mockResolvedValueOnce([assumptionRevision])
      .mockResolvedValueOnce([otherAssumptionRevision]);
    const replaceStoredProjectState = vi.fn().mockResolvedValue(undefined);

    await expect(
      loadPersistedProjectState({
        listSimulations,
        listPortfoliosBySimulation,
        listRunsBySimulation,
        listJournalEntriesBySimulation,
        listTradeThesesBySimulation,
        listSimulatedAccountsBySimulation,
        listSimulatedOrdersBySimulation,
        listPendingOrdersBySimulation,
        listTimelineEventsBySimulation,
        listAccountCheckpointsBySimulation,
        listMarketSegmentsBySimulation,
        listMarketCandlesBySimulation,
        listDailyAccountSnapshotsBySimulation,
        listOptionContractsBySimulation,
        listOptionQuotesBySimulation,
        listAssumptionRevisionsBySimulation,
        replaceStoredProjectState,
      }),
    ).resolves.toEqual({
      simulations: [simulation, otherSimulation],
      portfolios: [portfolio, otherPortfolio],
      runs: [run, otherRun],
      journalEntries: [journalEntry, otherJournalEntry],
      tradeTheses: [tradeThesis, otherTradeThesis],
      simulatedAccounts: [simulatedAccount, otherSimulatedAccount],
      simulatedOrders: [simulatedOrder, otherSimulatedOrder],
      pendingOrders: [],
      timelineEvents: [timelineEvent, otherTimelineEvent],
      accountCheckpoints: [accountCheckpoint, otherAccountCheckpoint],
      marketSegments: [marketSegment, otherMarketSegment],
      marketCandles: [marketCandle, otherMarketCandle],
      dailyAccountSnapshots: [dailyAccountSnapshot, otherDailyAccountSnapshot],
      optionContracts: [optionContract, otherOptionContract],
      optionQuotes: [optionQuote, otherOptionQuote],
      assumptionRevisions: [assumptionRevision, otherAssumptionRevision],
    });
    expect(listPortfoliosBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listPortfoliosBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listRunsBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listRunsBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listJournalEntriesBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listJournalEntriesBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listTradeThesesBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listTradeThesesBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listSimulatedAccountsBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listSimulatedAccountsBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listSimulatedOrdersBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listSimulatedOrdersBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listPendingOrdersBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listPendingOrdersBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listTimelineEventsBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listTimelineEventsBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listAccountCheckpointsBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listAccountCheckpointsBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listMarketSegmentsBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listMarketSegmentsBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listMarketCandlesBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listMarketCandlesBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listDailyAccountSnapshotsBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listDailyAccountSnapshotsBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listOptionContractsBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listOptionContractsBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listOptionQuotesBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listOptionQuotesBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(listAssumptionRevisionsBySimulation).toHaveBeenNthCalledWith(1, "sim-1");
    expect(listAssumptionRevisionsBySimulation).toHaveBeenNthCalledWith(2, "sim-2");
    expect(replaceStoredProjectState).not.toHaveBeenCalled();
  });

  it("loads empty runs and journal entries when none are persisted", async () => {
    const listSimulations = vi.fn().mockResolvedValue([simulation]);
    const listPortfoliosBySimulation = vi.fn().mockResolvedValue([portfolio]);
    const listRunsBySimulation = vi.fn().mockResolvedValue([]);
    const listJournalEntriesBySimulation = vi.fn().mockResolvedValue([]);
    const listTradeThesesBySimulation = vi.fn().mockResolvedValue([]);
    const listSimulatedAccountsBySimulation = vi.fn().mockResolvedValue([]);
    const listSimulatedOrdersBySimulation = vi.fn().mockResolvedValue([]);
    const listPendingOrdersBySimulation = vi.fn().mockResolvedValue([]);
    const listTimelineEventsBySimulation = vi.fn().mockResolvedValue([]);
    const listAccountCheckpointsBySimulation = vi.fn().mockResolvedValue([]);
    const listMarketSegmentsBySimulation = vi.fn().mockResolvedValue([]);
    const listMarketCandlesBySimulation = vi.fn().mockResolvedValue([]);
    const listDailyAccountSnapshotsBySimulation = vi.fn().mockResolvedValue([]);
    const listOptionContractsBySimulation = vi.fn().mockResolvedValue([]);
    const listOptionQuotesBySimulation = vi.fn().mockResolvedValue([]);
    const listAssumptionRevisionsBySimulation = vi.fn().mockResolvedValue([]);
    const replaceStoredProjectState = vi.fn().mockResolvedValue(undefined);

    await expect(
      loadPersistedProjectState({
        listSimulations,
        listPortfoliosBySimulation,
        listRunsBySimulation,
        listJournalEntriesBySimulation,
        listTradeThesesBySimulation,
        listSimulatedAccountsBySimulation,
        listSimulatedOrdersBySimulation,
        listPendingOrdersBySimulation,
        listTimelineEventsBySimulation,
        listAccountCheckpointsBySimulation,
        listMarketSegmentsBySimulation,
        listMarketCandlesBySimulation,
        listDailyAccountSnapshotsBySimulation,
        listOptionContractsBySimulation,
        listOptionQuotesBySimulation,
        listAssumptionRevisionsBySimulation,
        replaceStoredProjectState,
      }),
    ).resolves.toEqual({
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
      assumptionRevisions: [assumptionRevision],
    });
    expect(replaceStoredProjectState).toHaveBeenCalledOnce();
    expect(replaceStoredProjectState).toHaveBeenCalledWith(
      expect.objectContaining({ assumptionRevisions: [assumptionRevision] }),
    );
  });

  it("rejects hydration when persisting repaired legacy revisions fails", async () => {
    const replacementError = new Error("legacy repair failed");
    const replaceStoredProjectState = vi.fn().mockRejectedValue(replacementError);

    await expect(
      loadProjectThroughPersistenceMocks(
        { ...project, assumptionRevisions: [] },
        replaceStoredProjectState,
      ),
    ).rejects.toThrow("legacy repair failed");

    expect(replaceStoredProjectState).toHaveBeenCalledWith(
      expect.objectContaining({ assumptionRevisions: [assumptionRevision] }),
    );
  });

  it("marks the baseline uncertain before reporting a hydration repair failure", async () => {
    const baseline = { current: false };
    const apply = vi.fn();
    let baselineWasUncertainDuringError = false;
    let errorMessage = "";

    await coordinateProjectHydration(
      () =>
        loadProjectThroughPersistenceMocks(
          { ...project, assumptionRevisions: [] },
          vi.fn().mockRejectedValue(new Error("legacy repair failed")),
        ),
      baseline,
      {
        apply,
        onError: (error) => {
          baselineWasUncertainDuringError = baseline.current;
          errorMessage = buildPersistenceErrorMessage("carregar", error);
        },
      },
    );

    expect(apply).not.toHaveBeenCalled();
    expect(baseline.current).toBe(true);
    expect(baselineWasUncertainDuringError).toBe(true);
    expect(errorMessage).toBe(
      "Nao foi possivel carregar os dados salvos no navegador: legacy repair failed",
    );
  });

  it("persists simulations, portfolios, runs, journal entries, trade theses, and V2 operational state", async () => {
    const replaceStoredProjectState = vi.fn().mockResolvedValue(undefined);

    await persistProjectState(projectWithOperationalState, { replaceStoredProjectState });

    expect(replaceStoredProjectState).toHaveBeenCalledWith({
      simulations: [simulation],
      portfolios: [portfolio],
      runs: [run],
      journalEntries: [journalEntry],
      tradeTheses: [tradeThesis],
      simulatedAccounts: [simulatedAccount],
      simulatedOrders: [simulatedOrder],
      pendingOrders: [],
      timelineEvents: [timelineEvent],
      accountCheckpoints: [accountCheckpoint],
      marketSegments: [marketSegment],
      marketCandles: [marketCandle],
      dailyAccountSnapshots: [dailyAccountSnapshot],
      optionContracts: [],
      optionQuotes: [],
      assumptionRevisions: [assumptionRevision],
    });
    expect(replaceStoredProjectState).toHaveBeenCalledTimes(1);
  });

  it("preserves imported runs and journal entries while repricing portfolios", () => {
    const nextPortfolio = { ...portfolio, name: "Repriced portfolio" };
    const repricePortfolio = vi.fn().mockReturnValue(nextPortfolio);

    expect(buildImportedProjectState(project, repricePortfolio)).toEqual({
      ...project,
      portfolios: [nextPortfolio],
    });
    expect(buildImportedProjectState(project, repricePortfolio).assumptionRevisions).toEqual([
      assumptionRevision,
    ]);
    expect(repricePortfolio).toHaveBeenCalledWith(portfolio, simulation);
  });

  it("builds current project state without dropping trade theses", () => {
    expect(
      buildCurrentProjectState(
        [simulation],
        [portfolio],
        [run],
        [journalEntry],
        [tradeThesis],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [assumptionRevision],
      ),
    ).toEqual(project);
  });

  it("builds current project state while preserving provided V2 operational arrays", () => {
    expect(
      buildCurrentProjectState(
        [simulation],
        [portfolio],
        [run],
        [journalEntry],
        [tradeThesis],
        [simulatedAccount],
        [simulatedOrder],
        [],
        [timelineEvent],
        [accountCheckpoint],
        [marketSegment],
        [marketCandle],
        [dailyAccountSnapshot],
        [],
        [],
        [assumptionRevision],
      ),
    ).toEqual(projectWithOperationalState);
  });

  it("upserts a trade thesis without dropping other simulations' theses", () => {
    const otherTradeThesis = { ...tradeThesis, id: "thesis-2", simulationId: "sim-2" };
    const updatedTradeThesis = {
      ...tradeThesis,
      notes: "Tese revisada.",
      updatedAt: "2026-05-15T14:30:00.000Z",
    };

    expect(upsertTradeThesis([tradeThesis, otherTradeThesis], updatedTradeThesis)).toEqual([
      updatedTradeThesis,
      otherTradeThesis,
    ]);
    expect(upsertTradeThesis([otherTradeThesis], updatedTradeThesis)).toEqual([
      otherTradeThesis,
      updatedTradeThesis,
    ]);
  });

  it("persists a trade thesis change as its own IndexedDB write", async () => {
    const saveTradeThesis = vi.fn().mockResolvedValue(undefined);

    await persistTradeThesisChange(tradeThesis, { saveTradeThesis });

    expect(saveTradeThesis).toHaveBeenCalledWith(tradeThesis);
    expect(saveTradeThesis).toHaveBeenCalledTimes(1);
  });

  it("persists a portfolio change with its simulation in one operation", async () => {
    const saveSimulationWithPortfolios = vi.fn().mockResolvedValue(undefined);

    await persistPortfolioChange(simulation, portfolio, { saveSimulationWithPortfolios });

    expect(saveSimulationWithPortfolios).toHaveBeenCalledWith(simulation, [portfolio]);
    expect(saveSimulationWithPortfolios).toHaveBeenCalledTimes(1);
  });

  it("builds Monte Carlo reading while ignoring incomplete option legs", () => {
    const incompleteOptionPortfolio: Portfolio = {
      ...portfolio,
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
        {
          id: "call-incomplete",
          assetClass: "call",
          side: "sell",
          quantity: 100,
          entryPrice: 0.4,
          theoreticalPrice: null,
          manualPriceOverride: null,
          strike: null,
          expirationDays: 30,
          volatility: 0.28,
        },
      ],
    };

    expect(() =>
      buildMonteCarloViewModelForPortfolio(simulation, incompleteOptionPortfolio),
    ).not.toThrow();
    expect(buildMonteCarloViewModelForPortfolio(simulation, incompleteOptionPortfolio).state).toBe(
      "ready",
    );
  });

  it("uses the effective study period for scenario and Monte Carlo defaults", () => {
    const extendedSimulation = {
      ...simulation,
      durationDays: 90,
      scenarioId: "scenario-gradual_up",
    };

    expect(buildEffectiveScenarioForSimulation(extendedSimulation).durationDays).toBe(90);
    expect(buildMonteCarloParametersForSimulation(extendedSimulation).durationDays).toBe(90);
  });

  it("links a simulation only to portfolios that belong to it", () => {
    const sibling = { ...portfolio, id: "portfolio-2", name: "Sibling" };
    const otherSimulationPortfolio = {
      ...portfolio,
      id: "portfolio-other",
      simulationId: "sim-other",
      name: "Other simulation",
    };

    expect(
      setSimulationPortfolioIds(simulation, [portfolio, sibling, otherSimulationPortfolio]),
    ).toEqual({
      ...simulation,
      portfolioIds: ["portfolio-1", "portfolio-2"],
    });
  });

  it("links a journal entry to its simulation without duplicating IDs", () => {
    expect(linkJournalEntryToSimulation(simulation, "journal-2", journalEntry.createdAt)).toEqual({
      ...simulation,
      updatedAt: journalEntry.createdAt,
      journalEntryIds: ["journal-1", "journal-2"],
    });
    expect(linkJournalEntryToSimulation(simulation, "journal-1", journalEntry.createdAt)).toEqual({
      ...simulation,
      updatedAt: journalEntry.createdAt,
      journalEntryIds: ["journal-1"],
    });
  });

  it("finds fallback portfolio IDs inside the selected simulation only", () => {
    const otherSimulationPortfolio = {
      ...portfolio,
      id: "portfolio-other",
      simulationId: "sim-other",
      name: "Other simulation",
    };

    expect(
      findFirstPortfolioIdForSimulation([otherSimulationPortfolio, portfolio], "sim-1"),
    ).toBe("portfolio-1");
    expect(findFirstPortfolioIdForSimulation([otherSimulationPortfolio], "sim-1")).toBeNull();
  });

  it("queues persistence writes so older saves cannot finish after newer saves", async () => {
    const queue = { current: Promise.resolve() };
    const isPersistedBaselineUncertain = { current: false };
    const calls: string[] = [];
    const onError = vi.fn();
    let releaseFirstSave: (() => void) | undefined;

    enqueuePersistenceWrite(
      queue,
      isPersistedBaselineUncertain,
      () =>
        new Promise<void>((resolve) => {
          releaseFirstSave = () => {
            calls.push("first");
            resolve();
          };
        }),
      onError,
    );
    enqueuePersistenceWrite(
      queue,
      isPersistedBaselineUncertain,
      async () => {
        calls.push("second");
      },
      onError,
    );

    await Promise.resolve();
    expect(calls).toEqual([]);

    releaseFirstSave?.();
    await queue.current;

    expect(calls).toEqual(["first", "second"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("returns the queued write promise so callers can wait for their own persisted state", async () => {
    const queue = { current: Promise.resolve() };
    const isPersistedBaselineUncertain = { current: false };
    const calls: string[] = [];
    const onError = vi.fn();
    let releaseFirstSave: (() => void) | undefined;

    enqueuePersistenceWrite(
      queue,
      isPersistedBaselineUncertain,
      () =>
        new Promise<void>((resolve) => {
          releaseFirstSave = () => {
            calls.push("first");
            resolve();
          };
        }),
      onError,
    );
    const awaitedWrite = enqueuePersistenceWrite(
      queue,
      isPersistedBaselineUncertain,
      async () => {
        calls.push("second");
      },
      onError,
    );

    expect(awaitedWrite).toBeInstanceOf(Promise);
    await Promise.resolve();
    expect(calls).toEqual([]);

    releaseFirstSave?.();
    await awaitedWrite;

    expect(calls).toEqual(["first", "second"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("marks any V2 commit as pending until its persistence finishes", async () => {
    const pendingStates: boolean[] = [];
    let releaseCommit: (() => void) | undefined;

    const commit = runWithV2CommitPending(
      (isPending) => pendingStates.push(isPending),
      () =>
        new Promise<string>((resolve) => {
          releaseCommit = () => resolve("persisted");
        }),
    );

    await Promise.resolve();
    expect(pendingStates).toEqual([true]);

    releaseCommit?.();

    await expect(commit).resolves.toBe("persisted");
    expect(pendingStates).toEqual([true, false]);
  });

  it("does not enqueue a full project replacement while a V2 commit is pending", () => {
    const enqueue = vi.fn();

    const queued = enqueueProjectReplacementUnlessV2CommitPending(
      projectWithOperationalState,
      () => true,
      enqueue,
    );

    expect(queued).toBe(false);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("enqueues a full project replacement normally outside a V2 commit", () => {
    const enqueue = vi.fn();

    const queued = enqueueProjectReplacementUnlessV2CommitPending(
      projectWithOperationalState,
      () => false,
      enqueue,
    );

    expect(queued).toBe(true);
    expect(enqueue).toHaveBeenCalledOnce();
    expect(enqueue).toHaveBeenCalledWith(projectWithOperationalState);
  });

  it("guards every full replacement before applying its project state", () => {
    const appSource = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
    expect(appSource.match(/persistProjectState\(/g)).toHaveLength(2);
    const slices = [
      ["const createSimulation =", "const deleteSimulation =", "if (!queueProjectReplacement("],
      ["const deleteSimulation =", "const saveCurrentTemporalRun =", "if (!queueProjectReplacement("],
      ["const handleImport =", "const technicalDetailSections =", "if (!queueProjectReplacement("],
    ] as const;

    for (const [startMarker, endMarker, guardMarker] of slices) {
      const start = appSource.indexOf(startMarker);
      const end = appSource.indexOf(endMarker, start);
      expect(start).toBeGreaterThanOrEqual(0);
      expect(end).toBeGreaterThan(start);
      const handler = appSource.slice(start, end);
      const guard = handler.indexOf(guardMarker);
      const firstStateApplication = handler.search(/set(?:SimulatedAccounts|Simulations)\(/);

      expect(guard).toBeGreaterThanOrEqual(0);
      expect(firstStateApplication).toBeGreaterThan(guard);
      expect(handler).toContain("return;");
    }

    const accountStart = appSource.indexOf("const createV2Account =");
    const accountEnd = appSource.indexOf("const submitV2Order =", accountStart);
    const accountHandler = appSource.slice(accountStart, accountEnd);
    expect(accountHandler).toContain("await persistThenApplyV2MarketState(");
    expect(accountHandler).not.toMatch(/set(?:SimulatedAccounts|Simulations)\(/);

    const persistenceStart = appSource.indexOf("const persistV2State =");
    const persistenceEnd = appSource.indexOf(
      "const persistThenApplyV2MarketState =",
      persistenceStart,
    );
    const persistV2StateSource = appSource.slice(persistenceStart, persistenceEnd);
    expect(persistV2StateSource).toContain("return queueProjectReplacement(nextProjectState)");
  });

  it("rejects oversized project files before reading them into memory", () => {
    const appSource = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
    const importStart = appSource.indexOf("const handleImport = async (file: File) => {");
    const importEnd = appSource.indexOf("const technicalDetailSections =", importStart);
    const importHandler = appSource.slice(importStart, importEnd);

    expect(importStart).toBeGreaterThanOrEqual(0);
    expect(importEnd).toBeGreaterThan(importStart);
    expect(importHandler.indexOf("assertProjectImportSize(file.size);")).toBeGreaterThanOrEqual(0);
    expect(importHandler.indexOf("assertProjectImportSize(file.size);")).toBeLessThan(
      importHandler.indexOf("await file.text()"),
    );
  });

  it("applies operational option state only after persistence succeeds", async () => {
    const calls: string[] = [];
    await persistBeforeApplying({ optionContracts: ["contract"] }, async () => {
      calls.push("persist");
    }, () => calls.push("apply"));
    expect(calls).toEqual(["persist", "apply"]);

    await expect(persistBeforeApplying({ optionContracts: ["contract"] }, async () => {
      throw new Error("storage failed");
    }, () => calls.push("must-not-apply"))).rejects.toThrow("storage failed");
    expect(calls).toEqual(["persist", "apply"]);
  });

  it("recovers with the full next project after an earlier queued replacement fails", async () => {
    const nextProject = {
      ...projectWithOperationalState,
      simulatedAccounts: [{ ...simulatedAccount, currentDay: 2 }],
    };
    const queue = { current: Promise.resolve() };
    const isPersistedBaselineUncertain = { current: false };
    const onError = vi.fn();
    let rejectPreviousReplacement: ((error: Error) => void) | undefined;
    let releaseRecovery: (() => void) | undefined;
    const previousReplacement = enqueuePersistenceWrite(
      queue,
      isPersistedBaselineUncertain,
      () => new Promise<void>((_resolve, reject) => {
        rejectPreviousReplacement = reject;
      }),
      onError,
    );
    const previousReplacementResult = previousReplacement.catch((error: unknown) => error);
    const updateStoredProjectState = vi.fn().mockResolvedValue(undefined);
    const replaceStoredProjectState = vi.fn(
      () => new Promise<void>((resolve) => {
        releaseRecovery = resolve;
      }),
    );
    const apply = vi.fn();

    const transition = persistV2ProjectTransition(
      projectWithOperationalState,
      nextProject,
      isPersistedBaselineUncertain,
      {
        enqueue: (write) => enqueuePersistenceWrite(
          queue,
          isPersistedBaselineUncertain,
          write,
          onError,
        ),
        updateStoredProjectState,
        replaceStoredProjectState,
      },
      apply,
    );

    await Promise.resolve();
    expect(replaceStoredProjectState).not.toHaveBeenCalled();
    expect(updateStoredProjectState).not.toHaveBeenCalled();
    expect(apply).not.toHaveBeenCalled();

    rejectPreviousReplacement?.(new Error("previous replacement failed"));
    await previousReplacementResult;
    await vi.waitFor(() => {
      expect(replaceStoredProjectState).toHaveBeenCalledWith(nextProject);
    });

    expect(onError).toHaveBeenCalledWith(expect.objectContaining({
      message: "previous replacement failed",
    }));
    expect(updateStoredProjectState).not.toHaveBeenCalled();
    expect(isPersistedBaselineUncertain.current).toBe(true);
    expect(apply).not.toHaveBeenCalled();

    releaseRecovery?.();
    await transition;

    expect(isPersistedBaselineUncertain.current).toBe(false);
    expect(apply).toHaveBeenCalledOnce();
    expect(apply).toHaveBeenCalledWith(nextProject);
  });

  it("keeps recovery pending and does not apply when the full replacement fails", async () => {
    const nextProject = {
      ...projectWithOperationalState,
      simulatedAccounts: [{ ...simulatedAccount, currentDay: 2 }],
    };
    const recoveredProject = {
      ...nextProject,
      simulatedAccounts: [{ ...simulatedAccount, currentDay: 3 }],
    };
    const queue = { current: Promise.resolve() };
    const isPersistedBaselineUncertain = { current: true };
    const onError = vi.fn();
    const updateStoredProjectState = vi.fn().mockResolvedValue(undefined);
    const replaceStoredProjectState = vi.fn()
      .mockRejectedValueOnce(new Error("recovery failed"))
      .mockResolvedValueOnce(undefined);
    const firstApply = vi.fn();
    const secondApply = vi.fn();
    const persistenceApi = {
      enqueue: (write: () => Promise<void>) => enqueuePersistenceWrite(
        queue,
        isPersistedBaselineUncertain,
        write,
        onError,
      ),
      updateStoredProjectState,
      replaceStoredProjectState,
    };

    await expect(persistV2ProjectTransition(
      projectWithOperationalState,
      nextProject,
      isPersistedBaselineUncertain,
      persistenceApi,
      firstApply,
    )).rejects.toThrow("recovery failed");

    expect(firstApply).not.toHaveBeenCalled();
    expect(isPersistedBaselineUncertain.current).toBe(true);

    await persistV2ProjectTransition(
      nextProject,
      recoveredProject,
      isPersistedBaselineUncertain,
      persistenceApi,
      secondApply,
    );

    expect(replaceStoredProjectState).toHaveBeenNthCalledWith(2, recoveredProject);
    expect(updateStoredProjectState).not.toHaveBeenCalled();
    expect(isPersistedBaselineUncertain.current).toBe(false);
    expect(secondApply).toHaveBeenCalledWith(recoveredProject);
  });

  it("keeps healthy V2 transitions incremental and applies only after the update", async () => {
    const nextProject = {
      ...projectWithOperationalState,
      simulatedAccounts: [{ ...simulatedAccount, currentDay: 2 }],
    };
    const queue = { current: Promise.resolve() };
    const isPersistedBaselineUncertain = { current: false };
    const onError = vi.fn();
    let releaseUpdate: (() => void) | undefined;
    const updateStoredProjectState = vi.fn(
      () => new Promise<void>((resolve) => {
        releaseUpdate = resolve;
      }),
    );
    const replaceStoredProjectState = vi.fn().mockResolvedValue(undefined);
    const apply = vi.fn();

    const transition = persistV2ProjectTransition(
      projectWithOperationalState,
      nextProject,
      isPersistedBaselineUncertain,
      {
        enqueue: (write) => enqueuePersistenceWrite(
          queue,
          isPersistedBaselineUncertain,
          write,
          onError,
        ),
        updateStoredProjectState,
        replaceStoredProjectState,
      },
      apply,
    );

    await vi.waitFor(() => {
      expect(updateStoredProjectState).toHaveBeenCalledWith(projectWithOperationalState, nextProject);
    });
    expect(replaceStoredProjectState).not.toHaveBeenCalled();
    expect(apply).not.toHaveBeenCalled();

    releaseUpdate?.();
    await transition;

    expect(apply).toHaveBeenCalledWith(nextProject);
    expect(isPersistedBaselineUncertain.current).toBe(false);
  });

  it("restores baseline confidence only after a normal full replacement succeeds", async () => {
    const queue = { current: Promise.resolve() };
    const isPersistedBaselineUncertain = { current: true };
    const onError = vi.fn();
    let releaseReplacement: (() => void) | undefined;
    const replaceStoredProjectState = vi.fn(
      () => new Promise<void>((resolve) => {
        releaseReplacement = resolve;
      }),
    );

    const replacement = enqueuePersistenceWrite(
      queue,
      isPersistedBaselineUncertain,
      () => replaceProjectStateAndRestorePersistenceBaseline(
        projectWithOperationalState,
        isPersistedBaselineUncertain,
        { replaceStoredProjectState },
      ),
      onError,
    );

    await vi.waitFor(() => {
      expect(replaceStoredProjectState).toHaveBeenCalledWith(projectWithOperationalState);
    });
    expect(isPersistedBaselineUncertain.current).toBe(true);

    releaseReplacement?.();
    await replacement;

    expect(isPersistedBaselineUncertain.current).toBe(false);
    expect(onError).not.toHaveBeenCalled();
  });

  it("keeps checkpoint creation on the awaited V2 commit path", () => {
    const appSource = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
    const checkpointHandlerStart = appSource.indexOf("const createV2Checkpoint =");
    const nextHandlerStart = appSource.indexOf("const updateSimulationWithPortfolios =", checkpointHandlerStart);
    expect(checkpointHandlerStart).toBeGreaterThanOrEqual(0);
    expect(nextHandlerStart).toBeGreaterThan(checkpointHandlerStart);
    const checkpointHandler = appSource.slice(checkpointHandlerStart, nextHandlerStart);

    expect(checkpointHandler).toContain("const createV2Checkpoint = async");
    expect(checkpointHandler).toContain("await persistThenApplyV2MarketState");
    expect(checkpointHandler).toContain("nextAccountCheckpoints: result.accountCheckpoints");
    expect(checkpointHandler).not.toContain("setAccountCheckpoints(result.accountCheckpoints)");
    expect(checkpointHandler).not.toContain("persistV2State({ nextAccountCheckpoints");
  });

  it("opens V2 publicly and preserves V1 only behind the internal build flag", () => {
    const appSource = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");

    expect(appSource).toContain(
      "legacyV1Enabled = PRODUCT_FEATURES.legacyV1Enabled",
    );
    expect(appSource).toContain(
      "const [isV2WorkspaceRequested, setIsV2WorkspaceRequested] = useState(true);",
    );
    expect(appSource).toContain(
      "const isV2WorkspaceEnabled = resolveV2WorkspaceEnabled(",
    );
    expect(appSource).toContain(
      "{legacyV1Enabled ? (",
    );
    expect(appSource).toContain(
      '{isV2WorkspaceEnabled ? "Abrir V1 legado" : "Voltar para V2 operacional"}',
    );
    expect(appSource).toContain("!isV2WorkspaceEnabled && payoffPortfolio");
    expect(appSource).toContain("isV2WorkspaceEnabled ? (");
    expect(appSource).toContain(": portfolio && simplifiedWorkspace ? (");
    expect(appSource).toContain('type V2WorkspaceTab = "market" | "options"');
    expect(appSource).toContain('setV2WorkspaceTab("options")');
    expect(appSource).toContain("<OptionsWorkspace");
    expect(appSource).toContain("<V2OperationalWorkspace");
  });

  it("builds a visible IndexedDB error message", () => {
    expect(buildPersistenceErrorMessage("carregar", new Error("Quota exceeded"))).toBe(
      "Nao foi possivel carregar os dados salvos no navegador: Quota exceeded",
    );
    expect(buildPersistenceErrorMessage("salvar", "failed")).toBe(
      "Nao foi possivel salvar os dados no navegador.",
    );
  });
});
