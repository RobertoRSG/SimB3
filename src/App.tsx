import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createInitialAccountEvent,
  createSimulatedAccount,
} from "./account/accountFactory";
import { updateAccountPricesForDay } from "./account/accountSimulation";
import { calculateAccountEquity } from "./account/accountValuation";
import { createAccountCheckpoint } from "./account/checkpoint";
import { createDailyAccountSnapshot } from "./account/dailyAccountSnapshot";
import { executePendingLimitOrdersForDay } from "./account/limitOrderExecution";
import { applySimulatedOrder } from "./account/orderSimulator";
import {
  requireAvailableCashForOrder,
  requireAvailableQuantityForOrder,
} from "./account/orderReservation";
import { createPendingLimitOrder } from "./account/pendingOrderTypes";
import { resumeAccountFromDay } from "./account/timelineResume";
import {
  applyAssumptionChange,
  discardAccountReservedFuture,
  type ApplyAssumptionChangeResult,
  type AssumptionChangeValues,
} from "./assumptions/applyAssumptionChange";
import { ensureInitialAssumptionRevisions } from "./assumptions/assumptionMigration";
import {
  materializeAssumptionAssets,
  resolveSimulationAssumptionRevision,
} from "./assumptions/simulationAssumptions";
import { appendTimelineEvent } from "./account/timeline";
import type {
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrderSide,
  TimelineEvent,
} from "./account/accountTypes";
import { buildMonteCarloSummary } from "./analysis/monteCarloSummary";
import { buildOperationalPayoffAnalysis } from "./analysis/operationalPayoff";
import {
  buildOperationalMonteCarloDefaults,
  buildOperationalMonteCarloFingerprint,
  type OperationalMonteCarloInput,
  type OperationalMonteCarloParameters,
} from "./analysis/operationalMonteCarlo";
import { buildStrategyAnalysis } from "./analysis/strategyAnalysis";
import {
  ASSET_CATALOG,
  findCatalogAsset,
  type CatalogAsset,
} from "./catalog/assetCatalog";
import {
  buildCatalogInitialAssetPrices,
  buildInitialAssetPriceInputs,
  materializeCatalogInitialPrices,
  parseInitialAssetPriceInputs,
  resolveSimulationInitialAssetPrices,
  type InitialAssetPrices,
} from "./catalog/initialAssetPrices";
import {
  createDefaultPortfolio,
  createDefaultSimulation,
  createDefaultTradeThesis,
} from "./domain/factories";
import { createLocalId } from "./domain/ids";
import type {
  JournalEntry,
  Portfolio,
  ProjectState,
  Simulation,
  SimulationRun,
  ScenarioKind,
  TradeThesis,
} from "./domain/types";
import {
  PRODUCT_FEATURES,
  resolveV2WorkspaceEnabled,
} from "./config/productFeatures";
import type { GuideTopicId } from "./guide/guideTypes";
import { advanceOptionsForConfirmedDay, ensureOptionMarketState, projectOptionOrderCoverage } from "./options/optionMarketState";
import { applyOptionMarketOrder } from "./options/optionOrderSimulator";
import { comparePortfolios } from "./pricing/comparison";
import { compareExerciseAndClose } from "./pricing/exerciseComparison";
import { buildPayoffPriceRange, calculatePortfolioPayoffSeries } from "./pricing/portfolio";
import { runMonteCarloSimulation } from "./simulation/monteCarlo";
import {
  markGuidedOnboardingCompleted,
  markGuidedOnboardingSkipped,
  resolveBrowserOnboardingPreferenceStorage,
  resolveBrowserResettableOnboardingPreferenceStorage,
  shouldAutoOpenGuidedOnboarding,
} from "./onboarding/onboardingPreference";
import type { MarketSegment, MarketSegmentStatus } from "./simulation/marketSegmentTypes";
import {
  coordinatePlaybackCommandAfterCommit,
  createPlaybackCommandMachineState,
  invalidatePlaybackCommandProject,
  invalidatePlaybackCommandTarget,
  requestPlaybackCommandForSelection,
  type PlaybackCommand,
  type PlaybackCommandExecutionTarget,
  type PlaybackCommandMachineState,
} from "./simulation/playbackCommand";
import { revealNextMarketDay } from "./simulation/segmentPlayback";
import { buildV2SegmentGenerationState } from "./simulation/v2SegmentGeneration";
export { buildV2SegmentGenerationState } from "./simulation/v2SegmentGeneration";
import { applyStrategyPreset } from "./strategies/applyStrategyPreset";
import type { StrategyPresetId } from "./strategies/strategyPresetTypes";
import {
  listAccountCheckpointsBySimulation,
  listAssumptionRevisionsBySimulation,
  listDailyAccountSnapshotsBySimulation,
  listJournalEntriesBySimulation,
  listMarketCandlesBySimulation,
  listMarketSegmentsBySimulation,
  listOptionContractsBySimulation,
  listOptionQuotesBySimulation,
  listPendingOrdersBySimulation,
  listPortfoliosBySimulation,
  listRunsBySimulation,
  listSimulatedAccountsBySimulation,
  listSimulatedOrdersBySimulation,
  listSimulations,
  listTimelineEventsBySimulation,
  listTradeThesesBySimulation,
  clearStoredProjectState,
  replaceStoredProjectState,
  updateStoredProjectState,
  saveTradeThesis,
  saveJournalEntryWithSimulation,
  saveSimulationRunWithJournalEntry,
  saveSimulationWithPortfolios,
} from "./storage/indexedDb";
import { completeLocalDataReset } from "./storage/completeReset";
import {
  assertProjectImportSize,
  exportProject,
  importProject,
} from "./storage/projectExport";
import { AdvancedDrawer } from "./ui/components/AdvancedDrawer";
import {
  DecisionRecorder,
  getDecisionStatusLabel,
  type DecisionRecorderSavePayload,
} from "./ui/components/DecisionRecorder";
import { ExerciseComparison } from "./ui/components/ExerciseComparison";
import { ImportExportBar } from "./ui/components/ImportExportBar";
import { JournalPanel } from "./ui/components/JournalPanel";
import { GuidedOnboardingWorkspace } from "./ui/components/GuidedOnboardingWorkspace";
import { MonteCarloPanel } from "./ui/components/MonteCarloPanel";
import { OperationValidationPanel } from "./ui/components/OperationValidationPanel";
import { AccountOnboarding } from "./ui/components/AccountOnboarding";
import { MarketPlaybackControls } from "./ui/components/MarketPlaybackControls";
import { OperationalMarketChart } from "./ui/components/OperationalMarketChart";
import { OperationalPayoffPanel } from "./ui/components/OperationalPayoffPanel";
import { OperationalRiskPanel } from "./ui/components/OperationalRiskPanel";
import { PendingOrdersPanel } from "./ui/components/PendingOrdersPanel";
import { PayoffChart } from "./ui/components/PayoffChart";
import { PortfolioComparison } from "./ui/components/PortfolioComparison";
import { PortfolioManager } from "./ui/components/PortfolioManager";
import { RunHistory } from "./ui/components/RunHistory";
import { ScenarioPanel } from "./ui/components/ScenarioPanel";
import { Sidebar } from "./ui/components/Sidebar";
import { SimplifiedSimulationWorkspace } from "./ui/components/SimplifiedSimulationWorkspace";
import { StrategyAnalysisPanel } from "./ui/components/StrategyAnalysisPanel";
import { StrategyPositionPanel } from "./ui/components/StrategyPositionPanel";
import { StrategyPresetPicker } from "./ui/components/StrategyPresetPicker";
import { SimulationForm } from "./ui/components/SimulationForm";
import { SimulationHistoryPanel } from "./ui/components/SimulationHistoryPanel";
import { SummaryPanel } from "./ui/components/SummaryPanel";
import { V2OperationalWorkspace } from "./ui/components/V2OperationalWorkspace";
import { OptionsWorkspace, type OptionsMoneynessFilter, type OptionsStrikeFilter } from "./ui/components/OptionsWorkspace";
import type { ChartRangeValue } from "./ui/components/ChartPanelChrome";
import type { SimulatedOrderKind } from "./ui/components/SimulatedOrderTicket";
import {
  TechnicalDetailsPanel,
  type TechnicalDetailId,
} from "./ui/components/TechnicalDetailsPanel";
import { TradeThesisForm } from "./ui/components/TradeThesisForm";
import {
  createDecisionJournalEntry,
  createManualJournalEntry,
  createRunSavedJournalEntry,
} from "./ui/journalViewModel";
import {
  buildMonteCarloDefaults,
  buildMonteCarloViewModel,
  type MonteCarloParametersViewModel,
} from "./ui/monteCarloViewModel";
import { buildOperationalAccountViewModel } from "./ui/operationalAccountViewModel";
import { resolveOperationalMarketFocusTicker } from "./ui/operationalMarketFocus";
import {
  buildOperationalMarketViewModel,
  collectConfirmedCandles,
  limitOperationalMarketViewModelToRecentDays,
} from "./ui/operationalMarketViewModel";
import { buildOperationalTimelineViewModel } from "./ui/operationalTimelineViewModel";
import { buildPendingOrdersViewModel } from "./ui/pendingOrdersViewModel";
import { formatCurrency } from "./ui/formatters";
import {
  buildAssetQuoteBoard,
  buildDayResult,
  buildPerformanceCards,
  buildTickerRibbonItems,
  buildWatchlistRows,
} from "./ui/tradingWidgetsViewModel";
import { buildOptionsMarketViewModel } from "./ui/optionsMarketViewModel";
import { requirePortfoliosForSimulations } from "./ui/projectState";
import { buildSimulationSettingsViewModel } from "./ui/simulationSettingsViewModel";
import { useOperationalMonteCarlo } from "./ui/useOperationalMonteCarlo";
import {
  captureGuideReturnContext,
  resolveGuideReturnContext,
  resolveGuideTopicLocation,
  shouldConfirmGuideExit,
  type GuideLocation,
  type GuideReturnContext,
} from "./ui/v2GuideNavigation";
import {
  createPortfolioForSimulation,
  duplicatePortfolio,
  removePortfolioForSimulation,
  renamePortfolio,
} from "./ui/portfolioState";
import {
  buildPayoffPortfolio,
  countInvalidOptionLegs,
  repriceOptionLegs,
} from "./ui/repriceOptions";
import { buildTemporalRunViewModel } from "./ui/runViewModel";
import { findScenarioForSimulation } from "./ui/scenarioViewModel";
import { normalizeSimulationDuration } from "./ui/simulationDuration";
import {
  buildSimulationHistoryViewModel,
  type SimulationHistoryViewModel,
} from "./ui/simulationHistoryViewModel";
import { removeSimulationFromProjectState } from "./ui/simulationState";
import { buildSimplifiedWorkspaceViewModel } from "./ui/simplifiedWorkspaceViewModel";
import { createTemporalSimulationRun } from "./ui/runHistoryViewModel";
import { buildStudyViewModel } from "./ui/studyViewModel";
import { validateOperation } from "./validation/operationValidation";

const GuideAndSettingsWorkspace = lazy(() =>
  import("./ui/components/GuideAndSettingsWorkspace").then((module) => ({
    default: module.GuideAndSettingsWorkspace,
  })),
);

const seedSimulation = createDefaultSimulation();
const seedPortfolio = createDefaultPortfolio(seedSimulation.id);
const seedTradeThesis = createDefaultTradeThesis(seedSimulation);
export const initialSimulation: Simulation = {
  ...seedSimulation,
  portfolioIds: [seedPortfolio.id],
};
const initialPortfolio: Portfolio = seedPortfolio;
const initialTradeThesis: TradeThesis = seedTradeThesis;
const EMPTY_SIMULATION_HISTORY_VIEW_MODEL: SimulationHistoryViewModel = {
  hasAccount: false,
  dayRangeLabel: "",
  highlights: [],
  instruments: [],
  tickerOptions: [],
  days: [],
};
export const initialAssumptionRevision = ensureInitialAssumptionRevisions(
  [seedSimulation],
  [],
  ASSET_CATALOG,
).revisions[0]!;
type V2WorkspaceTab = "market" | "options" | "guide";
type V2OperationalAnalysisMode = "market" | "payoff" | "risk" | "history";
type V2PlaybackExecutionTarget = PlaybackCommandExecutionTarget;

interface LoadPersistenceApi {
  listSimulations: () => Promise<Simulation[]>;
  listPortfoliosBySimulation: (simulationId: string) => Promise<Portfolio[]>;
  listRunsBySimulation: (simulationId: string) => Promise<SimulationRun[]>;
  listJournalEntriesBySimulation: (simulationId: string) => Promise<JournalEntry[]>;
  listTradeThesesBySimulation: (simulationId: string) => Promise<ProjectState["tradeTheses"]>;
  listSimulatedAccountsBySimulation: (
    simulationId: string,
  ) => Promise<ProjectState["simulatedAccounts"]>;
  listSimulatedOrdersBySimulation: (
    simulationId: string,
  ) => Promise<ProjectState["simulatedOrders"]>;
  listPendingOrdersBySimulation: (
    simulationId: string,
  ) => Promise<ProjectState["pendingOrders"]>;
  listTimelineEventsBySimulation: (
    simulationId: string,
  ) => Promise<ProjectState["timelineEvents"]>;
  listAccountCheckpointsBySimulation: (
    simulationId: string,
  ) => Promise<ProjectState["accountCheckpoints"]>;
  listMarketSegmentsBySimulation: (simulationId: string) => Promise<ProjectState["marketSegments"]>;
  listMarketCandlesBySimulation: (simulationId: string) => Promise<ProjectState["marketCandles"]>;
  listDailyAccountSnapshotsBySimulation: (
    simulationId: string,
  ) => Promise<ProjectState["dailyAccountSnapshots"]>;
  listOptionContractsBySimulation: (
    simulationId: string,
  ) => Promise<ProjectState["optionContracts"]>;
  listOptionQuotesBySimulation: (simulationId: string) => Promise<ProjectState["optionQuotes"]>;
  listAssumptionRevisionsBySimulation: (
    simulationId: string,
  ) => Promise<ProjectState["assumptionRevisions"]>;
  replaceStoredProjectState: (project: ProjectState) => Promise<void>;
}

interface ReplacePersistenceApi {
  replaceStoredProjectState: (project: ProjectState) => Promise<void>;
}

interface SaveSimulationWithPortfoliosApi {
  saveSimulationWithPortfolios: (
    simulation: Simulation,
    portfolios: Portfolio[],
  ) => Promise<void>;
}

interface PersistenceQueue {
  current: Promise<void>;
}

interface PersistenceBaselineRef {
  current: boolean;
}

export async function loadPersistedProjectState({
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
}: LoadPersistenceApi): Promise<ProjectState | null> {
  const savedSimulations = await listSimulations();

  if (savedSimulations.length === 0) {
    return null;
  }

  const savedPortfolios = (
    await Promise.all(
      savedSimulations.map((simulation) => listPortfoliosBySimulation(simulation.id)),
    )
  ).flat();
  const savedRuns = (
    await Promise.all(savedSimulations.map((simulation) => listRunsBySimulation(simulation.id)))
  ).flat();
  const savedJournalEntries = (
    await Promise.all(
      savedSimulations.map((simulation) => listJournalEntriesBySimulation(simulation.id)),
    )
  ).flat();
  const savedTradeTheses = (
    await Promise.all(
      savedSimulations.map((simulation) => listTradeThesesBySimulation(simulation.id)),
    )
  ).flat();
  const savedSimulatedAccounts = (
    await Promise.all(
      savedSimulations.map((simulation) => listSimulatedAccountsBySimulation(simulation.id)),
    )
  ).flat();
  const savedSimulatedOrders = (
    await Promise.all(
      savedSimulations.map((simulation) => listSimulatedOrdersBySimulation(simulation.id)),
    )
  ).flat();
  const savedPendingOrders = (
    await Promise.all(
      savedSimulations.map((simulation) => listPendingOrdersBySimulation(simulation.id)),
    )
  ).flat();
  const savedTimelineEvents = (
    await Promise.all(
      savedSimulations.map((simulation) => listTimelineEventsBySimulation(simulation.id)),
    )
  ).flat();
  const savedAccountCheckpoints = (
    await Promise.all(
      savedSimulations.map((simulation) => listAccountCheckpointsBySimulation(simulation.id)),
    )
  ).flat();
  const savedMarketSegments = (
    await Promise.all(
      savedSimulations.map((simulation) => listMarketSegmentsBySimulation(simulation.id)),
    )
  ).flat();
  const savedMarketCandles = (
    await Promise.all(
      savedSimulations.map((simulation) => listMarketCandlesBySimulation(simulation.id)),
    )
  ).flat();
  const savedDailyAccountSnapshots = (
    await Promise.all(
      savedSimulations.map((simulation) => listDailyAccountSnapshotsBySimulation(simulation.id)),
    )
  ).flat();
  const savedOptionContracts = (
    await Promise.all(
      savedSimulations.map((simulation) => listOptionContractsBySimulation(simulation.id)),
    )
  ).flat();
  const savedOptionQuotes = (
    await Promise.all(
      savedSimulations.map((simulation) => listOptionQuotesBySimulation(simulation.id)),
    )
  ).flat();
  const savedAssumptionRevisions = (
    await Promise.all(
      savedSimulations.map((simulation) =>
        listAssumptionRevisionsBySimulation(simulation.id),
      ),
    )
  ).flat();
  const normalizedRevisions = ensureInitialAssumptionRevisions(
    savedSimulations,
    savedAssumptionRevisions,
    ASSET_CATALOG,
  );
  const project: ProjectState = {
    simulations: savedSimulations,
    portfolios: savedPortfolios,
    runs: savedRuns,
    journalEntries: savedJournalEntries,
    tradeTheses: savedTradeTheses,
    simulatedAccounts: savedSimulatedAccounts,
    simulatedOrders: savedSimulatedOrders,
    pendingOrders: savedPendingOrders,
    timelineEvents: savedTimelineEvents,
    accountCheckpoints: savedAccountCheckpoints,
    marketSegments: savedMarketSegments,
    marketCandles: savedMarketCandles,
    dailyAccountSnapshots: savedDailyAccountSnapshots,
    optionContracts: savedOptionContracts,
    optionQuotes: savedOptionQuotes,
    assumptionRevisions: normalizedRevisions.revisions,
  };

  if (normalizedRevisions.createdRevisionIds.length > 0) {
    await replaceStoredProjectState(project);
  }

  return project;
}

export async function coordinateProjectHydration(
  load: () => Promise<ProjectState | null>,
  isPersistedBaselineUncertain: PersistenceBaselineRef,
  {
    apply,
    onError,
  }: {
    apply: (project: ProjectState) => void;
    onError: (error: unknown) => void;
  },
): Promise<void> {
  try {
    const persisted = await load();
    if (persisted) {
      apply(persisted);
    }
  } catch (error) {
    isPersistedBaselineUncertain.current = true;
    onError(error);
  }
}

interface SaveTradeThesisApi {
  saveTradeThesis: (thesis: TradeThesis) => Promise<void>;
}

export async function persistProjectState(
  project: ProjectState,
  { replaceStoredProjectState }: ReplacePersistenceApi,
): Promise<void> {
  await replaceStoredProjectState({
    simulations: project.simulations,
    portfolios: project.portfolios,
    runs: project.runs,
    journalEntries: project.journalEntries,
    tradeTheses: project.tradeTheses,
    simulatedAccounts: project.simulatedAccounts,
    simulatedOrders: project.simulatedOrders,
    pendingOrders: project.pendingOrders,
    timelineEvents: project.timelineEvents,
    accountCheckpoints: project.accountCheckpoints,
    marketSegments: project.marketSegments,
    marketCandles: project.marketCandles,
    dailyAccountSnapshots: project.dailyAccountSnapshots,
    optionContracts: project.optionContracts,
    optionQuotes: project.optionQuotes,
    assumptionRevisions: project.assumptionRevisions,
  });
}

export async function replaceProjectStateAndRestorePersistenceBaseline(
  project: ProjectState,
  isPersistedBaselineUncertain: PersistenceBaselineRef,
  persistenceApi: ReplacePersistenceApi,
): Promise<void> {
  await persistProjectState(project, persistenceApi);
  isPersistedBaselineUncertain.current = false;
}

export function buildImportedProjectState(
  imported: ProjectState,
  repricePortfolio: (portfolio: Portfolio, simulation: Simulation) => Portfolio,
): ProjectState {
  const nextPortfolios = imported.portfolios.map((item) => {
    const importedSimulation = imported.simulations.find(
      (candidate) => candidate.id === item.simulationId,
    );

    return importedSimulation ? repricePortfolio(item, importedSimulation) : item;
  });

  return {
    ...imported,
    portfolios: nextPortfolios,
  };
}

