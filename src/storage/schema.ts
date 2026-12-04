import type {
  AccountCheckpoint,
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrder,
  SimulatedPosition,
  TimelineEvent,
} from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import type { ProjectState, TradeThesis } from "../domain/types";
import type { MarketCandle, MarketSegment, MarketScenarioSnapshot } from "../simulation/marketSegmentTypes";
import { MARKET_ALGORITHM_VERSION } from "../simulation/marketSegmentTypes";
import type { OptionContract, OptionQuote } from "../options/optionTypes";
import { ASSET_CATALOG, findCatalogAsset } from "../catalog/assetCatalog";
import { isCompleteInitialAssetPrices } from "../catalog/initialAssetPrices";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";
import {
  compareAssumptionRevisionPrecedence,
  isCanonicalIsoUtcTimestamp,
} from "../assumptions/simulationAssumptions";

export const PROJECT_SCHEMA_VERSION = "1.8.0";
export const SUPPORTED_PROJECT_SCHEMA_VERSIONS = [
  "1.0.0",
  "1.1.0",
  "1.2.0",
  "1.3.0",
  "1.4.0",
  "1.5.0",
  "1.6.0",
  "1.7.0",
  "1.8.0",
] as const;

const assetClasses = ["stock", "etf", "call", "put"] as const;
const pendingOrderKinds = ["limit"] as const;
const pendingOrderStatuses = ["pending", "filled", "cancelled", "discarded"] as const;
const sides = ["buy", "sell"] as const;
const timelineEventKinds = [
  "account_created",
  "order_executed",
  "limit_order_created",
  "limit_order_cancelled",
  "limit_order_filled",
  "limit_order_discarded",
  "time_advanced",
  "rebalance",
  "scenario_changed",
  "checkpoint_created",
  "segment_generated",
  "playback_started",
  "playback_paused",
  "playback_completed",
  "future_discarded",
  "assumptions_changed",
  "historical_resumed",
  "option_exercised",
  "option_expired",
  "note",
] as const;
const runTypes = ["payoff", "temporal", "monteCarlo"] as const;
const journalKinds = ["note", "system", "decision", "exercise", "close"] as const;
const thesisDirections = ["bullish", "bearish", "sideways"] as const;
const thesisIntensities = ["mild", "moderate", "strong"] as const;
const scenarioKinds = [
  "gradual_up",
  "explosive_up",
  "gradual_down",
  "sharp_drop",
  "calm_sideways",
  "volatile_sideways",
  "crisis_recovery",
  "vol_crush",
] as const;
const marketSegmentStatuses = ["reserved", "playing", "paused", "completed"] as const;

export type ProjectExportState = ProjectState;

type ProjectExportArrayField = keyof Pick<
  ProjectExportState,
  | "simulations"
  | "portfolios"
  | "runs"
  | "journalEntries"
  | "tradeTheses"
  | "assumptionRevisions"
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
>;

export interface ProjectExport
  extends Omit<
    ProjectExportState,
    | "tradeTheses"
    | "assumptionRevisions"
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
  > {
  schemaVersion: (typeof SUPPORTED_PROJECT_SCHEMA_VERSIONS)[number];
  exportedAt: string;
  tradeTheses?: TradeThesis[];
  assumptionRevisions?: SimulationAssumptionRevision[];
  simulatedAccounts?: SimulatedAccount[];
  simulatedOrders?: SimulatedOrder[];
  pendingOrders?: SimulatedPendingOrder[];
  timelineEvents?: TimelineEvent[];
  accountCheckpoints?: AccountCheckpoint[];
  marketSegments?: MarketSegment[];
  marketCandles?: MarketCandle[];
  dailyAccountSnapshots?: DailyAccountSnapshot[];
  optionContracts?: OptionContract[];
  optionQuotes?: OptionQuote[];
}

export function assertProjectExport(value: unknown): asserts value is ProjectExport {
  if (!isRecord(value)) {
    throw new Error("Project file must be a JSON object.");
  }

  if (!includes(SUPPORTED_PROJECT_SCHEMA_VERSIONS, value.schemaVersion)) {
    throw new Error(`Unsupported project schema version: ${String(value.schemaVersion)}`);
  }

  if (typeof value.exportedAt !== "string") {
    throw new Error("Project field exportedAt must be a string.");
  }

  const simulations = getArrayField(value, "simulations");
  const portfolios = getArrayField(value, "portfolios");
  const runs = getArrayField(value, "runs");
  const journalEntries = getArrayField(value, "journalEntries");
  const tradeTheses = getOptionalArrayField(value, "tradeTheses");
  const requiresInitialAssetPrices = value.schemaVersion === PROJECT_SCHEMA_VERSION;
  const requiresAssumptionRevisions =
    value.schemaVersion === "1.7.0" || requiresInitialAssetPrices;
  const requiresCurrentOptions =
    value.schemaVersion === "1.6.0" || requiresAssumptionRevisions;
  const assumptionRevisions = requiresAssumptionRevisions
    ? getArrayField(value, "assumptionRevisions")
    : getOptionalArrayField(value, "assumptionRevisions");
  const simulatedAccounts = getOptionalArrayField(value, "simulatedAccounts");
  const simulatedOrders = getOptionalArrayField(value, "simulatedOrders");
  const pendingOrders = getOptionalArrayField(value, "pendingOrders");
  const timelineEvents = getOptionalArrayField(value, "timelineEvents");
  const accountCheckpoints = getOptionalArrayField(value, "accountCheckpoints");
  const marketSegments = getOptionalArrayField(value, "marketSegments");
  const marketCandles = getOptionalArrayField(value, "marketCandles");
  const dailyAccountSnapshots = getOptionalArrayField(value, "dailyAccountSnapshots");
  const optionContracts = requiresCurrentOptions
    ? getArrayField(value, "optionContracts")
    : getOptionalArrayField(value, "optionContracts");
  const optionQuotes = requiresCurrentOptions
    ? getArrayField(value, "optionQuotes")
    : getOptionalArrayField(value, "optionQuotes");

  simulations.forEach((simulation, index) => {
    if (!isSimulation(simulation, requiresInitialAssetPrices)) {
      throw new Error(`Invalid simulation at index ${index}.`);
    }
  });

  validateAssumptionRevisions(
    assumptionRevisions ?? [],
    simulations,
    requiresAssumptionRevisions,
  );

  portfolios.forEach((portfolio, index) => {
    if (!isPortfolio(portfolio)) {
      throw new Error(`Invalid portfolio at index ${index}.`);
    }
  });

  runs.forEach((run, index) => {
    if (!isSimulationRun(run)) {
      throw new Error(`Invalid run at index ${index}.`);
    }
  });

  journalEntries.forEach((entry, index) => {
    if (!isJournalEntry(entry)) {
      throw new Error(`Invalid journal entry at index ${index}.`);
    }
  });

  tradeTheses?.forEach((thesis, index) => {
    if (!isTradeThesis(thesis)) {
      throw new Error(`Invalid trade thesis at index ${index}.`);
    }
  });

  simulatedAccounts?.forEach((account, index) => {
    if (!isSimulatedAccount(account)) {
      throw new Error(`Invalid simulated account at index ${index}.`);
    }
  });

  simulatedOrders?.forEach((order, index) => {
    if (!isSimulatedOrder(order)) {
      throw new Error(`Invalid simulated order at index ${index}.`);
    }
  });

  pendingOrders?.forEach((order, index) => {
    if (!isSimulatedPendingOrder(order)) {
      throw new Error(`Invalid pending order at index ${index}.`);
    }
  });

  timelineEvents?.forEach((event, index) => {
    if (!isTimelineEvent(event)) {
      throw new Error(`Invalid timeline event at index ${index}.`);
    }
  });

  accountCheckpoints?.forEach((checkpoint, index) => {
    if (!isAccountCheckpoint(checkpoint)) {
      throw new Error(`Invalid account checkpoint at index ${index}.`);
    }
  });

  marketSegments?.forEach((segment, index) => {
    if (!isMarketSegment(segment)) {
      throw new Error(`Invalid market segment at index ${index}.`);
    }
  });

  marketCandles?.forEach((candle, index) => {
    if (!isMarketCandle(candle)) {
      throw new Error(`Invalid market candle at index ${index}.`);
    }
  });

  dailyAccountSnapshots?.forEach((snapshot, index) => {
    if (!isDailyAccountSnapshot(snapshot)) {
      throw new Error(`Invalid daily account snapshot at index ${index}.`);
    }
  });

  const contracts = validateOptionContracts(optionContracts ?? []);
  const quotes = validateOptionQuotes(optionQuotes ?? [], contracts);
  validateOptionOwnership(contracts, quotes, simulations, simulatedAccounts ?? []);
  if (requiresCurrentOptions) {
    validateCurrentOptionReferences({
      accounts: (simulatedAccounts ?? []) as SimulatedAccount[],
      orders: (simulatedOrders ?? []) as SimulatedOrder[],
      events: (timelineEvents ?? []) as TimelineEvent[],
      snapshots: (dailyAccountSnapshots ?? []) as DailyAccountSnapshot[],
      contracts,
    });
  } else {
    validateLegacyOptionMetadata({
      accounts: (simulatedAccounts ?? []) as SimulatedAccount[],
      orders: (simulatedOrders ?? []) as SimulatedOrder[],
      events: (timelineEvents ?? []) as TimelineEvent[],
      snapshots: (dailyAccountSnapshots ?? []) as DailyAccountSnapshot[],
      contracts,
    });
  }
}