export function buildCurrentProjectState(
  simulations: Simulation[],
  portfolios: Portfolio[],
  runs: SimulationRun[],
  journalEntries: JournalEntry[],
  tradeTheses: TradeThesis[],
  simulatedAccounts: ProjectState["simulatedAccounts"] = [],
  simulatedOrders: ProjectState["simulatedOrders"] = [],
  pendingOrders: ProjectState["pendingOrders"] = [],
  timelineEvents: ProjectState["timelineEvents"] = [],
  accountCheckpoints: ProjectState["accountCheckpoints"] = [],
  marketSegments: ProjectState["marketSegments"] = [],
  marketCandles: ProjectState["marketCandles"] = [],
  dailyAccountSnapshots: ProjectState["dailyAccountSnapshots"] = [],
  optionContracts: ProjectState["optionContracts"] = [],
  optionQuotes: ProjectState["optionQuotes"] = [],
  assumptionRevisions: ProjectState["assumptionRevisions"] = [],
): ProjectState {
  return {
    simulations,
    portfolios,
    runs,
    journalEntries,
    tradeTheses,
    simulatedAccounts,
    simulatedOrders,
    pendingOrders,
    timelineEvents,
    accountCheckpoints,
    marketSegments,
    marketCandles,
    dailyAccountSnapshots,
    optionContracts,
    optionQuotes,
    assumptionRevisions,
  };
}

export function buildSimulationCreationProjectState(
  project: ProjectState,
  {
    simulation,
    portfolio,
    tradeThesis,
  }: {
    simulation: Simulation;
    portfolio: Portfolio;
    tradeThesis: TradeThesis;
  },
): ProjectState {
  const simulations = [...project.simulations, simulation];

  return {
    ...project,
    simulations,
    portfolios: [...project.portfolios, portfolio],
    tradeTheses: [...project.tradeTheses, tradeThesis],
    assumptionRevisions: ensureInitialAssumptionRevisions(
      simulations,
      project.assumptionRevisions,
      ASSET_CATALOG,
    ).revisions,
  };
}

export function buildV2AccountStartState({
  simulationId,
  initialCapitalInput,
  simulatedAccounts,
  timelineEvents,
  createdAt = new Date().toISOString(),
}: {
  simulationId: string;
  initialCapitalInput: string;
  simulatedAccounts: ProjectState["simulatedAccounts"];
  timelineEvents: ProjectState["timelineEvents"];
  createdAt?: string;
}): Pick<ProjectState, "simulatedAccounts" | "timelineEvents"> {
  const initialCapital = parseDecimalInput(initialCapitalInput);
  const account = createSimulatedAccount({ simulationId, initialCapital, createdAt });
  const event = createInitialAccountEvent({
    simulationId,
    accountId: account.id,
    initialCapital,
    createdAt,
  });

  return {
    simulatedAccounts: [...simulatedAccounts, account],
    timelineEvents: appendTimelineEvent(timelineEvents, event),
  };
}

export function buildV2AccountStartProjectState({
  simulation,
  simulations,
  initialCapitalInput,
  initialAssetPriceInputs,
  simulatedAccounts,
  timelineEvents,
  createdAt = new Date().toISOString(),
}: {
  simulation: Simulation;
  simulations: ProjectState["simulations"];
  initialCapitalInput: string;
  initialAssetPriceInputs: Readonly<Record<string, string>>;
  simulatedAccounts: ProjectState["simulatedAccounts"];
  timelineEvents: ProjectState["timelineEvents"];
  createdAt?: string;
}): Pick<ProjectState, "simulations" | "simulatedAccounts" | "timelineEvents"> {
  const initialAssetPrices = parseInitialAssetPriceInputs(initialAssetPriceInputs);
  const baseTicker = simulation.baseAsset.ticker.trim().toUpperCase();
  const nextSimulation: Simulation = {
    ...simulation,
    updatedAt: createdAt,
    baseAsset: {
      ...simulation.baseAsset,
      initialPrice: initialAssetPrices[baseTicker] ?? simulation.baseAsset.initialPrice,
    },
    initialAssetPrices: cloneInitialAssetPrices(initialAssetPrices),
  };
  const started = buildV2AccountStartState({
    simulationId: simulation.id,
    initialCapitalInput,
    simulatedAccounts,
    timelineEvents,
    createdAt,
  });

  return {
    simulations: simulations.map((item) =>
      item.id === simulation.id ? nextSimulation : item,
    ),
    ...started,
  };
}

function cloneInitialAssetPrices(prices: Readonly<InitialAssetPrices>): InitialAssetPrices {
  return Object.fromEntries(Object.entries(prices));
}

export function findV2MaterializedAsset(
  assets: readonly Readonly<CatalogAsset>[],
  ticker: string,
): CatalogAsset {
  const normalizedTicker = ticker.trim().toUpperCase();
  const asset = assets.find((item) => item.ticker === normalizedTicker);
  if (!asset) {
    throw new Error("Ativo sintetico resolvido nao encontrado.");
  }

  return { ...asset };
}

export function buildV2OptionUnderlyingQuoteBoard(
  assets: readonly Readonly<CatalogAsset>[],
  ticker: string,
  confirmedMarketCandles: ProjectState["marketCandles"],
) {
  return buildAssetQuoteBoard(
    findV2MaterializedAsset(assets, ticker),
    confirmedMarketCandles,
  );
}

export function ensureV2OptionMarketState({
  account,
  underlyingTicker,
  spot,
  assets,
  riskFreeRate,
  seed,
  contracts,
  quotes,
  createdAt,
}: {
  account: SimulatedAccount;
  underlyingTicker: string;
  spot: number;
  assets: readonly Readonly<CatalogAsset>[];
  riskFreeRate: number;
  seed: number;
  contracts: ProjectState["optionContracts"];
  quotes: ProjectState["optionQuotes"];
  createdAt?: string;
}) {
  const asset = findV2MaterializedAsset(assets, underlyingTicker);

  return ensureOptionMarketState({
    account,
    underlyingTicker: asset.ticker,
    spot,
    volatilityAnnual: asset.volatilityAnnual,
    riskFreeRate,
    seed,
    contracts,
    quotes,
    createdAt,
  });
}

export function buildV2OrderState({
  account,
  asset,
  side,
  quantityInput,
  priceInput,
  simulatedAccounts,
  simulatedOrders,
  pendingOrders = [],
  timelineEvents,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  asset: NonNullable<ReturnType<typeof findCatalogAsset>>;
  side: SimulatedOrderSide;
  quantityInput: string;
  priceInput: string;
  simulatedAccounts: ProjectState["simulatedAccounts"];
  simulatedOrders: ProjectState["simulatedOrders"];
  pendingOrders?: ProjectState["pendingOrders"];
  timelineEvents: ProjectState["timelineEvents"];
  createdAt?: string;
}): Pick<ProjectState, "simulatedAccounts" | "simulatedOrders" | "timelineEvents"> {
  const result = applySimulatedOrder({
    account,
    asset,
    side,
    quantity: parseDecimalInput(quantityInput),
    price: parseDecimalInput(priceInput),
    pendingOrders,
    createdAt,
  });

  return {
    simulatedAccounts: replaceAccount(simulatedAccounts, result.account),
    simulatedOrders: [...simulatedOrders, result.order],
    timelineEvents: appendTimelineEvent(timelineEvents, result.event),
  };
}

export function buildV2PendingLimitOrderState({
  account,
  asset,
  side,
  quantityInput,
  limitPriceInput,
  simulatedAccounts,
  pendingOrders,
  timelineEvents,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  asset: NonNullable<ReturnType<typeof findCatalogAsset>>;
  side: SimulatedOrderSide;
  quantityInput: string;
  limitPriceInput: string;
  simulatedAccounts: ProjectState["simulatedAccounts"];
  pendingOrders: ProjectState["pendingOrders"];
  timelineEvents: ProjectState["timelineEvents"];
  createdAt?: string;
}): Pick<ProjectState, "simulatedAccounts" | "pendingOrders" | "timelineEvents"> {
  const quantity = parseDecimalInput(quantityInput);
  const limitPrice = parseDecimalInput(limitPriceInput);
  const order = createPendingLimitOrder({
    id: createLocalId("pending"),
    simulationId: account.simulationId,
    accountId: account.id,
    side,
    ticker: asset.ticker,
    assetClass: asset.class,
    quantity,
    limitPrice,
    currentDay: account.currentDay,
    createdAt,
  });

  if (side === "buy") {
    requireAvailableCashForOrder({
      account,
      pendingOrders,
      grossValue: order.reservedCash,
    });
  } else {
    requireAvailableQuantityForOrder({
      account,
      pendingOrders,
      ticker: asset.ticker,
      quantity,
    });
  }

  const event = buildV2TimelineEvent({
    account,
    kind: "limit_order_created",
    label: "Ordem limitada criada",
    detail: `${side === "buy" ? "Compra" : "Venda"} limitada de ${quantity} ${asset.ticker} a ${limitPrice.toFixed(2)}.`,
    portfolioValueAfter: null,
    createdAt,
    metadata: {
      pendingOrderId: order.id,
      ticker: asset.ticker,
      side,
      quantity,
      limitPrice,
    },
  });

  return {
    simulatedAccounts,
    pendingOrders: [...pendingOrders, order],
    timelineEvents: appendTimelineEvent(timelineEvents, event),
  };
}

export function buildV2CancelPendingOrderState({
  account,
  pendingOrderId,
  pendingOrders,
  timelineEvents,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  pendingOrderId: string;
  pendingOrders: ProjectState["pendingOrders"];
  timelineEvents: ProjectState["timelineEvents"];
  createdAt?: string;
}): Pick<ProjectState, "pendingOrders" | "timelineEvents"> {
  const order = pendingOrders.find(
    (item) =>
      item.id === pendingOrderId &&
      item.accountId === account.id &&
      item.simulationId === account.simulationId,
  );

  if (!order || order.status !== "pending") {
    throw new Error("Ordem pendente nao encontrada.");
  }

  const cancelledOrder = {
    ...order,
    status: "cancelled" as const,
    updatedAt: createdAt,
    cancelledAt: createdAt,
  };
  const event = buildV2TimelineEvent({
    account,
    kind: "limit_order_cancelled",
    label: "Ordem cancelada",
    detail: `Ordem limitada de ${order.quantity} ${order.ticker} cancelada.`,
    portfolioValueAfter: null,
    createdAt,
    metadata: { pendingOrderId: order.id },
  });

  return {
    pendingOrders: pendingOrders.map((item) => (item.id === order.id ? cancelledOrder : item)),
    timelineEvents: appendTimelineEvent(timelineEvents, event),
  };
}

type V2MarketStatePick = Pick<
  ProjectState,
  | "simulatedAccounts"
  | "simulatedOrders"
  | "pendingOrders"
  | "marketSegments"
  | "marketCandles"
  | "dailyAccountSnapshots"
  | "timelineEvents"
  | "optionContracts"
  | "optionQuotes"
>;

const MARKET_SEED_MODULUS = 2_147_483_647;
const V2_COMMIT_PENDING_MESSAGE =
  "Aguarde a persistencia da alteracao operacional terminar antes de executar outra acao.";

export function createDefaultMarketSeed(now = Date.now()): number {
  return Math.abs(Math.trunc(now)) % MARKET_SEED_MODULUS;
}

export function resolveV2PlaybackSegmentAssumptions({
  target,
  assumptionRevisions,
}: {
  target: Pick<PlaybackCommandExecutionTarget, "account" | "segment">;
  assumptionRevisions: ProjectState["assumptionRevisions"];
}) {
  const revision = resolveSimulationAssumptionRevision(
    assumptionRevisions,
    target.account.simulationId,
    target.segment.startDay + 1,
  );

  return {
    revision,
    assets: materializeAssumptionAssets(ASSET_CATALOG, revision),
    riskFreeRate: revision.riskFreeRate,
    optionSeed: target.segment.seed,
  };
}

export interface BuildV2RevealDayStateInput {
  account: SimulatedAccount;
  segment: MarketSegment;
  simulatedAccounts: ProjectState["simulatedAccounts"];
  simulatedOrders?: ProjectState["simulatedOrders"];
  pendingOrders?: ProjectState["pendingOrders"];
  marketSegments: ProjectState["marketSegments"];
  marketCandles: ProjectState["marketCandles"];
  dailyAccountSnapshots: ProjectState["dailyAccountSnapshots"];
  timelineEvents: ProjectState["timelineEvents"];
  optionContracts?: ProjectState["optionContracts"];
  optionQuotes?: ProjectState["optionQuotes"];
  assumptionRevisions: ProjectState["assumptionRevisions"];
  updatedAt?: string;
  playing?: boolean;
}

export function buildV2RevealDayState({
  account,
  segment,
  simulatedAccounts,
  simulatedOrders,
  pendingOrders,
  marketSegments,
  marketCandles,
  dailyAccountSnapshots,
  timelineEvents,
  optionContracts = [],
  optionQuotes = [],
  assumptionRevisions,
  updatedAt = new Date().toISOString(),
  playing = false,
}: BuildV2RevealDayStateInput): V2MarketStatePick {
  const currentSimulatedOrders = simulatedOrders ?? [];
  const currentPendingOrders = pendingOrders ?? [];
  const resolvedAssumptions = resolveV2PlaybackSegmentAssumptions({
    assumptionRevisions,
    target: { account, segment },
  });
  const result = revealNextMarketDay({
    account,
    segment,
    candles: marketCandles,
    snapshots: dailyAccountSnapshots,
    updatedAt,
    playing,
  });
  const dayCandles = marketCandles.filter(
    (candle) =>
      candle.segmentId === segment.id &&
      candle.day === result.segment.revealedThroughDay,
  );
  const executions = executePendingLimitOrdersForDay({
    account: result.account,
    pendingOrders: currentPendingOrders,
    candles: dayCandles,
    assets: resolvedAssumptions.assets,
    createdAt: updatedAt,
  });
  const optionLifecycle = advanceOptionsForConfirmedDay({
    account: executions.account,
    contracts: optionContracts,
    quotes: optionQuotes,
    candles: dayCandles,
    assets: resolvedAssumptions.assets,
    day: result.segment.revealedThroughDay,
    riskFreeRate: resolvedAssumptions.riskFreeRate,
    seed: resolvedAssumptions.optionSeed,
    createdAt: updatedAt,
  });
  const nextSegment = executions.shouldPausePlayback
    ? { ...result.segment, status: "paused" as const, updatedAt }
    : result.segment;
  const executedSnapshot = createDailyAccountSnapshot({
    account: optionLifecycle.account,
    day: nextSegment.revealedThroughDay,
    segmentId: nextSegment.id,
    closingPrices: Object.fromEntries(
      dayCandles.map((candle) => [candle.ticker, candle.close]),
    ),
    pendingOrders: filterAccountScopedItems(executions.pendingOrders, optionLifecycle.account),
    createdAt: updatedAt,
  });
  const nextSnapshots = upsertSnapshot(result.snapshots, executedSnapshot);
  const nextTimelineEvents = [
    ...timelineEvents,
    ...executions.timelineEvents,
    ...optionLifecycle.events,
  ];

  return {
    simulatedAccounts: replaceAccount(simulatedAccounts, optionLifecycle.account),
    simulatedOrders: [...currentSimulatedOrders, ...executions.simulatedOrders],
    pendingOrders: executions.pendingOrders,
    marketSegments: replaceSegment(marketSegments, nextSegment),
    marketCandles,
    dailyAccountSnapshots: nextSnapshots,
    timelineEvents: appendPlaybackCompletedEvent({
      timelineEvents: nextTimelineEvents,
      account: optionLifecycle.account,
      segment: nextSegment,
      snapshots: nextSnapshots,
      createdAt: updatedAt,
    }),
    optionContracts,
    optionQuotes: optionLifecycle.quotes,
  };
}

export function buildV2RevealDaysState(
  input: BuildV2RevealDayStateInput & { maxDays: number },
): V2MarketStatePick {
  if (!Number.isSafeInteger(input.maxDays) || input.maxDays <= 0) {
    throw new Error("maxDays deve ser um inteiro positivo.");
  }

  let result = buildV2RevealDayState(input);

  for (let revealedDays = 1; revealedDays < input.maxDays; revealedDays += 1) {
    const nextAccount = result.simulatedAccounts.find((item) => item.id === input.account.id);
    const nextSegment = result.marketSegments.find((item) => item.id === input.segment.id);
    if (
      !nextAccount ||
      !nextSegment ||
      nextSegment.revealedThroughDay >= nextSegment.endDay ||
      nextSegment.status !== "playing"
    ) {
      break;
    }

    result = buildV2RevealDayState({
      ...input,
      account: nextAccount,
      segment: nextSegment,
      simulatedAccounts: result.simulatedAccounts,
      simulatedOrders: result.simulatedOrders,
      pendingOrders: result.pendingOrders,
      marketSegments: result.marketSegments,
      marketCandles: result.marketCandles,
      dailyAccountSnapshots: result.dailyAccountSnapshots,
      timelineEvents: result.timelineEvents,
      optionContracts: result.optionContracts,
      optionQuotes: result.optionQuotes,
    });
  }

  return result;
}

export function buildV2RevealToEndState({
  account,
  segment,
  simulatedAccounts,
  simulatedOrders,
  pendingOrders,
  marketSegments,
  marketCandles,
  dailyAccountSnapshots,
  timelineEvents,
  optionContracts = [],
  optionQuotes = [],
  assumptionRevisions,
  updatedAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  segment: MarketSegment;
  simulatedAccounts: ProjectState["simulatedAccounts"];
  simulatedOrders?: ProjectState["simulatedOrders"];
  pendingOrders?: ProjectState["pendingOrders"];
  marketSegments: ProjectState["marketSegments"];
  marketCandles: ProjectState["marketCandles"];
  dailyAccountSnapshots: ProjectState["dailyAccountSnapshots"];
  timelineEvents: ProjectState["timelineEvents"];
  optionContracts?: ProjectState["optionContracts"];
  optionQuotes?: ProjectState["optionQuotes"];
  assumptionRevisions: ProjectState["assumptionRevisions"];
  updatedAt?: string;
}): V2MarketStatePick {
  return buildV2RevealDaysState({
    account,
    segment,
    simulatedAccounts,
    simulatedOrders: simulatedOrders ?? [],
    pendingOrders: pendingOrders ?? [],
    marketSegments,
    marketCandles,
    dailyAccountSnapshots,
    timelineEvents,
    optionContracts,
    optionQuotes,
    assumptionRevisions,
    updatedAt,
    playing: true,
    maxDays: segment.endDay - segment.revealedThroughDay,
  });
}

export function buildV2DiscardFutureState({
  account,
  marketSegments,
  marketCandles,
  pendingOrders = [],
  timelineEvents,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  marketSegments: ProjectState["marketSegments"];
  marketCandles: ProjectState["marketCandles"];
  pendingOrders?: ProjectState["pendingOrders"];
  timelineEvents: ProjectState["timelineEvents"];
  createdAt?: string;
}): Pick<ProjectState, "marketSegments" | "marketCandles" | "pendingOrders" | "timelineEvents"> {
  const discarded = discardAccountReservedFuture({
    account,
    marketSegments,
    marketCandles,
    pendingOrders,
    timelineEvents,
    createdAt,
  });

  return {
    marketSegments: discarded.marketSegments,
    marketCandles: discarded.marketCandles,
    pendingOrders: discarded.pendingOrders,
    timelineEvents: discarded.timelineEvents,
  };
}