const assumptionRevisionFields = [
  "id",
  "simulationId",
  "effectiveFromDay",
  "createdAt",
  "previousRevisionId",
  "riskFreeRate",
  "assets",
] as const;
const assetAssumptionFields = ["ticker", "volatilityAnnual", "driftAnnual"] as const;

function validateAssumptionRevisions(
  values: unknown[],
  simulations: unknown[],
  requiresCompleteHistory: boolean,
): SimulationAssumptionRevision[] {
  const simulationIds = new Set<string>(
    simulations
      .filter(isRecord)
      .map((simulation) => simulation.id)
      .filter((id): id is string => typeof id === "string"),
  );
  const revisions: SimulationAssumptionRevision[] = [];
  const revisionsById = new Map<string, SimulationAssumptionRevision>();
  const catalogTickers = new Set(ASSET_CATALOG.map((asset) => asset.ticker));

  values.forEach((value, index) => {
    if (!isAssumptionRevision(value, catalogTickers)) {
      throw new Error(`Invalid assumption revision at index ${index}.`);
    }
    if (!simulationIds.has(value.simulationId)) {
      throw new Error(`Assumption revision ${value.id} references an unknown simulation.`);
    }
    if (revisionsById.has(value.id)) {
      throw new Error(`Duplicate assumption revision id: ${value.id}.`);
    }
    revisions.push(value);
    revisionsById.set(value.id, value);
  });

  for (const revision of revisions) {
    if (revision.previousRevisionId === null) {
      continue;
    }
    const previous = revisionsById.get(revision.previousRevisionId);
    if (!previous || previous.simulationId !== revision.simulationId) {
      throw new Error(
        `Assumption revision ${revision.id} previousRevisionId must belong to the same simulation.`,
      );
    }
  }

  const historiesToValidate = requiresCompleteHistory
    ? simulationIds
    : new Set(revisions.map((revision) => revision.simulationId));
  for (const simulationId of historiesToValidate) {
    validateCompleteAssumptionHistory(
      simulationId,
      revisions.filter((revision) => revision.simulationId === simulationId),
    );
  }

  return revisions;
}

function validateCompleteAssumptionHistory(
  simulationId: string,
  revisions: SimulationAssumptionRevision[],
): void {
  const roots = revisions.filter(
    (revision) => revision.effectiveFromDay === 0 && revision.previousRevisionId === null,
  );
  if (roots.length !== 1) {
    throw new Error(
      `Assumption history must include exactly one day 0 root for simulation ${simulationId}.`,
    );
  }

  const chronological = [...revisions].sort(compareAssumptionRevisionPrecedence);
  if (chronological[0]?.id !== roots[0].id) {
    throw new Error(
      `Assumption revision ${roots[0].id} must be the earliest day 0 root.`,
    );
  }

  for (let index = 1; index < chronological.length; index += 1) {
    const revision = chronological[index];
    const previous = chronological[index - 1];
    if (revision.previousRevisionId !== previous.id) {
      throw new Error(
        `Assumption revision ${revision.id} must reference its chronological predecessor ${previous.id}.`,
      );
    }
  }
}

function isAssumptionRevision(
  value: unknown,
  catalogTickers: ReadonlySet<string>,
): value is SimulationAssumptionRevision {
  if (
    !isRecord(value)
    || !hasExactFields(value, assumptionRevisionFields)
    || !isNonblankString(value.id)
    || !isNonblankString(value.simulationId)
    || !isNonnegativeSafeInteger(value.effectiveFromDay)
    || !isCanonicalIsoUtcTimestamp(value.createdAt)
    || !(value.previousRevisionId === null || isNonblankString(value.previousRevisionId))
    || !isFiniteNumber(value.riskFreeRate)
    || !Array.isArray(value.assets)
    || value.assets.length !== catalogTickers.size
  ) {
    return false;
  }

  const observedTickers = new Set<string>();
  for (const asset of value.assets) {
    if (
      !isRecord(asset)
      || !hasExactFields(asset, assetAssumptionFields)
      || !isNonblankString(asset.ticker)
      || !catalogTickers.has(asset.ticker)
      || observedTickers.has(asset.ticker)
      || !isFiniteNumber(asset.volatilityAnnual)
      || asset.volatilityAnnual < 0
      || !isFiniteNumber(asset.driftAnnual)
    ) {
      return false;
    }
    observedTickers.add(asset.ticker);
  }

  return observedTickers.size === catalogTickers.size;
}

const optionContractFields = [
  "id", "code", "simulationId", "accountId", "underlyingTicker", "type", "strike",
  "expirationDay", "source", "exerciseStyle", "multiplier", "createdAt",
] as const;
const optionQuoteFields = [
  "id", "contractId", "simulationId", "accountId", "day", "underlyingPrice", "marketPrice",
  "theoreticalPrice", "intrinsicValue", "timeValue", "delta", "theta", "volatilityAnnual", "moneyness",
] as const;

function validateOptionContracts(values: unknown[]): OptionContract[] {
  const seen = new Set<string>();
  return values.map((value, index) => {
    if (!isOptionContract(value)) throw new Error(`Invalid option contract at index ${index}.`);
    if (seen.has(value.id)) throw new Error(`Duplicate option contract id: ${value.id}.`);
    seen.add(value.id);
    return value;
  });
}

function isOptionContract(value: unknown): value is OptionContract {
  return isRecord(value) && hasExactFields(value, optionContractFields) &&
    isNonblankString(value.id) && isNonblankString(value.code) &&
    isNonblankString(value.simulationId) && isNonblankString(value.accountId) &&
    isNonblankString(value.underlyingTicker) && includes(["call", "put"] as const, value.type) &&
    isPositiveSafeCents(value.strike) && isPositiveSafeInteger(value.expirationDay) &&
    includes(["automatic", "manual"] as const, value.source) && value.exerciseStyle === "european" &&
    value.multiplier === 1 && isString(value.createdAt);
}

function validateOptionQuotes(values: unknown[], contracts: OptionContract[]): OptionQuote[] {
  const seenIds = new Set<string>();
  const seenContractDays = new Set<string>();
  const contractsById = new Map(contracts.map((contract) => [contract.id, contract] as const));
  return values.map((value, index) => {
    if (!isOptionQuote(value)) throw new Error(`Invalid option quote at index ${index}.`);
    if (seenIds.has(value.id)) throw new Error(`Duplicate option quote id: ${value.id}.`);
    seenIds.add(value.id);
    const contract = contractsById.get(value.contractId);
    if (!contract) throw new Error(`Option quote ${value.id} references an unknown option contract.`);
    if (value.day > contract.expirationDay) {
      throw new Error(`Option quote ${value.id} day exceeds its option contract expiration.`);
    }
    const hasValidDelta = contract.type === "call"
      ? value.delta >= 0 && value.delta <= 1
      : value.delta >= -1 && value.delta <= 0;
    if (!hasValidDelta) {
      throw new Error(`Option quote ${value.id} delta is invalid for its ${contract.type} contract.`);
    }
    const contractDay = `${value.contractId}:${value.day}`;
    if (seenContractDays.has(contractDay)) {
      throw new Error(`Duplicate option quote for contract ${value.contractId} and day ${value.day}.`);
    }
    seenContractDays.add(contractDay);
    return value;
  });
}

function isOptionQuote(value: unknown): value is OptionQuote {
  return isRecord(value) && hasExactFields(value, optionQuoteFields) &&
    isNonblankString(value.id) && isNonblankString(value.contractId) &&
    isNonblankString(value.simulationId) && isNonblankString(value.accountId) &&
    isNonnegativeSafeInteger(value.day) && isFiniteNumber(value.underlyingPrice) && value.underlyingPrice > 0 &&
    isFiniteNumber(value.marketPrice) && value.marketPrice >= 0 &&
    isFiniteNumber(value.theoreticalPrice) && value.theoreticalPrice >= 0 &&
    isFiniteNumber(value.intrinsicValue) && value.intrinsicValue >= 0 &&
    isFiniteNumber(value.timeValue) && value.timeValue >= 0 &&
    isFiniteNumber(value.delta) && isFiniteNumber(value.theta) &&
    isFiniteNumber(value.volatilityAnnual) && value.volatilityAnnual >= 0 &&
    includes(["ITM", "ATM", "OTM"] as const, value.moneyness);
}

function validateOptionOwnership(
  contracts: OptionContract[],
  quotes: OptionQuote[],
  simulations: unknown[],
  accounts: unknown[],
): void {
  const simulationIds = new Set(simulations.filter(isRecord).map((simulation) => simulation.id));
  const accountsById = new Map(
    accounts.filter(isSimulatedAccount).map((account) => [account.id, account] as const),
  );
  const contractsById = new Map(contracts.map((contract) => [contract.id, contract] as const));
  for (const contract of contracts) {
    const account = accountsById.get(contract.accountId);
    if (!account || account.simulationId !== contract.simulationId || !simulationIds.has(contract.simulationId)) {
      throw new Error(`Option contract ${contract.id} account and simulation ownership is invalid.`);
    }
    if (!findCatalogAsset(contract.underlyingTicker)) {
      throw new Error(`Option contract ${contract.id} underlying ticker is not in the synthetic catalog.`);
    }
  }
  for (const quote of quotes) {
    const contract = contractsById.get(quote.contractId);
    if (!contract || quote.accountId !== contract.accountId || quote.simulationId !== contract.simulationId) {
      throw new Error(`Option quote ${quote.id} ownership must match its option contract.`);
    }
  }
}