export function buildV2OptionOrderState({
  account,
  contract,
  quote,
  side,
  quantity,
  simulatedAccounts,
  simulatedOrders,
  pendingOrders,
  timelineEvents,
  marketSegments,
  marketCandles,
  optionContracts,
  optionQuotes,
  confirmDiscardReservedFuture,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  contract: ProjectState["optionContracts"][number];
  quote: ProjectState["optionQuotes"][number];
  side: SimulatedOrderSide;
  quantity: number;
  simulatedAccounts: ProjectState["simulatedAccounts"];
  simulatedOrders: ProjectState["simulatedOrders"];
  pendingOrders: ProjectState["pendingOrders"];
  timelineEvents: ProjectState["timelineEvents"];
  marketSegments: ProjectState["marketSegments"];
  marketCandles: ProjectState["marketCandles"];
  optionContracts: ProjectState["optionContracts"];
  optionQuotes: ProjectState["optionQuotes"];
  confirmDiscardReservedFuture: () => boolean;
  createdAt?: string;
}): Pick<ProjectState,
  "simulatedAccounts" | "simulatedOrders" | "pendingOrders" | "timelineEvents" |
  "marketSegments" | "marketCandles" | "optionContracts" | "optionQuotes"> | null {
  const activeSegment = findActiveMarketSegment(account, marketSegments);
  const hasReservedFuture = Boolean(
    activeSegment && activeSegment.revealedThroughDay < activeSegment.endDay,
  );
  if (hasReservedFuture && !confirmDiscardReservedFuture()) return null;

  const discarded = hasReservedFuture
    ? buildV2DiscardFutureState({ account, marketSegments, marketCandles, pendingOrders,
        timelineEvents, createdAt })
    : { marketSegments, marketCandles, pendingOrders, timelineEvents };
  const result = applyOptionMarketOrder({
    account,
    pendingOrders: discarded.pendingOrders,
    contract,
    quote,
    side,
    quantity,
    createdAt,
  });
  const nextQuotes = hasReservedFuture
    ? optionQuotes.filter((item) =>
        item.accountId !== account.id || item.simulationId !== account.simulationId ||
        item.day <= account.currentDay)
    : optionQuotes;

  return {
    simulatedAccounts: replaceAccount(simulatedAccounts, result.account),
    simulatedOrders: [...simulatedOrders, result.order],
    pendingOrders: discarded.pendingOrders,
    timelineEvents: appendTimelineEvent(discarded.timelineEvents, result.event),
    marketSegments: discarded.marketSegments,
    marketCandles: discarded.marketCandles,
    optionContracts,
    optionQuotes: nextQuotes,
  };
}

export function buildV2HistoricalResumeState({
  account,
  day,
  simulatedAccounts,
  simulatedOrders,
  pendingOrders,
  timelineEvents,
  accountCheckpoints,
  marketSegments,
  marketCandles,
  dailyAccountSnapshots,
  optionContracts = [],
  optionQuotes = [],
  assumptionRevisions = [],
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  day: number;
  simulatedAccounts: ProjectState["simulatedAccounts"];
  simulatedOrders: ProjectState["simulatedOrders"];
  pendingOrders?: ProjectState["pendingOrders"];
  timelineEvents: ProjectState["timelineEvents"];
  accountCheckpoints: ProjectState["accountCheckpoints"];
  marketSegments: ProjectState["marketSegments"];
  marketCandles: ProjectState["marketCandles"];
  dailyAccountSnapshots: ProjectState["dailyAccountSnapshots"];
  optionContracts?: ProjectState["optionContracts"];
  optionQuotes?: ProjectState["optionQuotes"];
  assumptionRevisions?: ProjectState["assumptionRevisions"];
  createdAt?: string;
}): Pick<
  ProjectState,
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
  | "assumptionRevisions"
> {
  const result = resumeAccountFromDay({
    account,
    day,
    snapshots: dailyAccountSnapshots,
    segments: marketSegments,
    candles: marketCandles,
    orders: simulatedOrders,
    pendingOrders,
    events: timelineEvents,
    checkpoints: accountCheckpoints,
    optionContracts,
    optionQuotes,
    assumptionRevisions,
    createdAt,
  });

  return {
    simulatedAccounts: replaceAccount(simulatedAccounts, result.account),
    simulatedOrders: mergeAccountScopedItems(simulatedOrders, result.orders, account),
    pendingOrders: mergeAccountScopedItems(pendingOrders ?? [], result.pendingOrders, account),
    timelineEvents: mergeHistoricalTimelineEvents(timelineEvents, result.events, account),
    accountCheckpoints: mergeAccountScopedItems(accountCheckpoints, result.checkpoints, account),
    marketSegments: mergeAccountScopedItems(marketSegments, result.segments, account),
    marketCandles: mergeAccountScopedItems(marketCandles, result.candles, account),
    dailyAccountSnapshots: mergeAccountScopedItems(dailyAccountSnapshots, result.snapshots, account),
    optionContracts: mergeAccountScopedItems(optionContracts, result.optionContracts, account),
    optionQuotes: mergeAccountScopedItems(optionQuotes, result.optionQuotes, account),
    assumptionRevisions: result.assumptionRevisions,
  };
}

export function synchronizeSimulationRiskFreeRateForDay({
  simulations,
  assumptionRevisions,
  simulationId,
  day,
  updatedAt,
}: {
  simulations: ProjectState["simulations"];
  assumptionRevisions: ProjectState["assumptionRevisions"];
  simulationId: string;
  day: number;
  updatedAt: string;
}): ProjectState["simulations"] {
  const revision = resolveSimulationAssumptionRevision(
    assumptionRevisions,
    simulationId,
    day,
  );

  return simulations.map((simulation) =>
    simulation.id === simulationId
      ? { ...simulation, riskFreeRate: revision.riskFreeRate, updatedAt }
      : simulation,
  );
}

export function buildV2CheckpointState({
  account,
  checkpointName,
  accountCheckpoints,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  checkpointName: string;
  accountCheckpoints: ProjectState["accountCheckpoints"];
  createdAt?: string;
}): Pick<ProjectState, "accountCheckpoints"> {
  const checkpoint = createAccountCheckpoint({
    account,
    name: checkpointName,
    createdAt,
  });

  return {
    accountCheckpoints: [...accountCheckpoints, checkpoint],
  };
}

function parseDecimalInput(value: string): number {
  const trimmed = value.trim().replace(/\s/g, "");
  const normalized = trimmed.includes(",")
    ? trimmed.replace(/\./g, "").replace(",", ".")
    : trimmed;
  return Number(normalized);
}

function parseIntegerInput(value: string): number {
  return Number.parseInt(value, 10);
}

function replaceAccount(
  accounts: ProjectState["simulatedAccounts"],
  nextAccount: SimulatedAccount,
): ProjectState["simulatedAccounts"] {
  return accounts.map((account) => (account.id === nextAccount.id ? nextAccount : account));
}

function replaceSegment(
  segments: ProjectState["marketSegments"],
  nextSegment: MarketSegment,
): ProjectState["marketSegments"] {
  return segments.map((segment) => (segment.id === nextSegment.id ? nextSegment : segment));
}

function upsertSnapshot(
  snapshots: ProjectState["dailyAccountSnapshots"],
  nextSnapshot: DailyAccountSnapshot,
): ProjectState["dailyAccountSnapshots"] {
  return [
    ...snapshots.filter(
      (snapshot) =>
        !(
          snapshot.accountId === nextSnapshot.accountId &&
          snapshot.simulationId === nextSnapshot.simulationId &&
          snapshot.day === nextSnapshot.day
        ),
    ),
    nextSnapshot,
  ].sort((left, right) => left.day - right.day || left.id.localeCompare(right.id));
}

function appendPlaybackCompletedEvent({
  timelineEvents,
  account,
  segment,
  snapshots,
  createdAt,
}: {
  timelineEvents: ProjectState["timelineEvents"];
  account: SimulatedAccount;
  segment: MarketSegment;
  snapshots: ProjectState["dailyAccountSnapshots"];
  createdAt: string;
}): ProjectState["timelineEvents"] {
  if (segment.revealedThroughDay < segment.endDay || hasPlaybackCompletedEvent(timelineEvents, segment)) {
    return timelineEvents;
  }

  return appendTimelineEvent(timelineEvents, {
    ...buildV2TimelineEvent({
      account,
      kind: "playback_completed",
      label: "Playback concluido",
      detail: `Segmento concluido no dia ${segment.endDay}.`,
      portfolioValueAfter: findSnapshotEquity(snapshots, account.id, segment.endDay),
      createdAt,
      metadata: { segmentId: segment.id },
    }),
    id: `event-${segment.id}-playback-completed`,
  });
}

function hasPlaybackCompletedEvent(
  timelineEvents: ProjectState["timelineEvents"],
  segment: MarketSegment,
): boolean {
  return timelineEvents.some(
    (event) =>
      event.kind === "playback_completed" &&
      event.accountId === segment.accountId &&
      event.simulationId === segment.simulationId &&
      event.metadata.segmentId === segment.id,
  );
}

function mergeAccountScopedItems<T extends { accountId: string | null; simulationId: string }>(
  existing: T[],
  replacements: T[],
  account: SimulatedAccount,
): T[] {
  return [
    ...existing.filter(
      (item) => item.accountId !== account.id || item.simulationId !== account.simulationId,
    ),
    ...replacements,
  ];
}

function filterAccountScopedItems<T extends { accountId: string | null; simulationId: string }>(
  items: T[],
  account: SimulatedAccount,
): T[] {
  return items.filter(
    (item) =>
      item.accountId === account.id && item.simulationId === account.simulationId,
  );
}

function mergeHistoricalTimelineEvents(
  existing: TimelineEvent[],
  replacements: TimelineEvent[],
  account: SimulatedAccount,
): TimelineEvent[] {
  const preserved = existing.filter((event) => {
    const belongsToTargetAccount =
      event.simulationId === account.simulationId && event.accountId === account.id;
    const isTargetSimulationAssumption =
      event.simulationId === account.simulationId && event.kind === "assumptions_changed";
    return !belongsToTargetAccount && !isTargetSimulationAssumption;
  });
  const merged = new Map<string, TimelineEvent>();

  for (const event of [...preserved, ...replacements]) {
    merged.set(event.id, event);
  }

  return [...merged.values()];
}

function findActiveMarketSegment(
  account: SimulatedAccount,
  segments: ProjectState["marketSegments"],
): MarketSegment | null {
  return (
    segments
      .filter(
        (segment) =>
          segment.accountId === account.id &&
          segment.simulationId === account.simulationId &&
          segment.status !== "completed" &&
          segment.revealedThroughDay < segment.endDay,
      )
      .sort((left, right) => right.startDay - left.startDay)[0] ?? null
  );
}

/**
 * Segmento que contem o dia atual da conta, independente de ainda poder ser
 * revelado ou nao. Ao contrario de `findActiveMarketSegment` (usado pelos
 * controles de playback), este helper nao exclui segmentos concluidos: o
 * indicador de dia da simulacao precisa continuar mostrando o total e a
 * barra de progresso do ultimo segmento mesmo depois que ele termina, ou no
 * intervalo entre a conclusao de um segmento e a geracao do proximo.
 */
export function findSegmentContainingDay(
  segments: MarketSegment[],
  accountId: string,
  simulationId: string,
  currentDay: number,
): MarketSegment | null {
  return (
    segments
      .filter(
        (segment) =>
          segment.accountId === accountId &&
          segment.simulationId === simulationId &&
          segment.startDay <= currentDay,
      )
      .sort((left, right) => right.startDay - left.startDay || right.endDay - left.endDay)[0] ??
    null
  );
}

function buildInitialMarketPrices(
  account: SimulatedAccount,
  candles: ProjectState["marketCandles"],
): Record<string, number> {
  return Object.fromEntries(
    ASSET_CATALOG.map((asset) => [
      asset.ticker,
      findLatestConfirmedClose(account, candles, asset.ticker) ??
        account.positions.find((position) => position.ticker === asset.ticker)?.lastPrice ??
        asset.syntheticPrice,
    ]),
  );
}

function buildConfirmedPricesForAccount(
  account: SimulatedAccount,
  candles: ProjectState["marketCandles"],
): Record<string, number> {
  return Object.fromEntries(
    ASSET_CATALOG.map((asset) => [
      asset.ticker,
      findLatestConfirmedClose(account, candles, asset.ticker) ??
        account.positions.find((position) => position.ticker === asset.ticker)?.lastPrice ??
        asset.syntheticPrice,
    ]),
  );
}

function findLatestConfirmedClose(
  account: SimulatedAccount,
  candles: ProjectState["marketCandles"],
  ticker: string,
): number | null {
  return (
    candles
      .filter(
        (candle) =>
          candle.accountId === account.id &&
          candle.simulationId === account.simulationId &&
          candle.ticker === ticker &&
          candle.day <= account.currentDay,
      )
      .sort((left, right) => right.day - left.day)[0]?.close ?? null
  );
}

function findSnapshotEquity(
  snapshots: ProjectState["dailyAccountSnapshots"],
  accountId: string,
  day: number,
): number | null {
  return snapshots.find((snapshot) => snapshot.accountId === accountId && snapshot.day === day)
    ?.equity ?? null;
}

function buildV2TimelineEvent({
  account,
  kind,
  label,
  detail,
  portfolioValueAfter,
  createdAt,
  metadata,
}: {
  account: SimulatedAccount;
  kind: TimelineEvent["kind"];
  label: string;
  detail: string;
  portfolioValueAfter: number | null;
  createdAt: string;
  metadata: TimelineEvent["metadata"];
}): TimelineEvent {
  return {
    id: createLocalId("event"),
    simulationId: account.simulationId,
    accountId: account.id,
    day: account.currentDay,
    kind,
    label,
    detail,
    cashImpact: 0,
    portfolioValueAfter,
    createdAt,
    metadata,
  };
}

function buildPlaybackStatus(segment: MarketSegment | null): MarketSegmentStatus | "none" {
  return segment?.status ?? "none";
}

export const PLAYBACK_DAYS_PER_CYCLE = { 1: 1, 2: 2, 5: 5, 10: 10 } as const;
export const PLAYBACK_CYCLE_MS = 900;

function getOrderTicketPrice({
  account,
  ticker,
  candles,
  assets = ASSET_CATALOG,
}: {
  account: SimulatedAccount | null;
  ticker: string;
  candles: ProjectState["marketCandles"];
  assets?: readonly Readonly<CatalogAsset>[];
}): number {
  const asset = assets.find((item) => item.ticker === ticker.trim().toUpperCase());
  if (!asset) {
    return 0;
  }

  return account ? findLatestConfirmedClose(account, candles, ticker) ?? asset.syntheticPrice : asset.syntheticPrice;
}

function setSegmentStatus(
  segments: ProjectState["marketSegments"],
  segment: MarketSegment,
  status: MarketSegmentStatus,
  updatedAt: string,
): ProjectState["marketSegments"] {
  return replaceSegment(segments, { ...segment, status, updatedAt });
}

export async function persistPortfolioChange(
  simulation: Simulation,
  portfolio: Portfolio,
  { saveSimulationWithPortfolios }: SaveSimulationWithPortfoliosApi,
): Promise<void> {
  await saveSimulationWithPortfolios(simulation, [portfolio]);
}

export async function persistTradeThesisChange(
  thesis: TradeThesis,
  { saveTradeThesis }: SaveTradeThesisApi,
): Promise<void> {
  await saveTradeThesis(thesis);
}

export function buildMonteCarloViewModelForPortfolio(
  simulation: Simulation,
  portfolio: Portfolio,
  parameters = buildMonteCarloParametersForSimulation(simulation),
) {
  const simulationPortfolio = buildPayoffPortfolio(portfolio);
  const result = runMonteCarloSimulation({
    portfolio: simulationPortfolio,
    initialPrice: simulation.baseAsset.initialPrice,
    durationDays: parameters.durationDays,
    driftAnnual: parameters.driftAnnual,
    volatilityAnnual: parameters.volatilityAnnual,
    riskFreeRate: simulation.riskFreeRate,
    simulationCount: parameters.simulationCount,
    seed: parameters.seed,
  });
  const summary = buildMonteCarloSummary({
    simulationCount: parameters.simulationCount,
    runs: result.runs,
  });

  return buildMonteCarloViewModel({
    summary,
    parameters,
  });
}

export function buildMonteCarloParametersForSimulation(
  simulation: Simulation,
): MonteCarloParametersViewModel {
  const selectedScenario = buildEffectiveScenarioForSimulation(simulation);

  return buildMonteCarloDefaults({
    durationDays: selectedScenario.durationDays,
    driftAnnual: selectedScenario.driftAnnual,
    volatilityAnnual: selectedScenario.volatilityAnnual,
  });
}

export function buildEffectiveScenarioForSimulation(simulation: Simulation) {
  const selectedScenario = findScenarioForSimulation(simulation);

  return {
    ...selectedScenario,
    durationDays: normalizeSimulationDuration(
      simulation.durationDays,
      selectedScenario.durationDays,
    ),
  };
}

export function upsertTradeThesis(
  tradeTheses: TradeThesis[],
  thesis: TradeThesis,
): TradeThesis[] {
  const hasExistingThesis = tradeTheses.some((item) => item.id === thesis.id);

  if (!hasExistingThesis) {
    return [...tradeTheses, thesis];
  }

  return tradeTheses.map((item) => (item.id === thesis.id ? thesis : item));
}

export function setSimulationPortfolioIds(
  simulation: Simulation,
  nextPortfoliosForSimulation: Portfolio[],
): Simulation {
  return {
    ...simulation,
    portfolioIds: nextPortfoliosForSimulation
      .filter((portfolio) => portfolio.simulationId === simulation.id)
      .map((portfolio) => portfolio.id),
  };
}

export function linkJournalEntryToSimulation(
  simulation: Simulation,
  journalEntryId: string,
  updatedAt: string,
): Simulation {
  return {
    ...simulation,
    updatedAt,
    journalEntryIds: [
      ...simulation.journalEntryIds.filter((entryId) => entryId !== journalEntryId),
      journalEntryId,
    ],
  };
}

export function findFirstPortfolioIdForSimulation(
  portfolios: Portfolio[],
  simulationId: string,
): string | null {
  return portfolios.find((portfolio) => portfolio.simulationId === simulationId)?.id ?? null;
}

export function buildPersistenceErrorMessage(
  action: "carregar" | "salvar",
  error: unknown,
): string {
  const actionLabel = action === "carregar" ? "carregar os dados salvos" : "salvar os dados";
  const message = error instanceof Error ? `: ${error.message}` : ".";

  return `Nao foi possivel ${actionLabel} no navegador${message}`;
}

export function enqueuePersistenceWrite(
  queue: PersistenceQueue,
  isPersistedBaselineUncertain: PersistenceBaselineRef,
  write: () => Promise<void>,
  onError: (error: unknown) => void,
): Promise<void> {
  const writeAfterPending = queue.current.then(write, write);

  queue.current = writeAfterPending.catch((error) => {
    isPersistedBaselineUncertain.current = true;
    onError(error);
  });

  return writeAfterPending;
}

export function enqueueProjectReplacementUnlessV2CommitPending(
  project: ProjectState,
  blockIfV2CommitPending: () => boolean,
  enqueue: (project: ProjectState) => void,
): boolean {
  if (blockIfV2CommitPending()) {
    return false;
  }

  enqueue(project);
  return true;
}

export async function runWithV2CommitPending<T>(
  setV2CommitPending: (isPending: boolean) => void,
  commit: () => Promise<T>,
): Promise<T> {
  setV2CommitPending(true);
  try {
    return await commit();
  } finally {
    setV2CommitPending(false);
  }
}

export async function persistBeforeApplying<T>(
  value: T,
  persist: (value: T) => Promise<void>,
  apply: (value: T) => void,
): Promise<void> {
  await persist(value);
  apply(value);
}

export async function persistV2ProjectTransition(
  previous: ProjectState,
  next: ProjectState,
  isPersistedBaselineUncertain: PersistenceBaselineRef,
  {
    enqueue,
    updateStoredProjectState: update,
    replaceStoredProjectState: replace,
  }: {
    enqueue: (write: () => Promise<void>) => Promise<void>;
    updateStoredProjectState: (previous: ProjectState, next: ProjectState) => Promise<void>;
    replaceStoredProjectState: (project: ProjectState) => Promise<void>;
  },
  apply: (next: ProjectState) => void,
): Promise<void> {
  await persistBeforeApplying(
    next,
    (nextProject) => enqueue(async () => {
      if (isPersistedBaselineUncertain.current) {
        await replaceProjectStateAndRestorePersistenceBaseline(
          nextProject,
          isPersistedBaselineUncertain,
          { replaceStoredProjectState: replace },
        );
        return;
      }

      await update(previous, nextProject);
    }),
    apply,
  );
}

export async function persistAssumptionChangeTransition(
  previous: ProjectState,
  result: ApplyAssumptionChangeResult,
  isPersistedBaselineUncertain: PersistenceBaselineRef,
  {
    setV2CommitPending,
    enqueue,
    updateStoredProjectState,
    replaceStoredProjectState,
  }: {
    setV2CommitPending: (isPending: boolean) => void;
    enqueue: (write: () => Promise<void>) => Promise<void>;
    updateStoredProjectState: (previous: ProjectState, next: ProjectState) => Promise<void>;
    replaceStoredProjectState: (project: ProjectState) => Promise<void>;
  },
  apply: (next: ProjectState) => void,
): Promise<void> {
  const next: ProjectState = {
    ...previous,
    simulations: previous.simulations.map((simulation) =>
      simulation.id === result.simulation.id ? result.simulation : simulation,
    ),
    assumptionRevisions: result.assumptionRevisions,
    pendingOrders: result.pendingOrders,
    timelineEvents: result.timelineEvents,
    marketSegments: result.marketSegments,
    marketCandles: result.marketCandles,
    optionQuotes: result.optionQuotes,
  };

  await runWithV2CommitPending(setV2CommitPending, () =>
    persistV2ProjectTransition(
      previous,
      next,
      isPersistedBaselineUncertain,
      {
        enqueue,
        updateStoredProjectState,
        replaceStoredProjectState,
      },
      apply,
    ),
  );
}

export function buildV2OperationalAnalysisParameters(): OperationalMonteCarloParameters {
  return buildOperationalMonteCarloDefaults();
}

interface V2OperationalAnalysisInputOptions {
  account: SimulatedAccount;
  optionContracts: ProjectState["optionContracts"];
  confirmedMarketCandles: ProjectState["marketCandles"];
  assets: readonly Readonly<CatalogAsset>[];
  riskFreeRate: number;
  assumptionRevisionId: string;
  parameters: OperationalMonteCarloParameters;
}

export const OPERATIONAL_ANALYSIS_PREPARATION_ERROR_MESSAGE =
  "Nao foi possivel preparar a analise. Verifique se todas as posicoes possuem contrato, ativo e preco confirmado validos.";

export function isV2OperationalAnalysisEnabled({
  isV2WorkspaceEnabled,
  v2WorkspaceTab,
  analysisMode,
  hasActiveAccount,
}: {
  isV2WorkspaceEnabled: boolean;
  v2WorkspaceTab: V2WorkspaceTab;
  analysisMode: V2OperationalAnalysisMode;
  hasActiveAccount: boolean;
}): boolean {
  return (
    isV2WorkspaceEnabled &&
    v2WorkspaceTab === "market" &&
    analysisMode === "risk" &&
    hasActiveAccount
  );
}

export interface V2OperationalAnalysisPreparation {
  panelInput: OperationalMonteCarloInput;
  workerInput: OperationalMonteCarloInput | null;
  fingerprint: string;
  errorMessage: string | null;
}

export function prepareV2OperationalAnalysis(
  options: V2OperationalAnalysisInputOptions,
): V2OperationalAnalysisPreparation {
  const panelInput = buildV2OperationalAnalysisPanelInput(options);
  const fingerprintPrefix = `${options.assumptionRevisionId}:`;
  if (panelInput.account.positions.length === 0) {
    return {
      panelInput,
      workerInput: null,
      fingerprint: `${fingerprintPrefix}operational-risk-empty`,
      errorMessage: null,
    };
  }

  const missingReferenceMessage = findOperationalAnalysisMissingReference(panelInput);
  if (missingReferenceMessage !== null) {
    return {
      panelInput,
      workerInput: null,
      fingerprint: `${fingerprintPrefix}operational-risk-invalid`,
      errorMessage: missingReferenceMessage,
    };
  }

  try {
    return {
      panelInput,
      workerInput: panelInput,
      fingerprint: `${fingerprintPrefix}${buildOperationalMonteCarloFingerprint(panelInput)}`,
      errorMessage: null,
    };
  } catch {
    return {
      panelInput,
      workerInput: null,
      fingerprint: `${fingerprintPrefix}operational-risk-invalid`,
      errorMessage: OPERATIONAL_ANALYSIS_PREPARATION_ERROR_MESSAGE,
    };
  }
}

export function buildV2OperationalAnalysisInput(
  options: V2OperationalAnalysisInputOptions,
): OperationalMonteCarloInput | null {
  if (options.account.positions.length === 0) {
    return null;
  }

  return buildV2OperationalAnalysisPanelInput(options);
}

function buildV2OperationalAnalysisPanelInput({
  account,
  optionContracts,
  confirmedMarketCandles,
  assets,
  riskFreeRate,
  parameters,
}: V2OperationalAnalysisInputOptions): OperationalMonteCarloInput {
  const referencedContractIds = new Set(
    account.positions.flatMap((position) =>
      (position.assetClass === "call" || position.assetClass === "put") &&
      position.optionContractId
        ? [position.optionContractId]
        : [],
    ),
  );

  return {
    account,
    contracts: optionContracts.filter(
      (contract) =>
        contract.accountId === account.id &&
        contract.simulationId === account.simulationId &&
        referencedContractIds.has(contract.id),
    ),
    assets: assets.map((asset) => ({ ...asset })),
    initialPrices: buildOperationalMonteCarloPricesForAccount(
      account,
      confirmedMarketCandles,
      assets,
    ),
    riskFreeRate,
    parameters,
  };
}

function buildOperationalMonteCarloPricesForAccount(
  account: SimulatedAccount,
  candles: ProjectState["marketCandles"],
  assets: readonly Readonly<CatalogAsset>[],
): Record<string, number> {
  return Object.fromEntries(
    assets.map((asset) => [
      asset.ticker,
      findLatestConfirmedClose(account, candles, asset.ticker) ?? asset.syntheticPrice,
    ]),
  );
}

function findOperationalAnalysisMissingReference(
  input: OperationalMonteCarloInput,
): string | null {
  const contractsById = new Map(input.contracts.map((contract) => [contract.id, contract]));
  const catalogTickers = new Set(input.assets.map((asset) => asset.ticker));

  for (const position of input.account.positions) {
    if (position.assetClass === "call" || position.assetClass === "put") {
      const contractId = position.optionContractId;
      const contract = contractId ? contractsById.get(contractId) : undefined;
      if (!contract) {
        const identifier = sanitizeOperationalAnalysisIdentifier(
          contractId ?? position.ticker,
        );
        return `Contrato ${identifier} nao foi encontrado. Revise ou remova a posicao de opcao e recalcule.`;
      }
      if (!catalogTickers.has(contract.underlyingTicker)) {
        const ticker = sanitizeOperationalAnalysisIdentifier(contract.underlyingTicker);
        return `Ativo ${ticker} nao foi encontrado no catalogo. Revise ou remova a posicao e recalcule.`;
      }
      continue;
    }

    if (!catalogTickers.has(position.ticker)) {
      const ticker = sanitizeOperationalAnalysisIdentifier(position.ticker);
      return `Ativo ${ticker} nao foi encontrado no catalogo. Revise ou remova a posicao e recalcule.`;
    }
  }

  return null;
}

function sanitizeOperationalAnalysisIdentifier(value: string): string {
  const normalized = value.normalize("NFKC").trim();
  const safePrefix = normalized.match(/^[A-Za-z0-9][A-Za-z0-9._:-]*/)?.[0];
  return safePrefix?.slice(0, 40) || "nao-informado";
}

export function hasV2OperationalAnalysisPendingOrders(
  account: SimulatedAccount,
  pendingOrders: ProjectState["pendingOrders"],
): boolean {
  return pendingOrders.some(
    (order) =>
      order.accountId === account.id &&
      order.simulationId === account.simulationId &&
      order.status === "pending",
  );
}

export interface AppProps {
  legacyV1Enabled?: boolean;
  reloadPage?: () => void;
}

export default function App({
  legacyV1Enabled = PRODUCT_FEATURES.legacyV1Enabled,
  reloadPage = () => window.location.reload(),
}: AppProps = {}) {
  return (
    <main className="app-shell">
      <AlphaWorkbench legacyV1Enabled={legacyV1Enabled} reloadPage={reloadPage} />
    </main>
  );
}