function validateCurrentOptionReferences({ accounts, orders, events, snapshots, contracts }: {
  accounts: SimulatedAccount[];
  orders: SimulatedOrder[];
  events: TimelineEvent[];
  snapshots: DailyAccountSnapshot[];
  contracts: OptionContract[];
}): void {
  const contractsById = new Map(contracts.map((contract) => [contract.id, contract] as const));
  const accountsById = new Map(accounts.map((account) => [account.id, account] as const));
  for (const account of accounts) {
    for (const position of account.positions) validatePositionReference(position, account, contractsById);
  }
  for (const snapshot of snapshots) {
    const account = accountsById.get(snapshot.accountId);
    if (!account || account.simulationId !== snapshot.simulationId) {
      if (snapshot.positions.some((position) => position.assetClass === "call" || position.assetClass === "put")) {
        throw new Error(`Option snapshot ${snapshot.id} does not reference an owned account.`);
      }
      continue;
    }
    for (const position of snapshot.positions) validatePositionReference(position, account, contractsById);
  }
  for (const order of orders) {
    const account = accountsById.get(order.accountId);
    if (!account || account.simulationId !== order.simulationId) {
      if (order.assetClass === "call" || order.assetClass === "put") {
        throw new Error(`Option order ${order.id} does not reference an owned account or option contract.`);
      }
      continue;
    }
    if (order.assetClass === "stock" || order.assetClass === "etf") {
      if (order.optionContractId !== null) throw new Error(`Stock and ETF order ${order.id} must have optionContractId exactly null.`);
      continue;
    }
    const contract = typeof order.optionContractId === "string" ? contractsById.get(order.optionContractId) : undefined;
    if (!contract || !ownsContract(contract, account) || contract.type !== order.assetClass || contract.code !== order.ticker) {
      throw new Error(`Option order ${order.id} does not match an owned option contract.`);
    }
  }
  for (const event of events) {
    const account = typeof event.accountId === "string"
      ? accountsById.get(event.accountId)
      : undefined;
    const reference = event.metadata.optionContractId;
    const requiresReference = event.kind === "option_exercised" || event.kind === "option_expired";
    if (reference === undefined && !requiresReference) continue;
    if (!account || account.simulationId !== event.simulationId) {
      throw new Error(`Option lifecycle event ${event.id} does not reference an owned account or option contract.`);
    }
    const contract = typeof reference === "string" && reference.trim() ? contractsById.get(reference) : undefined;
    if (!contract || !ownsContract(contract, account)) {
      throw new Error(`Option lifecycle event ${event.id} does not reference an owned option contract.`);
    }
  }
}

function validateLegacyOptionMetadata({ accounts, orders, events, snapshots, contracts }: {
  accounts: SimulatedAccount[];
  orders: SimulatedOrder[];
  events: TimelineEvent[];
  snapshots: DailyAccountSnapshot[];
  contracts: OptionContract[];
}): void {
  for (const account of accounts) {
    for (const position of account.positions) validateLegacyPositionMetadata(position);
  }
  for (const order of orders) {
    if (order.optionContractId !== undefined && order.optionContractId !== null) {
      throw new Error("Invalid legacy option metadata field optionContractId on simulated order.");
    }
  }
  for (const snapshot of snapshots) {
    for (const position of snapshot.positions) validateLegacyPositionMetadata(position);
  }

  validateCurrentOptionReferences({
    accounts: accounts.map((account) => ({
      ...account,
      positions: account.positions.map(normalizeLegacyPositionMetadata),
    })),
    orders: orders.map((order) => ({
      ...order,
      optionContractId: order.optionContractId ?? null,
    })),
    events,
    snapshots: snapshots.map((snapshot) => ({
      ...snapshot,
      positions: snapshot.positions.map(normalizeLegacyPositionMetadata),
    })),
    contracts,
  });
}

function normalizeLegacyPositionMetadata(position: SimulatedPosition): SimulatedPosition {
  return {
    ...position,
    optionContractId: position.optionContractId ?? null,
    underlyingTicker: position.underlyingTicker ?? null,
    strike: position.strike ?? null,
    expirationDay: position.expirationDay ?? null,
  };
}