function AlphaWorkbench({ legacyV1Enabled, reloadPage }: Required<AppProps>) {
  const [simulations, setSimulations] = useState<Simulation[]>([initialSimulation]);
  const [portfolios, setPortfolios] = useState<Portfolio[]>([initialPortfolio]);
  const [runs, setRuns] = useState<SimulationRun[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [tradeTheses, setTradeTheses] = useState<TradeThesis[]>([initialTradeThesis]);
  const [simulatedAccounts, setSimulatedAccounts] = useState<ProjectState["simulatedAccounts"]>([]);
  const [simulatedOrders, setSimulatedOrders] = useState<ProjectState["simulatedOrders"]>([]);
  const [pendingOrders, setPendingOrders] = useState<ProjectState["pendingOrders"]>([]);
  const [timelineEvents, setTimelineEvents] = useState<ProjectState["timelineEvents"]>([]);
  const [accountCheckpoints, setAccountCheckpoints] =
    useState<ProjectState["accountCheckpoints"]>([]);
  const [marketSegments, setMarketSegments] = useState<ProjectState["marketSegments"]>([]);
  const [marketCandles, setMarketCandles] = useState<ProjectState["marketCandles"]>([]);
  const [dailyAccountSnapshots, setDailyAccountSnapshots] =
    useState<ProjectState["dailyAccountSnapshots"]>([]);
  const [optionContracts, setOptionContracts] = useState<ProjectState["optionContracts"]>([]);
  const [optionQuotes, setOptionQuotes] = useState<ProjectState["optionQuotes"]>([]);
  const [assumptionRevisions, setAssumptionRevisions] =
    useState<ProjectState["assumptionRevisions"]>([initialAssumptionRevision]);
  const [selectedSimulationId, setSelectedSimulationId] = useState(initialSimulation.id);
  const [selectedPortfolioId, setSelectedPortfolioId] = useState(initialPortfolio.id);
  const [activeTechnicalDetail, setActiveTechnicalDetail] =
    useState<TechnicalDetailId>("validation");
  const [projectMessage, setProjectMessage] = useState<string | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);
  const [isGuidedOnboardingOpen, setIsGuidedOnboardingOpen] = useState(false);
  const [shouldRestoreGuidedOnboardingFocus, setShouldRestoreGuidedOnboardingFocus] =
    useState(false);
  const [isPresetPickerOpen, setIsPresetPickerOpen] = useState(false);
  const [isV2WorkspaceRequested, setIsV2WorkspaceRequested] = useState(true);
  const isV2WorkspaceEnabled = resolveV2WorkspaceEnabled(
    isV2WorkspaceRequested,
    legacyV1Enabled,
  );
  const [v2WorkspaceTab, setV2WorkspaceTab] = useState<V2WorkspaceTab>("market");
  const [guideLocation, setGuideLocation] = useState<GuideLocation>({
    section: "overview",
    topicId: null,
  });
  const [guideReturnContext, setGuideReturnContext] =
    useState<GuideReturnContext | null>(null);
  const [hasGuideDraftChanges, setHasGuideDraftChanges] = useState(false);
  const [isApplyingGuideSettings, setIsApplyingGuideSettings] = useState(false);
  const [initialCapitalInput, setInitialCapitalInput] = useState("50000");
  const [initialAssetPriceInputs, setInitialAssetPriceInputs] = useState(() =>
    buildInitialAssetPriceInputs(initialSimulation),
  );
  const [selectedCatalogTicker, setSelectedCatalogTicker] = useState("PETR4");
  const [chartRange, setChartRange] = useState<ChartRangeValue>("all");
  const [orderKind, setOrderKind] = useState<SimulatedOrderKind>("market");
  const [orderSide, setOrderSide] = useState<SimulatedOrderSide>("buy");
  const [orderQuantity, setOrderQuantity] = useState("100");
  const [orderPrice, setOrderPrice] = useState(
    String(initialSimulation.baseAsset.initialPrice),
  );
  const [marketScenarioKind, setMarketScenarioKind] = useState<ScenarioKind>("calm_sideways");
  const [marketDurationDays, setMarketDurationDays] = useState("30");
  const [marketSeed, setMarketSeed] = useState(() => String(createDefaultMarketSeed()));
  const [marketPlaybackSpeed, setMarketPlaybackSpeed] = useState<1 | 2 | 5 | 10>(1);
  const [selectedMarketDay, setSelectedMarketDay] = useState(0);
  const [selectedMarketTicker, setSelectedMarketTicker] = useState("PETR4");
  const [marketTickerFollowsTicket, setMarketTickerFollowsTicket] = useState(true);
  const [checkpointName, setCheckpointName] = useState("Checkpoint operacional");
  const [optionUnderlyingTicker, setOptionUnderlyingTicker] = useState("PETR4");
  const [optionExpirationDay, setOptionExpirationDay] = useState<number | null>(null);
  const [optionMoneyness, setOptionMoneyness] = useState<OptionsMoneynessFilter>("all");
  const [optionStrike, setOptionStrike] = useState<OptionsStrikeFilter>("all");
  const [selectedOptionContractId, setSelectedOptionContractId] = useState<string | null>(null);
  const [optionOrderSide, setOptionOrderSide] = useState<SimulatedOrderSide>("buy");
  const [optionOrderQuantity, setOptionOrderQuantity] = useState("1");
  const [operationalAnalysisMode, setOperationalAnalysisMode] =
    useState<V2OperationalAnalysisMode>("market");
  const [operationalAnalysisParameters, setOperationalAnalysisParameters] =
    useState<OperationalMonteCarloParameters>(() => buildV2OperationalAnalysisParameters());
  const [monteCarloParameters, setMonteCarloParameters] =
    useState<MonteCarloParametersViewModel>(() =>
      buildMonteCarloParametersForSimulation(initialSimulation),
    );
  const persistenceQueue = useRef(Promise.resolve());
  const isCompleteResetPendingRef = useRef(false);
  const isPersistedBaselineUncertain = useRef(false);
  const isV2CommitPending = useRef(false);
  const restoredOperationalFocusKeysRef = useRef<Set<string>>(new Set());
  const projectGenerationRef = useRef(0);
  const guidedOnboardingReturnFocusRef = useRef<HTMLButtonElement>(null);
  const v2PlaybackCommandMachineRef = useRef<PlaybackCommandMachineState>(
    createPlaybackCommandMachineState(),
  );
  const [hasV2CommitPending, setHasV2CommitPending] = useState(false);
  const [isCompleteResetPending, setIsCompleteResetPending] = useState(false);
  const [projectGeneration, setProjectGeneration] = useState(0);
  const [v2PlaybackCommandMachine, setV2PlaybackCommandMachineState] =
    useState<PlaybackCommandMachineState>(v2PlaybackCommandMachineRef.current);
  const isGuideTransitionPending =
    v2WorkspaceTab === "guide" && (isApplyingGuideSettings || hasV2CommitPending);

  const confirmDiscardGuideDraft = useCallback(
    (beforeUnloadEvent?: BeforeUnloadEvent): boolean => {
      if (v2WorkspaceTab !== "guide") {
        return true;
      }

      if (isGuideTransitionPending) {
        if (beforeUnloadEvent) {
          beforeUnloadEvent.preventDefault();
          beforeUnloadEvent.returnValue = "";
        } else {
          setProjectMessage(V2_COMMIT_PENDING_MESSAGE);
        }
        return false;
      }

      if (!shouldConfirmGuideExit(hasGuideDraftChanges)) {
        return true;
      }

      if (beforeUnloadEvent) {
        beforeUnloadEvent.preventDefault();
        beforeUnloadEvent.returnValue = "";
        return false;
      }

      return window.confirm(
        "Descartar as alteracoes nao aplicadas do Guia e configuracoes?",
      );
    },
    [hasGuideDraftChanges, isGuideTransitionPending, v2WorkspaceTab],
  );

  useEffect(() => {
    if (!hasGuideDraftChanges) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      confirmDiscardGuideDraft(event);
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [confirmDiscardGuideDraft, hasGuideDraftChanges]);

  const queuePersistenceWrite = (write: () => Promise<void>) => {
    if (isCompleteResetPendingRef.current) {
      const blockedWrite = Promise.reject(
        new Error("A limpeza dos dados locais está em andamento."),
      );
      void blockedWrite.catch(() => {});
      return blockedWrite;
    }

    return enqueuePersistenceWrite(
      persistenceQueue,
      isPersistedBaselineUncertain,
      write,
      (error) => {
        setProjectMessage(buildPersistenceErrorMessage("salvar", error));
      },
    );
  };

  const setV2CommitPending = (isPending: boolean) => {
    isV2CommitPending.current = isPending;
    setHasV2CommitPending(isPending);
  };

  const setV2PlaybackCommandMachine = (next: PlaybackCommandMachineState) => {
    v2PlaybackCommandMachineRef.current = next;
    setV2PlaybackCommandMachineState(next);
  };

  const updateV2PlaybackCommandMachine = (
    update: (current: PlaybackCommandMachineState) => PlaybackCommandMachineState,
  ) => {
    setV2PlaybackCommandMachine(update(v2PlaybackCommandMachineRef.current));
  };

  const advanceV2ProjectGeneration = () => {
    const nextGeneration = projectGenerationRef.current + 1;
    projectGenerationRef.current = nextGeneration;
    setProjectGeneration(nextGeneration);
    updateV2PlaybackCommandMachine((current) =>
      invalidatePlaybackCommandProject(current, nextGeneration),
    );
  };

  const blockIfV2CommitPending = () => {
    if (isCompleteResetPendingRef.current) {
      setProjectMessage("A limpeza dos dados locais está em andamento.");
      return true;
    }

    if (!isV2CommitPending.current) {
      return false;
    }

    setProjectMessage(V2_COMMIT_PENDING_MESSAGE);
    return true;
  };

  const queueProjectReplacement = (nextProjectState: ProjectState) =>
    enqueueProjectReplacementUnlessV2CommitPending(
      nextProjectState,
      blockIfV2CommitPending,
      (project) => {
        queuePersistenceWrite(() =>
          replaceProjectStateAndRestorePersistenceBaseline(
            project,
            isPersistedBaselineUncertain,
            { replaceStoredProjectState },
          ),
        );
      },
    );

  useEffect(() => {
    let isActive = true;

    async function loadFromBrowserStorage() {
      await coordinateProjectHydration(
        () =>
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
        isPersistedBaselineUncertain,
        {
          apply: (persisted) => {
            if (!isActive) {
              return;
            }

            advanceV2ProjectGeneration();
            setSimulations(persisted.simulations);
            setPortfolios(persisted.portfolios);
            setRuns(persisted.runs);
            setJournalEntries(persisted.journalEntries);
            setTradeTheses(persisted.tradeTheses);
            setSimulatedAccounts(persisted.simulatedAccounts);
            setSimulatedOrders(persisted.simulatedOrders);
            setPendingOrders(persisted.pendingOrders);
            setTimelineEvents(persisted.timelineEvents);
            setAccountCheckpoints(persisted.accountCheckpoints);
            setMarketSegments(persisted.marketSegments);
            setMarketCandles(persisted.marketCandles);
            setDailyAccountSnapshots(persisted.dailyAccountSnapshots);
            setOptionContracts(persisted.optionContracts);
            setOptionQuotes(persisted.optionQuotes);
            setAssumptionRevisions(persisted.assumptionRevisions);
            setSelectedSimulationId(persisted.simulations[0]?.id ?? initialSimulation.id);
            setSelectedPortfolioId(
              findFirstPortfolioIdForSimulation(
                persisted.portfolios,
                persisted.simulations[0]?.id ?? initialSimulation.id,
              ) ?? initialPortfolio.id,
            );
            setProjectMessage(null);
          },
          onError: (error) => {
            if (isActive) {
              setProjectMessage(buildPersistenceErrorMessage("carregar", error));
            }
          },
        },
      );

      if (isActive) {
        setIsGuidedOnboardingOpen(
          shouldAutoOpenGuidedOnboarding(resolveBrowserOnboardingPreferenceStorage()),
        );
        setIsHydrating(false);
      }
    }

    void loadFromBrowserStorage();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (isGuidedOnboardingOpen || !shouldRestoreGuidedOnboardingFocus) return;
    guidedOnboardingReturnFocusRef.current?.focus();
    setShouldRestoreGuidedOnboardingFocus(false);
  }, [isGuidedOnboardingOpen, shouldRestoreGuidedOnboardingFocus]);

  const simulation =
    simulations.find((item) => item.id === selectedSimulationId) ?? simulations[0];
  const simulationPortfolios = useMemo(
    () => portfolios.filter((item) => item.simulationId === simulation.id),
    [portfolios, simulation.id],
  );
  const portfolio =
    simulationPortfolios.find((item) => item.id === selectedPortfolioId) ??
    simulationPortfolios[0] ??
    null;
  const activeTradeThesis =
    tradeTheses.find((item) => item.simulationId === simulation.id) ??
    createDefaultTradeThesis(simulation);
  const activeAccount =
    simulatedAccounts.find((account) => account.simulationId === simulation.id) ?? null;
  useEffect(() => {
    if (!isHydrating && !activeAccount) {
      setInitialAssetPriceInputs(buildInitialAssetPriceInputs(simulation));
    }
  }, [activeAccount, isHydrating, projectGeneration, simulation.id]);
  const activeAssumptionRevision = useMemo(
    () =>
      resolveSimulationAssumptionRevision(
        assumptionRevisions,
        simulation.id,
        (activeAccount?.currentDay ?? 0) + 1,
      ),
    [activeAccount?.currentDay, assumptionRevisions, simulation.id],
  );
  const confirmedDayAssumptionRevision = useMemo(
    () =>
      resolveSimulationAssumptionRevision(
        assumptionRevisions,
        simulation.id,
        activeAccount?.currentDay ?? 0,
      ),
    [activeAccount?.currentDay, assumptionRevisions, simulation.id],
  );
  const initialSimulationAssumptionRevision = useMemo(
    () => resolveSimulationAssumptionRevision(assumptionRevisions, simulation.id, 0),
    [assumptionRevisions, simulation.id],
  );
  const simulationInitialAssetPrices = useMemo(
    () => resolveSimulationInitialAssetPrices(simulation),
    [simulation],
  );
  const activeAssumptionAssets = useMemo(
    () =>
      materializeCatalogInitialPrices(
        materializeAssumptionAssets(ASSET_CATALOG, activeAssumptionRevision),
        simulationInitialAssetPrices,
      ),
    [activeAssumptionRevision, simulationInitialAssetPrices],
  );
  const confirmedDayAssumptionAssets = useMemo(
    () =>
      materializeCatalogInitialPrices(
        materializeAssumptionAssets(ASSET_CATALOG, confirmedDayAssumptionRevision),
        simulationInitialAssetPrices,
      ),
    [confirmedDayAssumptionRevision, simulationInitialAssetPrices],
  );
  const simulationSettingsViewModel = useMemo(
    () =>
      buildSimulationSettingsViewModel({
        simulation,
        account: activeAccount,
        initialRevision: initialSimulationAssumptionRevision,
        currentRevision: activeAssumptionRevision,
        orders: simulatedOrders,
        pendingOrders,
        optionContracts,
        marketSegments,
        chartTicker: selectedMarketTicker,
        ticketTicker: selectedCatalogTicker,
      }),
    [
      activeAccount,
      activeAssumptionRevision,
      initialSimulationAssumptionRevision,
      marketSegments,
      optionContracts,
      pendingOrders,
      selectedCatalogTicker,
      selectedMarketTicker,
      simulatedOrders,
      simulation,
    ],
  );
  const activeTimelineEvents = useMemo(
    () => timelineEvents.filter((event) => event.simulationId === simulation.id),
    [simulation.id, timelineEvents],
  );
  const activeCheckpoints = useMemo(
    () => accountCheckpoints.filter((checkpoint) => checkpoint.simulationId === simulation.id),
    [accountCheckpoints, simulation.id],
  );
  const selectedAsset = findV2MaterializedAsset(activeAssumptionAssets, selectedCatalogTicker);
  const activeMarketSegment = activeAccount ? findActiveMarketSegment(activeAccount, marketSegments) : null;
  const currentDaySegment = activeAccount
    ? findSegmentContainingDay(
        marketSegments,
        activeAccount.id,
        activeAccount.simulationId,
        activeAccount.currentDay,
      )
    : null;
  const optionQuoteSeed = activeAccount ? (activeMarketSegment?.seed ?? marketSegments
    .filter((segment) => segment.accountId === activeAccount.id && segment.startDay <= activeAccount.currentDay)
    .sort((left, right) => right.endDay - left.endDay)[0]?.seed ?? 0) : 0;
  const playbackStatus = buildPlaybackStatus(activeMarketSegment);
  const orderTicketPrice = getOrderTicketPrice({
    account: activeAccount,
    ticker: selectedCatalogTicker,
    candles: marketCandles,
    assets: activeAssumptionAssets,
  });
  useEffect(() => {
    if (activeAccount && orderKind === "market") {
      setOrderPrice(String(orderTicketPrice));
    }
  }, [activeAccount, orderKind, orderTicketPrice]);
  const accountViewModel = activeAccount
    ? buildOperationalAccountViewModel(activeAccount)
    : null;
  const timelineViewModel = useMemo(
    () => buildOperationalTimelineViewModel(activeTimelineEvents),
    [activeTimelineEvents],
  );
  const pendingOrdersViewModel = useMemo(
    () =>
      activeAccount
        ? buildPendingOrdersViewModel({
            accountId: activeAccount.id,
            simulationId: activeAccount.simulationId,
            pendingOrders,
          })
        : { orders: [] },
    [activeAccount, pendingOrders],
  );
  const operationalPayoffAnalysis = useMemo(
    () =>
      activeAccount
        ? buildOperationalPayoffAnalysis({
            account: activeAccount,
            selectedTicker: selectedCatalogTicker,
            referencePrice: orderTicketPrice,
          })
        : null,
    [activeAccount, orderTicketPrice, selectedCatalogTicker],
  );
  const activeOptionContracts = useMemo(() => activeAccount ? optionContracts.filter((contract) =>
    contract.accountId === activeAccount.id && contract.simulationId === activeAccount.simulationId) : [],
    [activeAccount, optionContracts]);
  const simulationHistoryViewModel = useMemo(
    () =>
      operationalAnalysisMode === "history"
        ? buildSimulationHistoryViewModel({
            account: activeAccount,
            events: activeTimelineEvents,
            contracts: activeOptionContracts,
          })
        : EMPTY_SIMULATION_HISTORY_VIEW_MODEL,
    [activeAccount, activeOptionContracts, activeTimelineEvents, operationalAnalysisMode],
  );
  const optionExpirationDays = useMemo(() => [...new Set(activeOptionContracts
    .filter((contract) => contract.underlyingTicker === optionUnderlyingTicker &&
      (!activeAccount || contract.expirationDay >= activeAccount.currentDay))
    .map((contract) => contract.expirationDay))].sort((left, right) => left - right),
    [activeAccount, activeOptionContracts, optionUnderlyingTicker]);
  const effectiveOptionExpirationDay = optionExpirationDay !== null && optionExpirationDays.includes(optionExpirationDay)
    ? optionExpirationDay : optionExpirationDays[0] ?? null;
  const optionsMarketViewModel = useMemo(() => activeAccount && effectiveOptionExpirationDay !== null
    ? buildOptionsMarketViewModel({ account: activeAccount, accountId: activeAccount.id,
      simulationId: activeAccount.simulationId, underlyingTicker: optionUnderlyingTicker,
      expirationDay: effectiveOptionExpirationDay, contracts: optionContracts, quotes: optionQuotes,
      pendingOrders })
    : null, [activeAccount, effectiveOptionExpirationDay, optionContracts, optionQuotes, optionUnderlyingTicker, pendingOrders]);
  const selectedOptionContract = activeOptionContracts.find((contract) => contract.id === selectedOptionContractId) ?? null;
  const selectedOptionQuote = selectedOptionContract && activeAccount
    ? optionQuotes.find((quote) => quote.contractId === selectedOptionContract.id && quote.day === activeAccount.currentDay) ?? null
    : null;
  const projectedOptionCoverage = useMemo(() => {
    const quantity = Number(optionOrderQuantity);
    if (!activeAccount || !selectedOptionContract || !selectedOptionQuote) return null;
    try {
      return projectOptionOrderCoverage({ account: activeAccount, pendingOrders, contract: selectedOptionContract,
        quote: selectedOptionQuote, contracts: activeOptionContracts, side: optionOrderSide, quantity });
    } catch { return null; }
  }, [activeAccount, activeOptionContracts, optionOrderQuantity, optionOrderSide, pendingOrders,
    selectedOptionContract, selectedOptionQuote]);
  const operationalMarketViewModel = useMemo(
    () =>
      activeAccount
        ? buildOperationalMarketViewModel({
            account: activeAccount,
            segments: marketSegments,
            candles: marketCandles,
            snapshots: dailyAccountSnapshots,
            events: activeTimelineEvents,
            optionContracts,
            selectedTicker: selectedMarketTicker,
            selectedDay: selectedMarketDay,
            catalogTickers: ASSET_CATALOG.map((asset) => asset.ticker),
            simulationCreatedAt: simulation.createdAt,
          })
        : null,
    [
      activeAccount,
      activeTimelineEvents,
      dailyAccountSnapshots,
      marketCandles,
      marketSegments,
      optionContracts,
      selectedMarketDay,
      selectedMarketTicker,
      simulation.createdAt,
    ],
  );
  const confirmedMarketCandles = useMemo(
    () =>
      activeAccount
        ? collectConfirmedCandles(activeAccount, marketSegments, marketCandles)
        : [],
    [activeAccount, marketCandles, marketSegments],
  );
  const tickerRibbonItems = useMemo(
    () => buildTickerRibbonItems(activeAssumptionAssets, confirmedMarketCandles),
    [activeAssumptionAssets, confirmedMarketCandles],
  );
  const watchlistRows = useMemo(
    () => buildWatchlistRows(activeAssumptionAssets, confirmedMarketCandles),
    [activeAssumptionAssets, confirmedMarketCandles],
  );
  const assetQuoteBoard = useMemo(
    () =>
      selectedAsset ? buildAssetQuoteBoard(selectedAsset, confirmedMarketCandles) : null,
    [confirmedMarketCandles, selectedAsset],
  );
  const activeAccountEquity = activeAccount ? calculateAccountEquity(activeAccount) : 0;
  const activeAccountSnapshots = useMemo(
    () =>
      activeAccount
        ? dailyAccountSnapshots
            .filter(
              (snapshot) =>
                snapshot.accountId === activeAccount.id &&
                snapshot.simulationId === activeAccount.simulationId,
            )
            .sort((first, second) => first.day - second.day)
        : [],
    [activeAccount, dailyAccountSnapshots],
  );
  const dayResultViewModel = useMemo(() => {
    if (!activeAccount) {
      return buildDayResult(0, null);
    }
    const previousSnapshot = [...activeAccountSnapshots]
      .reverse()
      .find((snapshot) => snapshot.day < activeAccount.currentDay);
    return buildDayResult(activeAccountEquity, previousSnapshot ? previousSnapshot.equity : null);
  }, [activeAccount, activeAccountEquity, activeAccountSnapshots]);
  const performanceCards = useMemo(
    () =>
      activeAccount
        ? buildPerformanceCards({
            initialCapital: activeAccount.initialCapital,
            equity: activeAccountEquity,
            equityHistory: activeAccountSnapshots.map((snapshot) => snapshot.equity),
          })
        : [],
    [activeAccount, activeAccountEquity, activeAccountSnapshots],
  );
  const openOrdersCount = useMemo(
    () => pendingOrdersViewModel.orders.filter((order) => order.canCancel).length,
    [pendingOrdersViewModel],
  );
  const positionsValueLabel = activeAccount
    ? formatCurrency(activeAccountEquity - activeAccount.cashBalance)
    : formatCurrency(0);
  const windowedMarketViewModel = useMemo(
    () =>
      operationalMarketViewModel
        ? limitOperationalMarketViewModelToRecentDays(operationalMarketViewModel, chartRange)
        : null,
    [chartRange, operationalMarketViewModel],
  );
  const optionUnderlyingQuoteBoard = useMemo(() => {
    return buildV2OptionUnderlyingQuoteBoard(
      activeAssumptionAssets,
      optionUnderlyingTicker,
      confirmedMarketCandles,
    );
  }, [activeAssumptionAssets, confirmedMarketCandles, optionUnderlyingTicker]);
  const checkpointSummaries = useMemo(
    () =>
      activeCheckpoints.map((checkpoint) => ({
        id: checkpoint.id,
        name: checkpoint.name,
        day: checkpoint.day,
        equity: checkpoint.equity,
        cashBalance: checkpoint.cashBalance,
      })),
    [activeCheckpoints],
  );
  const operationalAnalysisPreparation = useMemo(
    () =>
      activeAccount
        ? prepareV2OperationalAnalysis({
            account: activeAccount,
            optionContracts: activeOptionContracts,
            confirmedMarketCandles,
            assets: activeAssumptionAssets,
            riskFreeRate: activeAssumptionRevision.riskFreeRate,
            assumptionRevisionId: activeAssumptionRevision.id,
            parameters: operationalAnalysisParameters,
          })
        : null,
    [
      activeAccount,
      activeAssumptionAssets,
      activeAssumptionRevision.id,
      activeAssumptionRevision.riskFreeRate,
      activeOptionContracts,
      confirmedMarketCandles,
      operationalAnalysisParameters,
    ],
  );
  const operationalAnalysisPanelInput =
    operationalAnalysisPreparation?.panelInput ?? null;
  const hasOperationalAnalysisPendingOrders = useMemo(
    () =>
      activeAccount
        ? hasV2OperationalAnalysisPendingOrders(activeAccount, pendingOrders)
        : false,
    [activeAccount, pendingOrders],
  );
  const operationalMonteCarlo = useOperationalMonteCarlo({
    enabled: isV2OperationalAnalysisEnabled({
      isV2WorkspaceEnabled,
      v2WorkspaceTab,
      analysisMode: operationalAnalysisMode,
      hasActiveAccount: activeAccount !== null,
    }),
    fingerprint:
      operationalAnalysisPreparation?.fingerprint ?? "operational-risk-empty",
    input: operationalAnalysisPreparation?.workerInput ?? null,
    preparationError: operationalAnalysisPreparation?.errorMessage ?? null,
  });
  const payoffPortfolio = portfolio ? buildPayoffPortfolio(portfolio) : null;
  const validationResult = useMemo(
    () =>
      payoffPortfolio
        ? validateOperation({
            thesis: activeTradeThesis,
            portfolio: payoffPortfolio,
            currentPrice: simulation.baseAsset.initialPrice,
          })
        : null,
    [activeTradeThesis, payoffPortfolio, simulation.baseAsset.initialPrice],
  );
  const invalidOptionLegCount = portfolio ? countInvalidOptionLegs(portfolio) : 0;
  const priceRange = useMemo(
    () => buildPayoffPriceRange(simulation.baseAsset.initialPrice),
    [simulation.baseAsset.initialPrice],
  );
  const comparablePortfolios = useMemo(
    () => simulationPortfolios.map((item) => buildPayoffPortfolio(item)),
    [simulationPortfolios],
  );
  const comparisonRows = useMemo(
    () => comparePortfolios(comparablePortfolios, simulation.baseAsset.initialPrice, priceRange),
    [comparablePortfolios, priceRange, simulation.baseAsset.initialPrice],
  );
  const comparisonPayoffSeries = useMemo(
    () =>
      new Map(
        comparablePortfolios.map((item) => [
          item.id,
          calculatePortfolioPayoffSeries(item, priceRange),
        ]),
      ),
    [comparablePortfolios, priceRange],
  );
  const effectiveScenario = useMemo(
    () => buildEffectiveScenarioForSimulation(simulation),
    [simulation],
  );
  const temporalRun = useMemo(
    () =>
      portfolio
        ? buildTemporalRunViewModel(
            simulation,
            portfolio,
            effectiveScenario,
            activeAssumptionRevision,
          )
        : null,
    [activeAssumptionRevision, effectiveScenario, portfolio, simulation],
  );
  const initialAssetQuantity = useMemo(
    () =>
      portfolio?.legs
        .filter((leg) => leg.assetClass === "stock" || leg.assetClass === "etf")
        .reduce(
          (total, leg) => total + (leg.side === "buy" ? leg.quantity : -leg.quantity),
          0,
        ) ?? 0,
    [portfolio],
  );
  const studyViewModel = useMemo(
    () =>
      simulation && portfolio && activeTradeThesis && temporalRun
        ? buildStudyViewModel({
            simulation,
            portfolio,
            thesis: activeTradeThesis,
            temporalRun,
            initialAssetQuantity,
          })
        : null,
    [activeTradeThesis, initialAssetQuantity, portfolio, simulation, temporalRun],
  );
  const simplifiedWorkspace = useMemo(
    () =>
      simulation && portfolio && studyViewModel && temporalRun
        ? buildSimplifiedWorkspaceViewModel({
            simulation,
            portfolio,
            study: studyViewModel,
            temporalRun,
          })
        : null,
    [portfolio, simulation, studyViewModel, temporalRun],
  );
  const defaultMonteCarloParameters = useMemo(
    () => buildMonteCarloParametersForSimulation(simulation),
    [simulation],
  );

  useEffect(() => {
    if (isHydrating || !activeAccount) {
      return;
    }

    const focusKey = `${projectGenerationRef.current}:${activeAccount.simulationId}:${activeAccount.id}`;
    if (restoredOperationalFocusKeysRef.current.has(focusKey)) {
      return;
    }

    const focusTicker = resolveOperationalMarketFocusTicker({
      account: activeAccount,
      events: activeTimelineEvents,
      availableTickers: ASSET_CATALOG.map((asset) => asset.ticker),
      fallbackTicker: selectedCatalogTicker,
    });

    restoredOperationalFocusKeysRef.current.add(focusKey);
    setSelectedCatalogTicker(focusTicker);
    setSelectedMarketTicker(focusTicker);
    setOptionUnderlyingTicker(focusTicker);
    setMarketTickerFollowsTicket(true);
  }, [activeAccount, activeTimelineEvents, isHydrating, projectGeneration, selectedCatalogTicker]);

  useEffect(() => {
    setOrderPrice(String(orderTicketPrice));
  }, [orderTicketPrice]);

  useEffect(() => {
    if (marketTickerFollowsTicket) {
      setSelectedMarketTicker(selectedCatalogTicker);
    }
  }, [marketTickerFollowsTicket, selectedCatalogTicker]);

  useEffect(() => {
    if (activeAccount) {
      setSelectedMarketDay(activeAccount.currentDay);
    }
  }, [activeAccount?.currentDay]);

  useEffect(() => {
    if (effectiveOptionExpirationDay !== null && optionExpirationDay !== effectiveOptionExpirationDay) {
      setOptionExpirationDay(effectiveOptionExpirationDay);
    }
    const ids = optionsMarketViewModel?.rows.flatMap((row) => [row.call?.contractId, row.put?.contractId])
      .filter((id): id is string => Boolean(id)) ?? [];
    if (selectedOptionContractId !== null && ids.includes(selectedOptionContractId)) return;
    setSelectedOptionContractId(ids[0] ?? null);
  }, [effectiveOptionExpirationDay, optionExpirationDay, optionsMarketViewModel, selectedOptionContractId]);

  useEffect(() => {
    setMonteCarloParameters(defaultMonteCarloParameters);
  }, [defaultMonteCarloParameters]);

  const monteCarloViewModel = useMemo(() => {
    if (!portfolio) {
      return null;
    }

    return buildMonteCarloViewModelForPortfolio(simulation, portfolio, monteCarloParameters);
  }, [monteCarloParameters, portfolio, simulation]);
  const exerciseComparisonPoint =
    temporalRun?.pricePath[temporalRun.pricePath.length - 1] ?? null;
  const exerciseComparison = useMemo(
    () =>
      payoffPortfolio && exerciseComparisonPoint
        ? compareExerciseAndClose(payoffPortfolio, exerciseComparisonPoint, simulation.riskFreeRate)
        : {
            rows: [],
            totals: { exerciseValue: 0, closeValue: 0, difference: 0 },
          },
    [exerciseComparisonPoint, payoffPortfolio, simulation.riskFreeRate],
  );

  useEffect(() => {
    const fallbackPortfolioId = findFirstPortfolioIdForSimulation(
      portfolios,
      selectedSimulationId,
    );

    if (fallbackPortfolioId && !portfolios.some((item) => item.id === selectedPortfolioId)) {
      setSelectedPortfolioId(fallbackPortfolioId);
      return;
    }

    if (
      selectedPortfolioId &&
      !portfolios.some(
        (item) => item.id === selectedPortfolioId && item.simulationId === selectedSimulationId,
      ) &&
      fallbackPortfolioId
    ) {
      setSelectedPortfolioId(fallbackPortfolioId);
    }
  }, [portfolios, selectedPortfolioId, selectedSimulationId]);

  const payoffData = useMemo(() => {
    if (!payoffPortfolio) {
      return [];
    }

    return calculatePortfolioPayoffSeries(payoffPortfolio, priceRange);
  }, [payoffPortfolio, priceRange]);
  const strategyAnalysis = useMemo(
    () =>
      payoffPortfolio
        ? buildStrategyAnalysis({
            portfolio: payoffPortfolio,
            currentPrice: simulation.baseAsset.initialPrice,
            payoffSeries: payoffData,
            exerciseComparison,
          })
        : null,
    [exerciseComparison, payoffData, payoffPortfolio, simulation.baseAsset.initialPrice],
  );

  const repricePortfolio = (nextPortfolio: Portfolio, nextSimulation = simulation): Portfolio =>
    repriceOptionLegs(nextPortfolio, nextSimulation);

  const persistSimulationPortfolioSet = (
    nextSimulation: Simulation,
    nextPortfoliosForSimulation: Portfolio[],
  ) => {
    queuePersistenceWrite(() =>
      saveSimulationWithPortfolios(nextSimulation, nextPortfoliosForSimulation),
    );
  };

  const updateSimulation = (next: Simulation): boolean => {
    if (blockIfV2CommitPending()) {
      return false;
    }

    const updated = setSimulationPortfolioIds(
      { ...next, updatedAt: new Date().toISOString() },
      simulationPortfolios,
    );
    const repricedPortfolios = portfolios.map((item) =>
      item.simulationId === updated.id ? repricePortfolio(item, updated) : item,
    );

    setSimulations((items) =>
      items.map((item) => (item.id === updated.id ? updated : item)),
    );
    setPortfolios(repricedPortfolios);
    persistSimulationPortfolioSet(
      updated,
      repricedPortfolios.filter((item) => item.simulationId === updated.id),
    );
    return true;
  };

  const updatePortfolio = (next: Portfolio) => {
    const repriced = repricePortfolio(next);
    const nextPortfolios = portfolios.map((item) =>
      item.id === repriced.id ? repriced : item,
    );
    const nextSimulationPortfolios = nextPortfolios.filter(
      (item) => item.simulationId === simulation.id,
    );

    setPortfolios(nextPortfolios);
    persistSimulationPortfolioSet(simulation, nextSimulationPortfolios);
  };

  const updateTradeThesis = (next: TradeThesis) => {
    const nextTradeTheses = upsertTradeThesis(tradeTheses, next);

    setTradeTheses(nextTradeTheses);
    queuePersistenceWrite(() => persistTradeThesisChange(next, { saveTradeThesis }));
  };

  const persistV2State = ({
    nextSimulatedAccounts = simulatedAccounts,
    nextSimulatedOrders = simulatedOrders,
    nextPendingOrders = pendingOrders,
    nextTimelineEvents = timelineEvents,
    nextAccountCheckpoints = accountCheckpoints,
    nextMarketSegments = marketSegments,
    nextMarketCandles = marketCandles,
    nextDailyAccountSnapshots = dailyAccountSnapshots,
    nextOptionContracts = optionContracts,
    nextOptionQuotes = optionQuotes,
    nextAssumptionRevisions = assumptionRevisions,
  }: {
    nextSimulatedAccounts?: ProjectState["simulatedAccounts"];
    nextSimulatedOrders?: ProjectState["simulatedOrders"];
    nextPendingOrders?: ProjectState["pendingOrders"];
    nextTimelineEvents?: ProjectState["timelineEvents"];
    nextAccountCheckpoints?: ProjectState["accountCheckpoints"];
    nextMarketSegments?: ProjectState["marketSegments"];
    nextMarketCandles?: ProjectState["marketCandles"];
    nextDailyAccountSnapshots?: ProjectState["dailyAccountSnapshots"];
    nextOptionContracts?: ProjectState["optionContracts"];
    nextOptionQuotes?: ProjectState["optionQuotes"];
    nextAssumptionRevisions?: ProjectState["assumptionRevisions"];
  }) => {
    const nextProjectState = buildCurrentProjectState(
      simulations,
      portfolios,
      runs,
      journalEntries,
      tradeTheses,
      nextSimulatedAccounts,
      nextSimulatedOrders,
      nextPendingOrders,
      nextTimelineEvents,
      nextAccountCheckpoints,
      nextMarketSegments,
      nextMarketCandles,
      nextDailyAccountSnapshots,
      nextOptionContracts,
      nextOptionQuotes,
      nextAssumptionRevisions,
    );

    return queueProjectReplacement(nextProjectState);
  };

  const persistThenApplyV2MarketState = async ({
    nextSimulations,
    nextSimulatedAccounts = simulatedAccounts,
    nextSimulatedOrders = simulatedOrders,
    nextPendingOrders = pendingOrders,
    nextTimelineEvents = timelineEvents,
    nextAccountCheckpoints = accountCheckpoints,
    nextMarketSegments = marketSegments,
    nextMarketCandles = marketCandles,
    nextDailyAccountSnapshots = dailyAccountSnapshots,
    nextOptionContracts = optionContracts,
    nextOptionQuotes = optionQuotes,
    nextAssumptionRevisions = assumptionRevisions,
  }: {
    nextSimulations?: ProjectState["simulations"];
    nextSimulatedAccounts?: ProjectState["simulatedAccounts"];
    nextSimulatedOrders?: ProjectState["simulatedOrders"];
    nextPendingOrders?: ProjectState["pendingOrders"];
    nextTimelineEvents?: ProjectState["timelineEvents"];
    nextAccountCheckpoints?: ProjectState["accountCheckpoints"];
    nextMarketSegments?: ProjectState["marketSegments"];
    nextMarketCandles?: ProjectState["marketCandles"];
    nextDailyAccountSnapshots?: ProjectState["dailyAccountSnapshots"];
    nextOptionContracts?: ProjectState["optionContracts"];
    nextOptionQuotes?: ProjectState["optionQuotes"];
    nextAssumptionRevisions?: ProjectState["assumptionRevisions"];
  }) => {
    await runWithV2CommitPending(setV2CommitPending, async () => {
      const simulationsForPersistence = nextSimulations ?? simulations;
      const previousProjectState = buildCurrentProjectState(
        simulations,
        portfolios,
        runs,
        journalEntries,
        tradeTheses,
        simulatedAccounts,
        simulatedOrders,
        pendingOrders,
        timelineEvents,
        accountCheckpoints,
        marketSegments,
        marketCandles,
        dailyAccountSnapshots,
        optionContracts,
        optionQuotes,
        assumptionRevisions,
      );
      const nextProjectState = buildCurrentProjectState(
        simulationsForPersistence,
        portfolios,
        runs,
        journalEntries,
        tradeTheses,
        nextSimulatedAccounts,
        nextSimulatedOrders,
        nextPendingOrders,
        nextTimelineEvents,
        nextAccountCheckpoints,
        nextMarketSegments,
        nextMarketCandles,
        nextDailyAccountSnapshots,
        nextOptionContracts,
        nextOptionQuotes,
        nextAssumptionRevisions,
      );

      await persistV2ProjectTransition(
        previousProjectState,
        nextProjectState,
        isPersistedBaselineUncertain,
        {
          enqueue: queuePersistenceWrite,
          updateStoredProjectState,
          replaceStoredProjectState,
        },
        () => {
          if (nextSimulations !== undefined) {
            setSimulations(nextSimulations);
          }
          setSimulatedAccounts(nextSimulatedAccounts);
          setSimulatedOrders(nextSimulatedOrders);
          setPendingOrders(nextPendingOrders);
          setTimelineEvents(nextTimelineEvents);
          setAccountCheckpoints(nextAccountCheckpoints);
          setMarketSegments(nextMarketSegments);
          setMarketCandles(nextMarketCandles);
          setDailyAccountSnapshots(nextDailyAccountSnapshots);
          setOptionContracts(nextOptionContracts);
          setOptionQuotes(nextOptionQuotes);
          setAssumptionRevisions(nextAssumptionRevisions);
        },
      );
    });
  };

  const selectCatalogTicker = (ticker: string) => {
    const asset = findCatalogAsset(ticker);

    setSelectedCatalogTicker(ticker);
    if (marketTickerFollowsTicket) {
      setSelectedMarketTicker(ticker);
    }
    if (asset) {
      setOrderPrice(String(getOrderTicketPrice({
        account: activeAccount,
        ticker,
        candles: marketCandles,
        assets: activeAssumptionAssets,
      })));
    }
  };

  const selectMarketTicker = (ticker: string) => {
    setSelectedMarketTicker(ticker);
    setMarketTickerFollowsTicket(false);
  };

  const syncMarketTickerWithTicket = () => {
    setSelectedMarketTicker(selectedCatalogTicker);
    setMarketTickerFollowsTicket(true);
  };

  const ensureOptionsForTicker = async (ticker: string) => {
    if (!activeAccount) throw new Error("Crie uma carteira operacional antes de abrir opcoes.");
    const asset = findV2MaterializedAsset(confirmedDayAssumptionAssets, ticker);
    const spot = getOrderTicketPrice({
      account: activeAccount,
      ticker: asset.ticker,
      candles: marketCandles,
      assets: confirmedDayAssumptionAssets,
    });
    const ensured = ensureV2OptionMarketState({ account: activeAccount, underlyingTicker: asset.ticker,
      spot,
      assets: confirmedDayAssumptionAssets,
      riskFreeRate: confirmedDayAssumptionRevision.riskFreeRate,
      seed: optionQuoteSeed, contracts: optionContracts, quotes: optionQuotes });
    await persistThenApplyV2MarketState({ nextOptionContracts: ensured.contracts, nextOptionQuotes: ensured.quotes });
    setOptionUnderlyingTicker(asset.ticker);
    const expirations = [...new Set(ensured.contracts.filter((contract) =>
      contract.accountId === activeAccount.id && contract.underlyingTicker === ticker &&
      contract.expirationDay >= activeAccount.currentDay).map((contract) => contract.expirationDay))]
      .sort((left, right) => left - right);
    setOptionExpirationDay((current) => current !== null && expirations.includes(current) ? current : expirations[0] ?? null);
    setSelectedOptionContractId((current) => ensured.contracts.some((contract) => contract.id === current) ? current : null);
    return ensured;
  };

  const openOptionsWorkspace = async () => {
    if (blockIfV2CommitPending()) return;
    try {
      await ensureOptionsForTicker(selectedCatalogTicker);
      setV2WorkspaceTab("options");
      setProjectMessage(null);
    } catch (error) {
      setProjectMessage(error instanceof Error ? error.message : "Nao foi possivel abrir opcoes.");
    }
  };

  const changeOptionUnderlying = async (ticker: string) => {
    if (blockIfV2CommitPending()) return;
    try { await ensureOptionsForTicker(ticker); setSelectedOptionContractId(null); }
    catch (error) { setProjectMessage(error instanceof Error ? error.message : "Nao foi possivel trocar o ativo-base."); }
  };

  const changeOptionExpiration = async (day: number) => {
    if (blockIfV2CommitPending()) return;
    try {
      const ensured = await ensureOptionsForTicker(optionUnderlyingTicker);
      if (!ensured.contracts.some((contract) => contract.accountId === activeAccount?.id &&
        contract.underlyingTicker === optionUnderlyingTicker && contract.expirationDay === day)) {
        throw new Error("Vencimento indisponivel para a cadeia ativa.");
      }
      setOptionExpirationDay(day); setOptionStrike("all"); setSelectedOptionContractId(null);
    } catch (error) {
      setProjectMessage(error instanceof Error ? error.message : "Nao foi possivel trocar o vencimento.");
    }
  };

  const submitOptionOrder = async () => {
    if (!activeAccount || !selectedOptionContract || !selectedOptionQuote) {
      setProjectMessage("Selecione um contrato com cotacao confirmada."); return;
    }
    if (blockIfV2CommitPending()) return;
    if (playbackStatus === "playing") { setProjectMessage("Pause a reproducao antes de operar."); return; }
    try {
      const quantity = Number(optionOrderQuantity);
      const result = buildV2OptionOrderState({ account: activeAccount, contract: selectedOptionContract,
        quote: selectedOptionQuote, side: optionOrderSide, quantity, simulatedAccounts,
        simulatedOrders, pendingOrders, timelineEvents, marketSegments, marketCandles,
        optionContracts, optionQuotes, confirmDiscardReservedFuture: () => window.confirm(
          "Esta operacao descartara o futuro reservado depois do dia atual. Deseja continuar?",
        ) });
      if (!result) return;
      await persistThenApplyV2MarketState({
        nextSimulatedAccounts: result.simulatedAccounts,
        nextSimulatedOrders: result.simulatedOrders,
        nextPendingOrders: result.pendingOrders,
        nextTimelineEvents: result.timelineEvents,
        nextMarketSegments: result.marketSegments,
        nextMarketCandles: result.marketCandles,
        nextOptionContracts: result.optionContracts,
        nextOptionQuotes: result.optionQuotes,
      });
      // The submitted draft must not become a preview of a second order.
      setOptionOrderQuantity("");
      setProjectMessage("Ordem de opcao simulada registrada.");
    } catch (error) {
      setProjectMessage(error instanceof Error ? error.message : "Nao foi possivel enviar a ordem de opcao.");
    }
  };

  const createV2Account = async () => {
    if (blockIfV2CommitPending()) return;
    try {
      const result = buildV2AccountStartProjectState({
        simulation,
        simulations,
        initialCapitalInput,
        initialAssetPriceInputs,
        simulatedAccounts,
        timelineEvents,
      });

      await persistThenApplyV2MarketState({
        nextSimulations: result.simulations,
        nextSimulatedAccounts: result.simulatedAccounts,
        nextTimelineEvents: result.timelineEvents,
      });
      setProjectMessage("Carteira operacional criada.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel criar a carteira operacional.";
      setProjectMessage(message);
    }
  };

  const submitV2Order = async () => {
    if (!activeAccount || !selectedAsset) {
      setProjectMessage("Crie uma carteira operacional antes de enviar ordens.");
      return;
    }

    if (blockIfV2CommitPending()) {
      return;
    }

    if (playbackStatus === "playing") {
      setProjectMessage("Pause a reproducao antes de operar.");
      return;
    }

    try {
      let nextMarketSegments = marketSegments;
      let nextMarketCandles = marketCandles;
      let nextPendingOrders = pendingOrders;
      let nextTimelineEvents = timelineEvents;
      const hasReservedFuture =
        activeMarketSegment && activeMarketSegment.revealedThroughDay < activeMarketSegment.endDay;

      if (hasReservedFuture) {
        const confirmed = window.confirm(
          "Esta operacao descartara o futuro reservado depois do dia atual. Deseja continuar?",
        );

        if (!confirmed) {
          return;
        }

        const discarded = buildV2DiscardFutureState({
          account: activeAccount,
          marketSegments,
          marketCandles,
          pendingOrders,
          timelineEvents,
        });
        nextMarketSegments = discarded.marketSegments;
        nextMarketCandles = discarded.marketCandles;
        nextPendingOrders = discarded.pendingOrders;
        nextTimelineEvents = discarded.timelineEvents;
      }

      const result =
        orderKind === "limit"
          ? buildV2PendingLimitOrderState({
              account: activeAccount,
              asset: selectedAsset,
              side: orderSide,
              quantityInput: orderQuantity,
              limitPriceInput: orderPrice,
              simulatedAccounts,
              pendingOrders: nextPendingOrders,
              timelineEvents: nextTimelineEvents,
            })
          : buildV2OrderState({
              account: activeAccount,
              asset: selectedAsset,
              side: orderSide,
              quantityInput: orderQuantity,
              priceInput: orderPrice,
              simulatedAccounts,
              simulatedOrders,
              pendingOrders: nextPendingOrders,
              timelineEvents: nextTimelineEvents,
            });

      await persistThenApplyV2MarketState({
        nextSimulatedAccounts: result.simulatedAccounts,
        nextSimulatedOrders:
          "simulatedOrders" in result ? result.simulatedOrders : simulatedOrders,
        nextPendingOrders:
          "pendingOrders" in result ? result.pendingOrders : nextPendingOrders,
        nextTimelineEvents: result.timelineEvents,
        nextMarketSegments,
        nextMarketCandles,
      });
      setProjectMessage(
        orderKind === "limit" ? "Ordem limitada registrada." : "Ordem simulada registrada.",
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel enviar a ordem simulada.";
      setProjectMessage(message);
    }
  };

  const generateV2MarketSegment = async () => {
    if (!activeAccount) {
      setProjectMessage("Crie uma carteira operacional antes de gerar mercado.");
      return;
    }

    if (blockIfV2CommitPending()) {
      return;
    }

    try {
      const result = buildV2SegmentGenerationState({
        account: activeAccount,
        scenarioKind: marketScenarioKind,
        durationDaysInput: marketDurationDays,
        seedInput: marketSeed,
        assets: activeAssumptionAssets,
        riskFreeRate: activeAssumptionRevision.riskFreeRate,
        simulatedAccounts,
        marketSegments,
        marketCandles,
        dailyAccountSnapshots,
        optionContracts,
        optionQuotes,
        timelineEvents,
      });

      await persistThenApplyV2MarketState({
        nextSimulatedAccounts: result.simulatedAccounts,
        nextTimelineEvents: result.timelineEvents,
        nextMarketSegments: result.marketSegments,
        nextMarketCandles: result.marketCandles,
        nextDailyAccountSnapshots: result.dailyAccountSnapshots,
      });
      setMarketSeed(String(createDefaultMarketSeed()));
      setProjectMessage("Segmento de mercado reservado.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel gerar o segmento.";
      setProjectMessage(message);
    }
  };

  const revealV2MarketDays = async (target: V2PlaybackExecutionTarget, maxDays: number, playing = false) => {
    if (isV2CommitPending.current) {
      return null;
    }

    try {
      const result = buildV2RevealDaysState({
        account: target.account,
        segment: target.segment,
        simulatedAccounts,
        simulatedOrders,
        pendingOrders,
        marketSegments,
        marketCandles,
        dailyAccountSnapshots,
        timelineEvents,
        playing,
        optionContracts,
        optionQuotes,
        assumptionRevisions,
        maxDays,
      });

      await persistThenApplyV2MarketState({
        nextSimulatedAccounts: result.simulatedAccounts,
        nextSimulatedOrders: result.simulatedOrders,
        nextPendingOrders: result.pendingOrders,
        nextTimelineEvents: result.timelineEvents,
        nextMarketSegments: result.marketSegments,
        nextMarketCandles: result.marketCandles,
        nextDailyAccountSnapshots: result.dailyAccountSnapshots,
        nextOptionContracts: result.optionContracts,
        nextOptionQuotes: result.optionQuotes,
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel revelar o dia.";
      setProjectMessage(message);
      return null;
    }
  };

  const playV2Market = async () => {
    if (!activeAccount || !activeMarketSegment) {
      return;
    }

    if (blockIfV2CommitPending()) {
      return;
    }

    const now = new Date().toISOString();
    const nextTimelineEvents = appendTimelineEvent(
      timelineEvents,
      buildV2TimelineEvent({
        account: activeAccount,
        kind: "playback_started",
        label: "Playback iniciado",
        detail: "Reproducao do segmento sintetico iniciada.",
        portfolioValueAfter: null,
        createdAt: now,
        metadata: { segmentId: activeMarketSegment.id },
      }),
    );
    const nextMarketSegments = setSegmentStatus(marketSegments, activeMarketSegment, "playing", now);

    try {
      await persistThenApplyV2MarketState({ nextTimelineEvents, nextMarketSegments });
      setProjectMessage("Playback iniciado.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel iniciar playback.";
      setProjectMessage(message);
    }
  };

  const pauseV2Market = async (target: V2PlaybackExecutionTarget) => {
    const now = new Date().toISOString();
    const nextTimelineEvents = appendTimelineEvent(
      timelineEvents,
      buildV2TimelineEvent({
        account: target.account,
        kind: "playback_paused",
        label: "Playback pausado",
        detail: "Reproducao do segmento sintetico pausada.",
        portfolioValueAfter: null,
        createdAt: now,
        metadata: { segmentId: target.segment.id },
      }),
    );
    const nextMarketSegments = setSegmentStatus(marketSegments, target.segment, "paused", now);

    try {
      await persistThenApplyV2MarketState({ nextTimelineEvents, nextMarketSegments });
      setProjectMessage("Playback pausado.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel pausar playback.";
      setProjectMessage(message);
    }
  };

  const cancelPendingOrder = async (pendingOrderId: string) => {
    if (!activeAccount) {
      return;
    }

    if (blockIfV2CommitPending()) {
      return;
    }

    if (playbackStatus === "playing") {
      setProjectMessage("Pause a reproducao antes de operar.");
      return;
    }

    try {
      const result = buildV2CancelPendingOrderState({
        account: activeAccount,
        pendingOrderId,
        pendingOrders,
        timelineEvents,
      });

      await persistThenApplyV2MarketState({
        nextPendingOrders: result.pendingOrders,
        nextTimelineEvents: result.timelineEvents,
      });
      setProjectMessage("Ordem cancelada.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel cancelar a ordem.";
      setProjectMessage(message);
    }
  };

  const skipV2MarketToEnd = async (target: V2PlaybackExecutionTarget) => {
    try {
      const result = buildV2RevealToEndState({
        account: target.account,
        segment: target.segment,
        simulatedAccounts,
        simulatedOrders,
        pendingOrders,
        marketSegments,
        marketCandles,
        dailyAccountSnapshots,
        timelineEvents,
        optionContracts,
        optionQuotes,
        assumptionRevisions,
      });

      await persistThenApplyV2MarketState({
        nextSimulatedAccounts: result.simulatedAccounts,
        nextSimulatedOrders: result.simulatedOrders,
        nextPendingOrders: result.pendingOrders,
        nextTimelineEvents: result.timelineEvents,
        nextMarketSegments: result.marketSegments,
        nextMarketCandles: result.marketCandles,
        nextDailyAccountSnapshots: result.dailyAccountSnapshots,
        nextOptionContracts: result.optionContracts,
        nextOptionQuotes: result.optionQuotes,
      });
      setProjectMessage("Segmento concluido.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel concluir segmento.";
      setProjectMessage(message);
    }
  };

  const requestV2PlaybackCommand = (nextCommand: PlaybackCommand) => {
    if (isCompleteResetPendingRef.current) {
      return;
    }

    if (!activeAccount || !activeMarketSegment) {
      return;
    }

    updateV2PlaybackCommandMachine((current) =>
      requestPlaybackCommandForSelection({
        current,
        command: nextCommand,
        account: activeAccount,
        segment: activeMarketSegment,
        projectGeneration: projectGenerationRef.current,
      }),
    );
  };

  useEffect(() => {
    if (
      hasV2CommitPending ||
      v2PlaybackCommandMachine.pending === null ||
      v2PlaybackCommandMachine.runningRequestId !== null
    ) {
      return;
    }

    void coordinatePlaybackCommandAfterCommit({
      waitForCommit: persistenceQueue.current,
      getState: () => v2PlaybackCommandMachineRef.current,
      setState: setV2PlaybackCommandMachine,
      getProject: () => ({
        projectGeneration: projectGenerationRef.current,
        simulations,
        simulatedAccounts,
        marketSegments,
      }),
      executors: {
        pause: pauseV2Market,
        step: async (target) => {
          await revealV2MarketDays(target, 1, false);
        },
        finish: skipV2MarketToEnd,
      },
    }).catch((error) => {
      const message = error instanceof Error ? error.message : "Nao foi possivel executar o comando de playback.";
      setProjectMessage(message);
    });
  }, [
    hasV2CommitPending,
    marketSegments,
    projectGeneration,
    simulatedAccounts,
    simulations,
    v2PlaybackCommandMachine,
  ]);

  const resumeV2HistoricalDay = async (day = selectedMarketDay) => {
    if (!activeAccount) {
      return;
    }

    if (blockIfV2CommitPending()) {
      return;
    }

    const confirmed = window.confirm(
      `Retomar o dia ${day} descartara todos os eventos e candles posteriores. Deseja continuar?`,
    );

    if (!confirmed) {
      return;
    }

    try {
      const resumedAt = new Date().toISOString();
      const result = buildV2HistoricalResumeState({
        account: activeAccount,
        day,
        simulatedAccounts,
        simulatedOrders,
        pendingOrders,
        timelineEvents,
        accountCheckpoints,
        marketSegments,
        marketCandles,
        dailyAccountSnapshots,
        optionContracts,
        optionQuotes,
        assumptionRevisions,
        createdAt: resumedAt,
      });
      const nextSimulations = synchronizeSimulationRiskFreeRateForDay({
        simulations,
        assumptionRevisions: result.assumptionRevisions,
        simulationId: activeAccount.simulationId,
        day,
        updatedAt: resumedAt,
      });

      await persistThenApplyV2MarketState({
        nextSimulations,
        nextSimulatedAccounts: result.simulatedAccounts,
        nextSimulatedOrders: result.simulatedOrders,
        nextPendingOrders: result.pendingOrders,
        nextTimelineEvents: result.timelineEvents,
        nextAccountCheckpoints: result.accountCheckpoints,
        nextMarketSegments: result.marketSegments,
        nextMarketCandles: result.marketCandles,
        nextDailyAccountSnapshots: result.dailyAccountSnapshots,
        nextOptionContracts: result.optionContracts,
        nextOptionQuotes: result.optionQuotes,
        nextAssumptionRevisions: result.assumptionRevisions,
      });
      setProjectMessage("Dia historico retomado.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel retomar o dia.";
      setProjectMessage(message);
    }
  };

  useEffect(() => {
    if (
      playbackStatus !== "playing" ||
      v2PlaybackCommandMachine.pending !== null ||
      v2PlaybackCommandMachine.runningRequestId !== null ||
      hasV2CommitPending ||
      isCompleteResetPending ||
      !activeAccount ||
      !activeMarketSegment
    ) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      if (
        v2PlaybackCommandMachineRef.current.pending !== null ||
        v2PlaybackCommandMachineRef.current.runningRequestId !== null ||
        isV2CommitPending.current ||
        isCompleteResetPendingRef.current
      ) {
        return;
      }

      void revealV2MarketDays(
        { simulation, account: activeAccount, segment: activeMarketSegment },
        PLAYBACK_DAYS_PER_CYCLE[marketPlaybackSpeed],
        true,
      );
    }, PLAYBACK_CYCLE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [
    activeAccount,
    activeMarketSegment,
    accountCheckpoints,
    dailyAccountSnapshots,
    marketCandles,
    marketPlaybackSpeed,
    marketSegments,
    hasV2CommitPending,
    isCompleteResetPending,
    optionContracts,
    optionQuotes,
    pendingOrders,
    playbackStatus,
    simulatedAccounts,
    simulatedOrders,
    simulation,
    activeAssumptionRevision.id,
    assumptionRevisions,
    timelineEvents,
    v2PlaybackCommandMachine,
  ]);

  const createV2Checkpoint = async () => {
    if (!activeAccount) {
      setProjectMessage("Crie uma carteira operacional antes de criar checkpoints.");
      return;
    }

    if (blockIfV2CommitPending()) {
      return;
    }

    try {
      const result = buildV2CheckpointState({
        account: activeAccount,
        checkpointName,
        accountCheckpoints,
      });

      await persistThenApplyV2MarketState({
        nextAccountCheckpoints: result.accountCheckpoints,
      });
      setProjectMessage("Checkpoint operacional criado.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel criar o checkpoint.";
      setProjectMessage(message);
    }
  };

  const updateSimulationWithPortfolios = (
    nextSimulation: Simulation,
    nextPortfolios: Portfolio[],
    nextSelectedPortfolioId: string,
  ) => {
    const nextSimulationWithPortfolioIds = setSimulationPortfolioIds(
      { ...nextSimulation, updatedAt: new Date().toISOString() },
      nextPortfolios.filter((item) => item.simulationId === nextSimulation.id),
    );
    const nextPortfoliosForSimulation = nextPortfolios.filter(
      (item) => item.simulationId === nextSimulation.id,
    );

    setSimulations((items) =>
      items.map((item) =>
        item.id === nextSimulationWithPortfolioIds.id ? nextSimulationWithPortfolioIds : item,
      ),
    );
    setPortfolios(nextPortfolios);
    setSelectedPortfolioId(nextSelectedPortfolioId);
    setProjectMessage(null);
    persistSimulationPortfolioSet(nextSimulationWithPortfolioIds, nextPortfoliosForSimulation);
  };

  const createPortfolio = () => {
    try {
      const nextPortfolio = repricePortfolio(
        createPortfolioForSimulation(
          simulation.id,
          `Carteira ${simulationPortfolios.length + 1}`,
        ),
      );
      const nextPortfolios = [...portfolios, nextPortfolio];

      updateSimulationWithPortfolios(simulation, nextPortfolios, nextPortfolio.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel criar carteira.";
      setProjectMessage(message);
    }
  };

  const applyPresetToNewPortfolio = (presetId: StrategyPresetId) => {
    try {
      const nextPortfolio = repricePortfolio(applyStrategyPreset({ presetId, simulation }));
      const nextPortfolios = [...portfolios, nextPortfolio];

      updateSimulationWithPortfolios(simulation, nextPortfolios, nextPortfolio.id);
      setActiveTechnicalDetail("validation");
      setIsPresetPickerOpen(false);
      setProjectMessage("Estrategia aplicada em uma nova carteira.");
    } catch {
      setProjectMessage("Nao foi possivel aplicar a estrategia.");
    }
  };

  const duplicateSelectedPortfolio = (portfolioId: string) => {
    const sourcePortfolio = simulationPortfolios.find((item) => item.id === portfolioId);

    if (!sourcePortfolio) {
      setProjectMessage("Carteira nao encontrada para esta simulacao.");
      return;
    }

    const nextPortfolio = repricePortfolio(duplicatePortfolio(sourcePortfolio));
    const nextPortfolios = [...portfolios, nextPortfolio];

    updateSimulationWithPortfolios(simulation, nextPortfolios, nextPortfolio.id);
  };

  const renameSelectedPortfolio = (portfolioId: string, name: string) => {
    try {
      const nextPortfolios = portfolios.map((item) =>
        item.id === portfolioId ? repricePortfolio(renamePortfolio(item, name)) : item,
      );

      updateSimulationWithPortfolios(simulation, nextPortfolios, portfolioId);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel renomear carteira.";
      setProjectMessage(message);
    }
  };

  const deleteSelectedPortfolio = (portfolioId: string) => {
    try {
      const nextPortfolios = removePortfolioForSimulation(
        portfolios,
        simulation.id,
        portfolioId,
      );
      const nextSelectedPortfolioId =
        findFirstPortfolioIdForSimulation(nextPortfolios, simulation.id) ?? selectedPortfolioId;

      updateSimulationWithPortfolios(simulation, nextPortfolios, nextSelectedPortfolioId);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel excluir carteira.";
      setProjectMessage(message);
    }
  };

  const openGuide = useCallback((
    location: GuideLocation = { section: "overview", topicId: null },
  ) => {
    if (v2WorkspaceTab !== "guide") {
      setGuideReturnContext(
        captureGuideReturnContext({
          simulationId: simulation.id,
          isV2WorkspaceEnabled,
          v2WorkspaceTab,
          analysisMode: operationalAnalysisMode,
        }),
      );
    }

    setGuideLocation({ ...location });
    setIsV2WorkspaceRequested(true);
    setV2WorkspaceTab("guide");
    setProjectMessage(null);
  }, [isV2WorkspaceEnabled, operationalAnalysisMode, simulation.id, v2WorkspaceTab]);

  const openGuideTopic = useCallback((topicId: GuideTopicId) => {
    openGuide(resolveGuideTopicLocation(topicId));
  }, [openGuide]);

  const requestLeaveGuide = () => {
    if (v2WorkspaceTab !== "guide") {
      return true;
    }

    if (!confirmDiscardGuideDraft()) {
      return false;
    }

    setGuideLocation({ section: "overview", topicId: null });
    setGuideReturnContext(null);
    setHasGuideDraftChanges(false);
    setV2WorkspaceTab("market");
    setOperationalAnalysisMode("market");
    return true;
  };

  const returnToGuideOrigin = (): boolean => {
    const destination = resolveGuideReturnContext(
      guideReturnContext,
      simulations.map((item) => item.id),
      (simulationId) =>
        simulatedAccounts.some((account) => account.simulationId === simulationId),
    );

    if (!requestLeaveGuide() || !destination) {
      return false;
    }

    setSelectedSimulationId(destination.simulationId);

    if (destination.simulationId !== selectedSimulationId) {
      setSelectedPortfolioId(
        findFirstPortfolioIdForSimulation(portfolios, destination.simulationId) ?? "",
      );
    }

    setIsV2WorkspaceRequested(destination.isV2WorkspaceEnabled);
    setV2WorkspaceTab(destination.v2WorkspaceTab);
    setOperationalAnalysisMode(destination.analysisMode);
    setProjectMessage(null);
    return true;
  };

  const createSimulation = () => {
    if (!requestLeaveGuide()) {
      return;
    }

    const nextSimulation = createDefaultSimulation();
    const nextPortfolio = createDefaultPortfolio(nextSimulation.id);
    const nextTradeThesis = createDefaultTradeThesis(nextSimulation);
    const linkedSimulation = {
      ...nextSimulation,
      portfolioIds: [nextPortfolio.id],
    };
    const nextProjectState = buildSimulationCreationProjectState(projectState, {
      simulation: linkedSimulation,
      portfolio: nextPortfolio,
      tradeThesis: nextTradeThesis,
    });

    if (!queueProjectReplacement(nextProjectState)) {
      return;
    }

    setSimulations(nextProjectState.simulations);
    setPortfolios(nextProjectState.portfolios);
    setTradeTheses(nextProjectState.tradeTheses);
    setAssumptionRevisions(nextProjectState.assumptionRevisions);
    setSelectedSimulationId(linkedSimulation.id);
    setSelectedPortfolioId(nextPortfolio.id);
    setProjectMessage(null);
  };

  const deleteSimulation = (simulationId: string) => {
    const target = simulations.find((item) => item.id === simulationId);

    if (!target) {
      setProjectMessage("Estudo nao encontrado.");
      return;
    }

    if (simulations.length <= 1) {
      setProjectMessage("Crie outro estudo antes de remover o ultimo.");
      return;
    }

    if (isGuideTransitionPending && !requestLeaveGuide()) {
      return;
    }

    const confirmed = window.confirm(
      `Remover "${target.name}"? Isso apaga carteiras, historico, diario e tese deste estudo.`,
    );

    if (!confirmed) {
      return;
    }

    if (!requestLeaveGuide()) {
      return;
    }

    try {
      const result = removeSimulationFromProjectState(projectState, simulationId);

      if (!queueProjectReplacement(result.project)) {
        return;
      }

      updateV2PlaybackCommandMachine((current) =>
        invalidatePlaybackCommandTarget(current, { simulationId }),
      );
      setSimulations(result.project.simulations);
      setPortfolios(result.project.portfolios);
      setRuns(result.project.runs);
      setJournalEntries(result.project.journalEntries);
      setTradeTheses(result.project.tradeTheses);
      setSimulatedAccounts(result.project.simulatedAccounts);
      setSimulatedOrders(result.project.simulatedOrders);
      setPendingOrders(result.project.pendingOrders);
      setTimelineEvents(result.project.timelineEvents);
      setAccountCheckpoints(result.project.accountCheckpoints);
      setMarketSegments(result.project.marketSegments);
      setMarketCandles(result.project.marketCandles);
      setDailyAccountSnapshots(result.project.dailyAccountSnapshots);
      setOptionContracts(result.project.optionContracts);
      setOptionQuotes(result.project.optionQuotes);
      setAssumptionRevisions(result.project.assumptionRevisions);
      setSelectedSimulationId(result.selectedSimulationId);
      setSelectedPortfolioId(result.selectedPortfolioId);
      setProjectMessage("Estudo removido.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel remover o estudo.";

      setProjectMessage(message);
    }
  };

  const saveCurrentTemporalRun = () => {
    if (!portfolio || !temporalRun) {
      setProjectMessage("Nao ha carteira ativa para salvar a execucao.");
      return;
    }

    const now = new Date();
    const run = createTemporalSimulationRun({
      simulation,
      portfolio,
      temporalRun,
      now,
      id: createLocalId("run"),
    });
    const journalEntry = createRunSavedJournalEntry({
      simulationId: simulation.id,
      run,
      now,
      id: createLocalId("journal"),
    });
    const nextSimulation = linkJournalEntryToSimulation(
      {
        ...simulation,
        runIds: [...simulation.runIds.filter((runId) => runId !== run.id), run.id],
        updatedAt: run.createdAt,
      },
      journalEntry.id,
      journalEntry.createdAt,
    );

    setRuns((items) => [...items, run]);
    setJournalEntries((items) => [...items, journalEntry]);
    setSimulations((items) =>
      items.map((item) => (item.id === nextSimulation.id ? nextSimulation : item)),
    );
    setProjectMessage("Execucao temporal salva no historico.");
    queuePersistenceWrite(() =>
      saveSimulationRunWithJournalEntry(nextSimulation, simulationPortfolios, run, journalEntry),
    );
  };

  const addManualJournalEntry = (content: string) => {
    const entry = createManualJournalEntry({
      simulationId: simulation.id,
      content,
      now: new Date(),
      id: createLocalId("journal"),
    });

    if (!entry) {
      setProjectMessage("Digite uma nota antes de adicionar ao diario.");
      return;
    }

    const nextSimulation = linkJournalEntryToSimulation(
      simulation,
      entry.id,
      entry.createdAt,
    );

    setJournalEntries((items) => [...items, entry]);
    setSimulations((items) =>
      items.map((item) => (item.id === nextSimulation.id ? nextSimulation : item)),
    );
    setProjectMessage("Nota adicionada ao diario.");
    queuePersistenceWrite(() =>
      saveJournalEntryWithSimulation(nextSimulation, simulationPortfolios, entry),
    );
  };

  const addDecisionJournalEntry = ({ status, reason }: DecisionRecorderSavePayload) => {
    if (!portfolio || !validationResult) {
      setProjectMessage("Nao ha validacao ativa para registrar a decisao.");
      return;
    }

    const entry = createDecisionJournalEntry({
      simulationId: simulation.id,
      portfolioName: portfolio.name,
      decisionLabel: getDecisionStatusLabel(status),
      validationSummary: validationResult.summary,
      reason,
      now: new Date(),
      id: createLocalId("journal"),
    });
    const nextSimulation = linkJournalEntryToSimulation(
      simulation,
      entry.id,
      entry.createdAt,
    );

    setJournalEntries((items) => [...items, entry]);
    setSimulations((items) =>
      items.map((item) => (item.id === nextSimulation.id ? nextSimulation : item)),
    );
    setProjectMessage("Decisao de estudo registrada no diario.");
    queuePersistenceWrite(() =>
      saveJournalEntryWithSimulation(nextSimulation, simulationPortfolios, entry),
    );
  };

  const projectState = buildCurrentProjectState(
    simulations,
    portfolios,
    runs,
    journalEntries,
    tradeTheses,
    simulatedAccounts,
    simulatedOrders,
    pendingOrders,
    timelineEvents,
    accountCheckpoints,
    marketSegments,
    marketCandles,
    dailyAccountSnapshots,
    optionContracts,
    optionQuotes,
    assumptionRevisions,
  );

  const applyGuideSettings = async (
    values: AssumptionChangeValues,
    confirmedReservedFuture: boolean,
  ): Promise<void> => {
    if (blockIfV2CommitPending()) {
      throw new Error(V2_COMMIT_PENDING_MESSAGE);
    }

    if (
      simulationSettingsViewModel.hasReservedFuture &&
      !confirmedReservedFuture
    ) {
      throw new Error(
        "Confirme o descarte do futuro reservado antes de aplicar as configuracoes.",
      );
    }

    const resolvedCurrentRevision = resolveSimulationAssumptionRevision(
      assumptionRevisions,
      simulation.id,
      (activeAccount?.currentDay ?? 0) + 1,
    );
    if (resolvedCurrentRevision.id !== activeAssumptionRevision.id) {
      throw new Error("As configuracoes vigentes mudaram. Revise o rascunho antes de aplicar.");
    }

    const parsedValues: AssumptionChangeValues = {
      riskFreeRate: values.riskFreeRate,
      assets: values.assets.map((asset) => ({ ...asset })),
    };
    setIsApplyingGuideSettings(true);

    try {
      const result = applyAssumptionChange({
        simulation,
        account: activeAccount,
        revisions: assumptionRevisions,
        values: parsedValues,
        marketSegments,
        marketCandles,
        pendingOrders,
        timelineEvents,
        optionQuotes,
      });

      await persistAssumptionChangeTransition(
        projectState,
        result,
        isPersistedBaselineUncertain,
        {
          setV2CommitPending,
          enqueue: queuePersistenceWrite,
          updateStoredProjectState,
          replaceStoredProjectState,
        },
        (nextProjectState) => {
          setSimulations(nextProjectState.simulations);
          setPortfolios(nextProjectState.portfolios);
          setRuns(nextProjectState.runs);
          setJournalEntries(nextProjectState.journalEntries);
          setTradeTheses(nextProjectState.tradeTheses);
          setSimulatedAccounts(nextProjectState.simulatedAccounts);
          setSimulatedOrders(nextProjectState.simulatedOrders);
          setPendingOrders(nextProjectState.pendingOrders);
          setTimelineEvents(nextProjectState.timelineEvents);
          setAccountCheckpoints(nextProjectState.accountCheckpoints);
          setMarketSegments(nextProjectState.marketSegments);
          setMarketCandles(nextProjectState.marketCandles);
          setDailyAccountSnapshots(nextProjectState.dailyAccountSnapshots);
          setOptionContracts(nextProjectState.optionContracts);
          setOptionQuotes(nextProjectState.optionQuotes);
          setAssumptionRevisions(nextProjectState.assumptionRevisions);
        },
      );
      setProjectMessage("Configuracoes aplicadas aos proximos dias da simulacao.");
    } catch (error) {
      setProjectMessage(
        error instanceof Error
          ? error.message
          : "Nao foi possivel aplicar as configuracoes da simulacao.",
      );
      throw error;
    } finally {
      setIsApplyingGuideSettings(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([exportProject(projectState)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "simulador-b3-projeto.json";
    link.click();
    URL.revokeObjectURL(url);
    setProjectMessage("Projeto exportado para JSON.");
  };

  const handleCompleteReset = async () => {
    if (!requestLeaveGuide()) {
      throw new Error("O reset não foi iniciado porque há alterações pendentes no Guia.");
    }
    if (isCompleteResetPendingRef.current) {
      throw new Error("A limpeza dos dados locais já está em andamento.");
    }

    isCompleteResetPendingRef.current = true;
    setIsCompleteResetPending(true);
    setProjectMessage("Aguardando gravações pendentes antes de apagar os dados locais.");

    try {
      await completeLocalDataReset({
        preferenceStorage: resolveBrowserResettableOnboardingPreferenceStorage(),
        waitForPersistence: async () => {
          await persistenceQueue.current;
        },
        clearStoredProjectState,
        invalidateRuntime: advanceV2ProjectGeneration,
        reload: reloadPage,
      });
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "Não foi possível apagar os dados locais. O projeto atual continua aberto.";
      setProjectMessage(message);
      throw error;
    } finally {
      isCompleteResetPendingRef.current = false;
      setIsCompleteResetPending(false);
    }
  };

  const handleImport = async (file: File) => {
    if (!requestLeaveGuide()) {
      return;
    }

    try {
      assertProjectImportSize(file.size);
      const imported = requirePortfoliosForSimulations(importProject(await file.text()));
      const nextSimulation = imported.simulations[0];

      if (!nextSimulation) {
        throw new Error("Project file must include at least one simulation.");
      }

      const nextProjectState = buildImportedProjectState(imported, repricePortfolio);

      if (!queueProjectReplacement(nextProjectState)) {
        return;
      }

      advanceV2ProjectGeneration();
      setSimulations(nextProjectState.simulations);
      setPortfolios(nextProjectState.portfolios);
      setRuns(nextProjectState.runs);
      setJournalEntries(nextProjectState.journalEntries);
      setTradeTheses(nextProjectState.tradeTheses);
      setSimulatedAccounts(nextProjectState.simulatedAccounts);
      setSimulatedOrders(nextProjectState.simulatedOrders);
      setPendingOrders(nextProjectState.pendingOrders);
      setTimelineEvents(nextProjectState.timelineEvents);
      setAccountCheckpoints(nextProjectState.accountCheckpoints);
      setMarketSegments(nextProjectState.marketSegments);
      setMarketCandles(nextProjectState.marketCandles);
      setDailyAccountSnapshots(nextProjectState.dailyAccountSnapshots);
      setOptionContracts(nextProjectState.optionContracts);
      setOptionQuotes(nextProjectState.optionQuotes);
      setAssumptionRevisions(nextProjectState.assumptionRevisions);
      setSelectedSimulationId(nextSimulation.id);
      setSelectedPortfolioId(
        findFirstPortfolioIdForSimulation(nextProjectState.portfolios, nextSimulation.id) ??
          initialPortfolio.id,
      );
      setProjectMessage("Projeto importado para o estado atual.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Project import failed.";
      setProjectMessage(message);
    }
  };

  const technicalDetailSections = useMemo(
    () => ({
      validation: validationResult ? (
        <>
          <OperationValidationPanel result={validationResult} />
          <DecisionRecorder onSave={addDecisionJournalEntry} />
        </>
      ) : (
        <p className="status-message">Validacao indisponivel para a carteira atual.</p>
      ),
      analysis: strategyAnalysis ? (
        <StrategyAnalysisPanel
          analysis={strategyAnalysis}
          onOpenGuideTopic={openGuideTopic}
        />
      ) : (
        <p className="status-message">Analise indisponivel para a carteira atual.</p>
      ),
      payoff: (
        <section className="panel chart-panel">
          <div>
            <p className="eyebrow">Grafico</p>
            <h2>Payoff no vencimento</h2>
            <p className="muted">
              Mostra o resultado teorico da carteira no vencimento para varios precos do ativo.
            </p>
          </div>
          <PayoffChart data={payoffData} />
        </section>
      ),
      comparison: (
        <PortfolioComparison
          rows={comparisonRows}
          payoffSeriesByPortfolio={comparisonPayoffSeries}
          priceRange={priceRange}
        />
      ),
      exercise: (
        <ExerciseComparison
          result={exerciseComparison}
          point={exerciseComparisonPoint}
          onOpenGuideTopic={openGuideTopic}
        />
      ),
      history: (
        <RunHistory
          runs={runs}
          simulationId={simulation.id}
          canSaveRun={Boolean(temporalRun)}
          onSaveRun={saveCurrentTemporalRun}
          onOpenGuideTopic={openGuideTopic}
        />
      ),
      journal: (
        <JournalPanel
          entries={journalEntries}
          simulationId={simulation.id}
          onAddNote={addManualJournalEntry}
        />
      ),
    }),
    [
      comparisonPayoffSeries,
      comparisonRows,
      exerciseComparison,
      exerciseComparisonPoint,
      journalEntries,
      openGuideTopic,
      payoffData,
      priceRange,
      runs,
      simulation.id,
      strategyAnalysis,
      temporalRun,
      validationResult,
    ],
  );

  if (isHydrating) {
    return (
      <div className="workbench">
        <section className="workspace">
          <header className="topbar">
            <div>
              <p className="eyebrow">Workbench</p>
              <h1>SimB3</h1>
              <p>Carregando dados salvos no navegador.</p>
            </div>
          </header>
          <p className="status-message">Preparando o estado local...</p>
        </section>
      </div>
    );
  }

  if (isGuidedOnboardingOpen) {
    return (
      <div className="workbench guided-onboarding-workbench">
        <GuidedOnboardingWorkspace
          onSkip={() => {
            markGuidedOnboardingSkipped(resolveBrowserOnboardingPreferenceStorage());
            setShouldRestoreGuidedOnboardingFocus(true);
            setIsGuidedOnboardingOpen(false);
          }}
          onComplete={() => {
            markGuidedOnboardingCompleted(resolveBrowserOnboardingPreferenceStorage());
            setShouldRestoreGuidedOnboardingFocus(true);
            setIsGuidedOnboardingOpen(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="workbench" aria-busy={isCompleteResetPending} inert={isCompleteResetPending}>
      <Sidebar
        simulations={simulations}
        selectedSimulationId={selectedSimulationId}
        legacyV1Enabled={legacyV1Enabled}
        disabled={isGuideTransitionPending || isCompleteResetPending}
        onCreateSimulation={createSimulation}
        onSelectSimulation={(simulationId) => {
          if (!requestLeaveGuide()) {
            return;
          }

          setSelectedSimulationId(simulationId);
          setSelectedPortfolioId(
            findFirstPortfolioIdForSimulation(portfolios, simulationId) ?? "",
          );
          setProjectMessage(null);
        }}
        onDeleteSimulation={deleteSimulation}
      />

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Workbench</p>
            <h1>SimB3</h1>
            <p>
              Estudo sintético/probabilístico, sem recomendação, cotações ao vivo ou ordens reais
              e sem vínculo oficial com a B3. Os dados ficam neste navegador.
            </p>
          </div>
          <div className="topbar-actions">
            <button
              ref={guidedOnboardingReturnFocusRef}
              type="button"
              disabled={isGuideTransitionPending || isCompleteResetPending}
              onClick={() => openGuide()}
            >
              Guia e configuracoes
            </button>
            {legacyV1Enabled ? (
              <button
                type="button"
                disabled={isGuideTransitionPending || isCompleteResetPending}
                onClick={() => {
                  if (!requestLeaveGuide()) {
                    return;
                  }

                  setIsV2WorkspaceRequested((value) => !value);
                }}
              >
                {isV2WorkspaceEnabled ? "Abrir V1 legado" : "Voltar para V2 operacional"}
              </button>
            ) : null}
            <ImportExportBar
              disabled={isGuideTransitionPending || isCompleteResetPending}
              onExport={handleExport}
              onImport={handleImport}
              onReset={handleCompleteReset}
            />
          </div>
        </header>

        {projectMessage ? <p className="status-message">{projectMessage}</p> : null}

        {isV2WorkspaceEnabled ? (
          v2WorkspaceTab === "guide" ? (
            <Suspense
              fallback={
                <p className="status-message" role="status">
                  Carregando Guia e configuracoes...
                </p>
              }
            >
              <GuideAndSettingsWorkspace
                location={guideLocation}
                settings={simulationSettingsViewModel}
                initialRevision={initialSimulationAssumptionRevision}
                currentRevision={activeAssumptionRevision}
                isApplying={isGuideTransitionPending}
                legacyV1Enabled={legacyV1Enabled}
                onLocationChange={setGuideLocation}
                onReturn={returnToGuideOrigin}
                onDirtyChange={setHasGuideDraftChanges}
                onStartGuidedOnboarding={() => {
                  if (returnToGuideOrigin()) {
                    setIsGuidedOnboardingOpen(true);
                  }
                }}
                onApply={applyGuideSettings}
              />
            </Suspense>
          ) : activeAccount && accountViewModel && selectedAsset ? (
            v2WorkspaceTab === "options" && optionsMarketViewModel ? (
            <OptionsWorkspace
              viewModel={optionsMarketViewModel}
              underlyingQuoteBoard={optionUnderlyingQuoteBoard}
              availableUnderlyings={ASSET_CATALOG.map((asset) => asset.ticker)}
              availableExpirations={optionExpirationDays}
              selectedMoneyness={optionMoneyness}
              selectedStrike={optionStrike}
              selectedContractId={selectedOptionContractId}
              orderSide={optionOrderSide}
              orderQuantity={optionOrderQuantity}
              projectedOrderCoverage={projectedOptionCoverage}
              onBackToMarket={() => setV2WorkspaceTab("market")}
              onUnderlyingChange={(ticker) => void changeOptionUnderlying(ticker)}
              onExpirationChange={(day) => void changeOptionExpiration(day)}
              onMoneynessChange={setOptionMoneyness}
              onStrikeChange={setOptionStrike}
              onSelectContract={setSelectedOptionContractId}
              onOrderSideChange={setOptionOrderSide}
              onOrderQuantityChange={setOptionOrderQuantity}
              onSubmitOrder={() => void submitOptionOrder()}
              onOpenGuideTopic={openGuideTopic}
            />
            ) : assetQuoteBoard ? <V2OperationalWorkspace
              account={accountViewModel}
              timeline={timelineViewModel}
              assets={activeAssumptionAssets}
              simulationName={simulation.name}
              onRenameSimulation={(nextName) => {
                if (updateSimulation({ ...simulation, name: nextName })) {
                  setProjectMessage("Nome da simulacao atualizado.");
                }
              }}
              currentDay={activeAccount.currentDay}
              segmentEndDay={currentDaySegment?.endDay ?? null}
              selectedTicker={selectedCatalogTicker}
              orderAsset={selectedAsset}
              orderKind={orderKind}
              orderSide={orderSide}
              orderQuantity={orderQuantity}
              orderPrice={orderPrice}
              checkpointName={checkpointName}
              ribbonItems={tickerRibbonItems}
              watchlistRows={watchlistRows}
              quoteBoard={assetQuoteBoard}
              openOrdersCount={openOrdersCount}
              positionsValue={positionsValueLabel}
              dayResult={dayResultViewModel}
              performanceCards={performanceCards}
              chartRange={chartRange}
              onChartRangeChange={setChartRange}
              marketChart={
                windowedMarketViewModel ? (
                  <OperationalMarketChart
                    viewModel={windowedMarketViewModel}
                    followsOrderTicket={marketTickerFollowsTicket}
                    onTickerChange={selectMarketTicker}
                    onDaySelect={setSelectedMarketDay}
                    onSyncWithOrderTicket={syncMarketTickerWithTicket}
                    onResumeFromDay={(day) => void resumeV2HistoricalDay(day)}
                  />
                ) : null
              }
              playbackControls={
                <MarketPlaybackControls
                  scenarioKind={marketScenarioKind}
                  durationDays={marketDurationDays}
                  seed={marketSeed}
                  speed={marketPlaybackSpeed}
                  segmentStatus={playbackStatus}
                  currentDay={activeAccount.currentDay}
                  endDay={activeMarketSegment?.endDay ?? null}
                  isCommitPending={hasV2CommitPending}
                  onScenarioKindChange={setMarketScenarioKind}
                  onDurationDaysChange={setMarketDurationDays}
                  onSeedChange={setMarketSeed}
                  onSpeedChange={setMarketPlaybackSpeed}
                  onGenerate={() => void generateV2MarketSegment()}
                  onPlay={() => void playV2Market()}
                  onPause={() => requestV2PlaybackCommand("pause")}
                  onStep={() => requestV2PlaybackCommand("step")}
                  onSkipToEnd={() => requestV2PlaybackCommand("finish")}
                  onOpenGuideTopic={openGuideTopic}
                />
              }
              pendingOrdersPanel={
                <PendingOrdersPanel
                  viewModel={pendingOrdersViewModel}
                  onCancel={(orderId) => void cancelPendingOrder(orderId)}
                  onOpenGuideTopic={openGuideTopic}
                />
              }
              analysisMode={operationalAnalysisMode}
              onAnalysisModeChange={setOperationalAnalysisMode}
              payoffPanel={
                operationalPayoffAnalysis ? (
                  <OperationalPayoffPanel analysis={operationalPayoffAnalysis} />
                ) : null
              }
              riskPanel={
                operationalAnalysisPanelInput ? (
                  <OperationalRiskPanel
                    state={operationalMonteCarlo.state}
                    input={operationalAnalysisPanelInput}
                    hasPendingOrders={hasOperationalAnalysisPendingOrders}
                    parameters={operationalAnalysisParameters}
                    onParametersChange={setOperationalAnalysisParameters}
                    onRecalculate={operationalMonteCarlo.recalculate}
                    onOpenGuideTopic={openGuideTopic}
                  />
                ) : null
              }
              historyPanel={<SimulationHistoryPanel viewModel={simulationHistoryViewModel} />}
              checkpoints={checkpointSummaries}
              isCheckpointCreationDisabled={hasV2CommitPending}
              onSelectTicker={selectCatalogTicker}
              onOrderKindChange={setOrderKind}
              onOrderSideChange={setOrderSide}
              onOrderQuantityChange={setOrderQuantity}
              onOrderPriceChange={setOrderPrice}
              onSubmitOrder={submitV2Order}
              onCheckpointNameChange={setCheckpointName}
              onCreateCheckpoint={createV2Checkpoint}
              onOpenOptions={() => void openOptionsWorkspace()}
              onOpenGuideTopic={openGuideTopic}
            /> : null
          ) : (
            <AccountOnboarding
              initialCapital={initialCapitalInput}
              assets={ASSET_CATALOG}
              selectedTicker={selectedCatalogTicker}
              initialAssetPriceInputs={initialAssetPriceInputs}
              onInitialCapitalChange={setInitialCapitalInput}
              onTickerChange={selectCatalogTicker}
              onInitialAssetPriceChange={(ticker, value) =>
                setInitialAssetPriceInputs((current) => ({ ...current, [ticker]: value }))
              }
              onRestoreReferencePrice={(ticker) => {
                const referencePrice = buildCatalogInitialAssetPrices()[ticker];
                if (referencePrice !== undefined) {
                  setInitialAssetPriceInputs((current) => ({
                    ...current,
                    [ticker]: String(referencePrice),
                  }));
                }
              }}
              onStart={() => void createV2Account()}
              onOpenGuideTopic={openGuideTopic}
            />
          )
        ) : portfolio && simplifiedWorkspace ? (
          <>
            {invalidOptionLegCount > 0 ? (
              <p className="status-message">
                {invalidOptionLegCount === 1
                  ? "Uma perna de opcao esta incompleta e foi ignorada no grafico e resumo."
                  : `${invalidOptionLegCount} pernas de opcao estao incompletas e foram ignoradas no grafico e resumo.`}
              </p>
            ) : null}
            <SimplifiedSimulationWorkspace
              viewModel={simplifiedWorkspace}
              simulation={simulation}
              portfolio={portfolio}
              selectedScenarioId={simulation.scenarioId}
              onScenarioChange={(scenario) =>
                updateSimulation({ ...simulation, scenarioId: scenario.id })
              }
              onScenarioSelect={(scenarioId) =>
                updateSimulation({ ...simulation, scenarioId })
              }
              onDurationDaysChange={(value) =>
                updateSimulation({
                  ...simulation,
                  durationDays: normalizeSimulationDuration(value, simulation.durationDays),
                })
              }
              onOpenGuideTopic={openGuideTopic}
              monteCarloPanel={
                monteCarloViewModel ? (
                  <MonteCarloPanel
                    viewModel={monteCarloViewModel}
                    parameters={monteCarloParameters}
                    onParametersChange={setMonteCarloParameters}
                    onOpenGuideTopic={openGuideTopic}
                  />
                ) : null
              }
              strategyPanel={
                <StrategyPositionPanel
                  portfolio={portfolio}
                  positions={simplifiedWorkspace.positions}
                  positionExposure={simplifiedWorkspace.positionExposure}
                  onPortfolioChange={updatePortfolio}
                />
              }
              advancedDrawer={
                <AdvancedDrawer
                  strategy={
                    <>
                      <PortfolioManager
                        portfolios={simulationPortfolios}
                        selectedPortfolioId={portfolio.id}
                        onSelectPortfolio={(portfolioId) => {
                          setSelectedPortfolioId(portfolioId);
                          setProjectMessage(null);
                        }}
                        onCreatePortfolio={createPortfolio}
                        onDuplicatePortfolio={duplicateSelectedPortfolio}
                        onRenamePortfolio={renameSelectedPortfolio}
                        onDeletePortfolio={deleteSelectedPortfolio}
                        onTogglePresetPicker={() =>
                          setIsPresetPickerOpen((isOpen) => !isOpen)
                        }
                      />
                      {isPresetPickerOpen ? (
                        <StrategyPresetPicker onApplyPreset={applyPresetToNewPortfolio} />
                      ) : null}
                    </>
                  }
                  scenario={
                    <>
                      <SimulationForm
                        simulation={simulation}
                        onChange={updateSimulation}
                        onOpenGuideTopic={openGuideTopic}
                      />
                      <ScenarioPanel
                        simulation={simulation}
                        initialPrice={simulation.baseAsset.initialPrice}
                        onScenarioChange={(scenario) =>
                          updateSimulation({ ...simulation, scenarioId: scenario.id })
                        }
                      />
                    </>
                  }
                  thesis={
                    <>
                      <TradeThesisForm
                        thesis={activeTradeThesis}
                        onChange={updateTradeThesis}
                      />
                      <p className="muted">
                        A validacao tecnica e o registro de decisao ficam em Detalhes &gt;
                        Validacao.
                      </p>
                    </>
                  }
                  details={
                    <TechnicalDetailsPanel
                      activeDetail={activeTechnicalDetail}
                      onDetailChange={setActiveTechnicalDetail}
                      sections={technicalDetailSections}
                    />
                  }
                />
              }
            />
          </>
        ) : (
          <p className="status-message">
            Esta simulacao nao possui carteira associada. Importe um projeto valido.
          </p>
        )}
      </section>

      {!isV2WorkspaceEnabled && payoffPortfolio ? (
        <SummaryPanel
          portfolio={payoffPortfolio}
          currentPrice={simulation.baseAsset.initialPrice}
          onOpenGuideTopic={openGuideTopic}
        />
      ) : null}
    </div>
  );
}