function validateLegacyPositionMetadata(value: unknown): void {
  if (!isRecord(value)) return;
  validateLegacyNullableField(value, "optionContractId", isNonblankString);
  validateLegacyNullableField(value, "underlyingTicker", isNonblankString);
  validateLegacyNullableField(value, "strike", isPositiveSafeCents);
  validateLegacyNullableField(value, "expirationDay", isPositiveSafeInteger);
}

function validateLegacyNullableField(
  value: Record<string, unknown>,
  field: string,
  predicate: (candidate: unknown) => boolean,
): void {
  const candidate = value[field];
  if (!(field in value) || candidate === undefined || candidate === null) return;
  if (!predicate(candidate)) {
    throw new Error(`Invalid legacy option metadata field ${field}.`);
  }
}

function validatePositionReference(
  position: SimulatedPosition,
  account: SimulatedAccount,
  contractsById: Map<string, OptionContract>,
): void {
  if (position.accountId !== account.id) {
    const label = position.assetClass === "call" || position.assetClass === "put" ? "Option" : "Spot";
    throw new Error(`${label} position ${position.id} accountId does not match its containing account.`);
  }
  if (position.assetClass === "stock" || position.assetClass === "etf") {
    if (position.optionContractId !== null || position.underlyingTicker !== null ||
        position.strike !== null || position.expirationDay !== null) {
      throw new Error(`Stock and ETF position ${position.id} must have option metadata exactly null.`);
    }
    return;
  }
  const contract = typeof position.optionContractId === "string" ? contractsById.get(position.optionContractId) : undefined;
  if (!contract || !ownsContract(contract, account) || position.assetClass !== contract.type ||
      position.ticker !== contract.code || position.underlyingTicker !== contract.underlyingTicker ||
      position.strike !== contract.strike || position.expirationDay !== contract.expirationDay) {
    throw new Error(`Option position ${position.id} does not match an owned option contract.`);
  }
}

function ownsContract(contract: OptionContract, account: SimulatedAccount): boolean {
  return contract.accountId === account.id && contract.simulationId === account.simulationId;
}

function hasExactFields(value: Record<string, unknown>, fields: readonly string[]): boolean {
  const expected = new Set(fields);
  const actual = Object.keys(value);
  return actual.length === fields.length && actual.every((field) => expected.has(field));
}

function isNonblankString(value: unknown): value is string {
  return isString(value) && value.trim().length > 0;
}

function isNonnegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isPositiveSafeCents(value: unknown): value is number {
  if (!isFiniteNumber(value) || value <= 0) return false;
  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) && cents / 100 === value;
}

function getArrayField(value: Record<string, unknown>, field: ProjectExportArrayField): unknown[] {
  if (!Array.isArray(value[field])) {
    throw new Error(`Project field ${field} must be an array.`);
  }

  return value[field];
}

function getOptionalArrayField(
  value: Record<string, unknown>,
  field: ProjectExportArrayField,
): unknown[] | undefined {
  if (!(field in value)) {
    return undefined;
  }

  return getArrayField(value, field);
}

function isSimulation(value: unknown, requiresInitialAssetPrices = false): boolean {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isString(value.createdAt) &&
    isString(value.updatedAt) &&
    isBaseAsset(value.baseAsset) &&
    (!requiresInitialAssetPrices || isCompleteInitialAssetPrices(value.initialAssetPrices)) &&
    (!("initialAssetPrices" in value) || isCompleteInitialAssetPrices(value.initialAssetPrices)) &&
    isFiniteNumber(value.durationDays) &&
    isFiniteNumber(value.riskFreeRate) &&
    isFiniteNumber(value.defaultVolatility) &&
    (!("scenarioId" in value) || isStringOrNull(value.scenarioId)) &&
    isStringArray(value.portfolioIds) &&
    isStringArray(value.runIds) &&
    isStringArray(value.journalEntryIds)
  );
}

function isBaseAsset(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.ticker) &&
    isString(value.name) &&
    isFiniteNumber(value.initialPrice)
  );
}

function isPortfolio(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    isString(value.name) &&
    isString(value.createdAt) &&
    isString(value.updatedAt) &&
    Array.isArray(value.legs) &&
    value.legs.every(isLeg)
  );
}

function isLeg(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.id) &&
    includes(assetClasses, value.assetClass) &&
    includes(sides, value.side) &&
    isFiniteNumber(value.quantity) &&
    isFiniteNumber(value.entryPrice) &&
    isFiniteNumberOrNull(value.theoreticalPrice) &&
    isFiniteNumberOrNull(value.manualPriceOverride) &&
    isFiniteNumberOrNull(value.strike) &&
    isFiniteNumberOrNull(value.expirationDays) &&
    isFiniteNumberOrNull(value.volatility)
  );
}

function isSimulationRun(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    isString(value.createdAt) &&
    isStringArray(value.portfolioIds) &&
    includes(runTypes, value.type) &&
    isRecord(value.parameters) &&
    isRecord(value.results)
  );
}

function isJournalEntry(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    isString(value.createdAt) &&
    isString(value.content) &&
    includes(journalKinds, value.kind)
  );
}

function isTradeThesis(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    includes(thesisDirections, value.direction) &&
    includes(thesisIntensities, value.intensity) &&
    isFiniteNumber(value.horizonDays) &&
    isFiniteNumber(value.targetPrice) &&
    isFiniteNumber(value.invalidationPrice) &&
    isFiniteNumber(value.availableCapital) &&
    isFiniteNumber(value.maxAcceptableLoss) &&
    isString(value.notes) &&
    isString(value.createdAt) &&
    isString(value.updatedAt)
  );
}

function isSimulatedAccount(value: unknown): value is SimulatedAccount {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    isString(value.name) &&
    isFiniteNumber(value.initialCapital) &&
    isFiniteNumber(value.cashBalance) &&
    isFiniteNumber(value.currentDay) &&
    Array.isArray(value.positions) &&
    value.positions.every(isSimulatedPosition) &&
    isString(value.createdAt) &&
    isString(value.updatedAt)
  );
}

function isSimulatedPosition(value: unknown): value is SimulatedPosition {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.accountId) &&
    isString(value.ticker) &&
    isString(value.name) &&
    includes(assetClasses, value.assetClass) &&
    isString(value.sector) &&
    isFiniteNumber(value.quantity) &&
    isFiniteNumber(value.averagePrice) &&
    isFiniteNumber(value.lastPrice) &&
    isFiniteNumber(value.volatilityAnnual) &&
    isFiniteNumber(value.driftAnnual) &&
    isFiniteNumber(value.openedAtDay) &&
    isFiniteNumber(value.updatedAtDay)
  );
}

function isSimulatedOrder(value: unknown): value is SimulatedOrder {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    isString(value.accountId) &&
    isFiniteNumber(value.day) &&
    includes(sides, value.side) &&
    isString(value.ticker) &&
    includes(assetClasses, value.assetClass) &&
    isFiniteNumber(value.quantity) &&
    isFiniteNumber(value.price) &&
    isFiniteNumber(value.grossValue) &&
    isString(value.createdAt)
  );
}

function isSimulatedPendingOrder(value: unknown): value is SimulatedPendingOrder {
  if (!hasValidPendingOrderShape(value)) {
    return false;
  }

  return hasValidPendingOrderReservation(value) && hasValidPendingOrderStatusFields(value);
}

function hasValidPendingOrderShape(value: unknown): value is SimulatedPendingOrder {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    isString(value.accountId) &&
    includes(pendingOrderKinds, value.kind) &&
    includes(sides, value.side) &&
    isString(value.ticker) &&
    includes(assetClasses, value.assetClass) &&
    isFiniteNumber(value.quantity) &&
    value.quantity > 0 &&
    isFiniteNumber(value.limitPrice) &&
    value.limitPrice > 0 &&
    isFiniteNumber(value.reservedCash) &&
    value.reservedCash >= 0 &&
    isFiniteNumber(value.blockedQuantity) &&
    value.blockedQuantity >= 0 &&
    includes(pendingOrderStatuses, value.status) &&
    isFiniteNumber(value.createdDay) &&
    isString(value.createdAt) &&
    isString(value.updatedAt) &&
    isFiniteNumberOrNull(value.filledDay) &&
    isFiniteNumberOrNull(value.filledPrice) &&
    isStringOrNull(value.filledOrderId) &&
    isStringOrNull(value.filledSegmentId) &&
    isStringOrNull(value.filledCandleId) &&
    isStringOrNull(value.cancelledAt) &&
    isStringOrNull(value.discardedAt)
  );
}

function hasValidPendingOrderReservation(order: SimulatedPendingOrder): boolean {
  if (order.side === "buy") {
    return order.reservedCash > 0 && order.blockedQuantity === 0;
  }

  return order.blockedQuantity > 0 && order.reservedCash === 0;
}

function hasValidPendingOrderStatusFields(order: SimulatedPendingOrder): boolean {
  const hasNoFillFields =
    order.filledDay === null &&
    order.filledPrice === null &&
    order.filledOrderId === null &&
    order.filledSegmentId === null &&
    order.filledCandleId === null;

  if (order.status === "pending") {
    return hasNoFillFields && order.cancelledAt === null && order.discardedAt === null;
  }

  if (order.status === "filled") {
    return (
      isFiniteNumber(order.filledDay) &&
      isFiniteNumber(order.filledPrice) &&
      order.filledPrice > 0 &&
      isString(order.filledOrderId) &&
      isString(order.filledSegmentId) &&
      isString(order.filledCandleId) &&
      order.cancelledAt === null &&
      order.discardedAt === null
    );
  }

  if (order.status === "cancelled") {
    return hasNoFillFields && isString(order.cancelledAt) && order.discardedAt === null;
  }

  return hasNoFillFields && order.cancelledAt === null && isString(order.discardedAt);
}

function isTimelineEvent(value: unknown): value is TimelineEvent {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    (isString(value.accountId) ||
      (value.kind === "assumptions_changed" && value.accountId === null)) &&
    isFiniteNumber(value.day) &&
    includes(timelineEventKinds, value.kind) &&
    isString(value.label) &&
    isString(value.detail) &&
    isFiniteNumber(value.cashImpact) &&
    isFiniteNumberOrNull(value.portfolioValueAfter) &&
    isString(value.createdAt) &&
    isMetadataRecord(value.metadata)
  );
}

function isAccountCheckpoint(value: unknown): value is AccountCheckpoint {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    isString(value.accountId) &&
    isFiniteNumber(value.day) &&
    isString(value.name) &&
    isFiniteNumber(value.cashBalance) &&
    isFiniteNumber(value.equity) &&
    isFiniteNumber(value.positionsValue) &&
    isFiniteNumber(value.positionCount) &&
    isString(value.createdAt)
  );
}

function isMarketSegment(value: unknown): value is MarketSegment {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.simulationId) &&
    isString(value.accountId) &&
    isFiniteNumber(value.startDay) &&
    isFiniteNumber(value.endDay) &&
    value.endDay >= value.startDay &&
    isMarketScenarioSnapshot(value.scenario) &&
    isFiniteNumber(value.seed) &&
    value.algorithmVersion === MARKET_ALGORITHM_VERSION &&
    isStringArray(value.tickers) &&
    value.tickers.length > 0 &&
    isFiniteNumber(value.revealedThroughDay) &&
    value.revealedThroughDay >= value.startDay &&
    value.revealedThroughDay <= value.endDay &&
    includes(marketSegmentStatuses, value.status) &&
    isString(value.createdAt) &&
    isString(value.updatedAt)
  );
}

function isMarketScenarioSnapshot(value: unknown): value is MarketScenarioSnapshot {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    includes(scenarioKinds, value.kind) &&
    isFiniteNumber(value.driftAnnual) &&
    isFiniteNumber(value.volatilityAnnual) &&
    isFiniteNumberOrNull(value.shockDay) &&
    isFiniteNumberOrNull(value.shockPercent) &&
    isFiniteNumberOrNull(value.volatilityShiftPercent)
  );
}

function isMarketCandle(value: unknown): value is MarketCandle {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.segmentId) &&
    isString(value.simulationId) &&
    isString(value.accountId) &&
    isString(value.ticker) &&
    isFiniteNumber(value.day) &&
    isFiniteNumber(value.open) &&
    isFiniteNumber(value.high) &&
    isFiniteNumber(value.low) &&
    isFiniteNumber(value.close) &&
    isFiniteNumber(value.effectiveVolatilityAnnual) &&
    value.open > 0 &&
    value.high > 0 &&
    value.close > 0 &&
    value.effectiveVolatilityAnnual >= 0 &&
    value.low > 0 &&
    value.low <= value.open &&
    value.low <= value.close &&
    value.high >= value.open &&
    value.high >= value.close
  );
}

function isDailyAccountSnapshot(value: unknown): value is DailyAccountSnapshot {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isStringOrNull(value.segmentId) &&
    isString(value.simulationId) &&
    isString(value.accountId) &&
    isFiniteNumber(value.day) &&
    isFiniteNumber(value.cashBalance) &&
    isFiniteNumber(value.positionsValue) &&
    isFiniteNumber(value.equity) &&
    isFiniteNumber(value.absoluteResult) &&
    isFiniteNumber(value.returnPercent) &&
    isFiniteNumber(value.positionCount) &&
    isClosingPriceRecord(value.closingPrices) &&
    Array.isArray(value.positions) &&
    value.positions.every(isSimulatedPosition) &&
    isString(value.createdAt)
  );
}

function isClosingPriceRecord(value: unknown): value is Record<string, number> {
  return (
    isRecord(value) &&
    Object.entries(value).every(([ticker, price]) => isString(ticker) && isFiniteNumber(price) && price > 0)
  );
}

function isMetadataRecord(value: unknown): value is TimelineEvent["metadata"] {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (item) =>
        item === null ||
        typeof item === "string" ||
        typeof item === "boolean" ||
        isFiniteNumber(item),
    )
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || isString(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isFiniteNumberOrNull(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function includes<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}
