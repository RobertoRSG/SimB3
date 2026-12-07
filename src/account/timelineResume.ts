import { createLocalId } from "../domain/ids";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import { restoreAccountFromSnapshot } from "./dailyAccountSnapshot";
import { appendTimelineEvent } from "./timeline";
import type {
  AccountCheckpoint,
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrder,
  TimelineEvent,
} from "./accountTypes";
import type { SimulatedPendingOrder } from "./pendingOrderTypes";
import type { OptionContract, OptionQuote } from "../options/optionTypes";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";

export interface DiscardReservedFutureInput {
  segments: MarketSegment[];
  candles: MarketCandle[];
  afterDay: number;
}

export interface DiscardReservedFutureResult {
  segments: MarketSegment[];
  candles: MarketCandle[];
}

export interface ResumeAccountFromDayInput {
  account: SimulatedAccount;
  day: number;
  snapshots: DailyAccountSnapshot[];
  segments: MarketSegment[];
  candles: MarketCandle[];
  orders: SimulatedOrder[];
  pendingOrders?: SimulatedPendingOrder[];
  events: TimelineEvent[];
  checkpoints: AccountCheckpoint[];
  optionContracts?: OptionContract[];
  optionQuotes?: OptionQuote[];
  assumptionRevisions?: SimulationAssumptionRevision[];
  createdAt?: string;
}

export interface HistoricalResumeResult {
  account: SimulatedAccount;
  segments: MarketSegment[];
  candles: MarketCandle[];
  snapshots: DailyAccountSnapshot[];
  orders: SimulatedOrder[];
  pendingOrders: SimulatedPendingOrder[];
  events: TimelineEvent[];
  checkpoints: AccountCheckpoint[];
  optionContracts: OptionContract[];
  optionQuotes: OptionQuote[];
  assumptionRevisions: SimulationAssumptionRevision[];
}

export function findHistoricalSnapshot(
  snapshots: DailyAccountSnapshot[],
  accountId: string,
  day: number,
  simulationId?: string,
): DailyAccountSnapshot | null {
  return (
    snapshots.find(
      (snapshot) =>
        snapshot.accountId === accountId &&
        snapshot.day === day &&
        (simulationId === undefined || snapshot.simulationId === simulationId),
    ) ?? null
  );
}

export function discardReservedFuture({
  segments,
  candles,
  afterDay,
}: DiscardReservedFutureInput): DiscardReservedFutureResult {
  const truncatedSegments = segments
    .filter(
      (segment) =>
        segment.startDay < afterDay || segment.revealedThroughDay <= afterDay,
    )
    .map((segment) => ({
      ...cloneMarketSegment(segment),
      endDay: Math.min(segment.endDay, afterDay),
      revealedThroughDay: Math.min(segment.revealedThroughDay, afterDay),
      status: "completed" as const,
    }))
    .filter((segment) => segment.endDay > segment.startDay);

  const keptSegmentIds = new Set(truncatedSegments.map((segment) => segment.id));
  const truncatedCandles = candles.filter(
    (candle) => keptSegmentIds.has(candle.segmentId) && candle.day <= afterDay,
  ).map(cloneMarketCandle);

  return {
    segments: truncatedSegments,
    candles: truncatedCandles,
  };
}

export function resumeAccountFromDay({
  account,
  day,
  snapshots,
  segments,
  candles,
  orders,
  pendingOrders = [],
  events,
  checkpoints,
  optionContracts = [],
  optionQuotes = [],
  assumptionRevisions = [],
  createdAt = new Date().toISOString(),
}: ResumeAccountFromDayInput): HistoricalResumeResult {
  const accountSnapshots = filterForAccountSimulation(snapshots, account);
  validateUniqueSnapshotForDay(accountSnapshots, account, day);

  const snapshot = findHistoricalSnapshot(
    accountSnapshots,
    account.id,
    day,
    account.simulationId,
  );

  if (!snapshot) {
    throw new Error(`No account snapshot exists for day ${day}.`);
  }

  const retainedSnapshots = accountSnapshots
    .filter((item) => item.day <= day)
    .map(cloneSnapshot);
  const restoredAccount = restoreAccountFromSnapshot(account, snapshot);
  const truncatedMarket = discardReservedFuture({
    segments: filterForAccountSimulation(segments, account),
    candles: filterForAccountSimulation(candles, account),
    afterDay: day,
  });
  const retainedAssumptionRevisions = assumptionRevisions
    .filter(
      (revision) =>
        revision.simulationId !== account.simulationId ||
        revision.effectiveFromDay <= day,
    )
    .map(cloneAssumptionRevision);
  const retainedAssumptionRevisionIds = new Set(
    retainedAssumptionRevisions
      .filter((revision) => revision.simulationId === account.simulationId)
      .map((revision) => revision.id),
  );
  const discardedAssumptionRevisionIds = new Set(
    assumptionRevisions
      .filter(
        (revision) =>
          revision.simulationId === account.simulationId &&
          revision.effectiveFromDay > day,
      )
      .map((revision) => revision.id),
  );
  const eventsWithoutDiscardedRevisionLinks = events.filter((event) => {
    const revisionId = event.metadata.assumptionRevisionId;
    return !(
      event.simulationId === account.simulationId &&
      typeof revisionId === "string" &&
      discardedAssumptionRevisionIds.has(revisionId)
    );
  });
  const accountPastEvents = filterForAccountSimulation(
    eventsWithoutDiscardedRevisionLinks,
    account,
  ).filter(
    (event) => event.day <= day && event.kind !== "assumptions_changed",
  );
  const retainedAssumptionEvents = eventsWithoutDiscardedRevisionLinks.filter(
    (event) =>
      event.simulationId === account.simulationId &&
      event.kind === "assumptions_changed" &&
      typeof event.metadata.assumptionRevisionId === "string" &&
      retainedAssumptionRevisionIds.has(event.metadata.assumptionRevisionId),
  );
  const pastEvents = uniqueTimelineEvents([
    ...accountPastEvents,
    ...retainedAssumptionEvents,
  ]);
  const pastOrders = filterForAccountSimulation(orders, account)
    .filter((order) => order.day <= day)
    .map(normalizeHistoricalOrder);
  const accountOptionContracts = normalizeAccountOptionContracts(
    optionContracts,
    account,
  );
  validateHistoricalOptionContractReferences({
    account: restoredAccount,
    orders: pastOrders,
    events: pastEvents,
    contracts: accountOptionContracts,
    snapshots: retainedSnapshots,
  });
  const accountOptionQuotes = normalizeAccountOptionQuotes({
    optionQuotes,
    contracts: accountOptionContracts,
    account,
    resumeDay: day,
  });
  const keptOptionQuotes = accountOptionQuotes;
  const retainedOptionContractIds = collectRetainedOptionContractIds({
    account: restoredAccount,
    orders: pastOrders,
    events: pastEvents,
    quotes: keptOptionQuotes,
    snapshots: retainedSnapshots,
  });
  // Automatic contracts form the deterministic generated chain. Keeping all of
  // them avoids changing the chain when the user advances from the resumed day.
  // Manual contracts are retained only while historical state references them.
  const retainedOptionContracts = accountOptionContracts.filter(
    (contract) =>
      contract.source === "automatic" || retainedOptionContractIds.has(contract.id),
  );
  const snapshotPendingOrders = (snapshot.pendingOrders ?? []).map(clonePendingOrder);
  const snapshotPendingOrderIds = new Set(
    snapshotPendingOrders.map((order) => order.id),
  );
  const futureDiscardedPendingOrders = filterForAccountSimulation(
    pendingOrders,
    account,
  )
    .filter(
      (order) =>
        !snapshotPendingOrderIds.has(order.id) &&
        (order.createdDay > day ||
          (order.filledDay !== null && order.filledDay > day)),
    )
    .map((order) => ({
      ...clonePendingOrder(order),
      status: "discarded" as const,
      updatedAt: createdAt,
      filledDay: null,
      filledPrice: null,
      filledOrderId: null,
      filledSegmentId: null,
      filledCandleId: null,
      cancelledAt: null,
      discardedAt: createdAt,
    }));
  const resumeEvent: TimelineEvent = {
    id: createLocalId("event"),
    simulationId: account.simulationId,
    accountId: account.id,
    day,
    kind: "historical_resumed",
    label: "Histórico retomado",
    detail: `Conta retomada a partir do dia histórico ${day}.`,
    cashImpact: 0,
    portfolioValueAfter: snapshot.equity,
    createdAt,
    metadata: { resumedDay: day },
  };

  return {
    account: cloneAccount(restoredAccount),
    segments: truncatedMarket.segments,
    candles: truncatedMarket.candles,
    snapshots: retainedSnapshots,
    orders: pastOrders.map(cloneOrder),
    pendingOrders: [...snapshotPendingOrders, ...futureDiscardedPendingOrders],
    events: appendTimelineEvent(pastEvents.map(cloneEvent), cloneEvent(resumeEvent)),
    checkpoints: filterForAccountSimulation(checkpoints, account).filter(
      (checkpoint) => checkpoint.day <= day,
    ).map(cloneCheckpoint),
    optionContracts: retainedOptionContracts.map(cloneOptionContract),
    optionQuotes: keptOptionQuotes.map(cloneOptionQuote),
    assumptionRevisions: retainedAssumptionRevisions,
  };
}

function normalizeAccountOptionContracts(
  contracts: OptionContract[],
  account: SimulatedAccount,
): OptionContract[] {
  const accountContracts = contracts.filter(
    (contract) =>
      contract.accountId === account.id &&
      contract.simulationId === account.simulationId,
  );
  const uniqueContracts = new Map<string, OptionContract>();

  for (const contract of accountContracts) {
    const existing = uniqueContracts.get(contract.id);
    if (existing && !sameOptionContract(existing, contract)) {
      throw new Error(`Conflicting duplicate option contract ${contract.id}.`);
    }
    if (!existing) {
      uniqueContracts.set(contract.id, contract);
    }
  }

  return [...uniqueContracts.values()];
}

function normalizeAccountOptionQuotes({
  optionQuotes,
  contracts,
  account,
  resumeDay,
}: {
  optionQuotes: OptionQuote[];
  contracts: OptionContract[];
  account: SimulatedAccount;
  resumeDay: number;
}): OptionQuote[] {
  const accountQuotes = optionQuotes.filter(
    (quote) =>
      quote.accountId === account.id &&
      quote.simulationId === account.simulationId,
  );
  const contractsById = new Map(
    contracts.map((contract) => [contract.id, contract] as const),
  );
  const quoteIds = new Set<string>();

  for (const quote of accountQuotes) {
    if (!Number.isSafeInteger(quote.day) || quote.day < 0) {
      throw new Error(
        `Option quote ${quote.id} day must be a safe non-negative integer.`,
      );
    }
  }

  const keptQuotes = accountQuotes.filter((quote) => quote.day <= resumeDay);

  for (const quote of keptQuotes) {
    if (quoteIds.has(quote.id)) {
      throw new Error(`Duplicate option quote ${quote.id}.`);
    }
    quoteIds.add(quote.id);

    const contract = contractsById.get(quote.contractId);
    if (!contract) {
      throw new Error(
        `Option quote ${quote.id} must reference a matching option contract.`,
      );
    }
    if (
      contract.accountId !== quote.accountId ||
      contract.simulationId !== quote.simulationId
    ) {
      throw new Error(
        `Option quote ${quote.id} ownership must match its option contract.`,
      );
    }
  }

  return keptQuotes;
}

function validateHistoricalOptionContractReferences({
  account,
  orders,
  events,
  contracts,
  snapshots,
}: {
  account: SimulatedAccount;
  orders: SimulatedOrder[];
  events: TimelineEvent[];
  contracts: OptionContract[];
  snapshots: DailyAccountSnapshot[];
}): void {
  const contractsById = new Map(
    contracts.map((contract) => [contract.id, contract] as const),
  );

  for (const position of account.positions) {
    validateOptionPositionContractIdentity(position, account, contractsById);
  }

  for (const snapshot of snapshots) {
    const normalizedSnapshotAccount = restoreAccountFromSnapshot(account, snapshot);
    for (const position of normalizedSnapshotAccount.positions) {
      validateOptionPositionContractIdentity(position, account, contractsById);
    }
  }

  for (const order of orders) {
    if (order.assetClass === "stock" || order.assetClass === "etf") {
      if (order.optionContractId !== null) {
        throw new Error(
          `Order ${order.id} is malformed: stock and ETF orders must have optionContractId exactly null.`,
        );
      }
      continue;
    }

    if (
      typeof order.optionContractId !== "string" ||
      order.optionContractId.trim().length === 0
    ) {
      throw new Error(
        `Option order ${order.id} requires a nonblank optionContractId.`,
      );
    }
    const contract = assertOwnedOptionContractReference({
      optionContractId: order.optionContractId,
      source: `Option order ${order.id}`,
      account,
      contractsById,
    });
    if (order.assetClass !== contract.type || order.ticker !== contract.code) {
      throw new Error(
        `Option order ${order.id} does not match option contract ${contract.id}.`,
      );
    }
  }

  for (const event of events) {
    const requiresOptionContract =
      event.kind === "option_exercised" || event.kind === "option_expired";
    const hasOptionContractId = Object.prototype.hasOwnProperty.call(
      event.metadata,
      "optionContractId",
    );
    if (!hasOptionContractId) {
      if (requiresOptionContract) {
        throw new Error(
          `Timeline ${event.kind} event ${event.id} requires a nonblank optionContractId.`,
        );
      }
      continue;
    }

    const optionContractId = event.metadata.optionContractId;
    if (typeof optionContractId !== "string") {
      throw new Error(
        `Timeline event ${event.id} optionContractId metadata must be a string.`,
      );
    }
    if (optionContractId.trim().length === 0) {
      throw new Error(
        `Timeline event ${event.id} requires a nonblank optionContractId.`,
      );
    }
    assertOwnedOptionContractReference({
      optionContractId,
      source: `Timeline event ${event.id}`,
      account,
      contractsById,
    });
  }
}

function validateOptionPositionContractIdentity(
  position: SimulatedAccount["positions"][number],
  account: SimulatedAccount,
  contractsById: Map<string, OptionContract>,
): void {
  if (position.assetClass !== "call" && position.assetClass !== "put") return;

  const contract = assertOwnedOptionContractReference({
    optionContractId: position.optionContractId,
    source: `Snapshot option position ${position.id}`,
    account,
    contractsById,
  });
  if (
    position.assetClass !== contract.type ||
    position.ticker !== contract.code ||
    position.underlyingTicker !== contract.underlyingTicker ||
    position.strike !== contract.strike ||
    position.expirationDay !== contract.expirationDay
  ) {
    throw new Error(
      `Snapshot option position ${position.id} does not match option contract ${contract.id}.`,
    );
  }
}

function assertOwnedOptionContractReference({
  optionContractId,
  source,
  account,
  contractsById,
}: {
  optionContractId: string | null;
  source: string;
  account: SimulatedAccount;
  contractsById: Map<string, OptionContract>;
}): OptionContract {
  const contract =
    typeof optionContractId === "string"
      ? contractsById.get(optionContractId)
      : undefined;

  if (
    !contract ||
    contract.accountId !== account.id ||
    contract.simulationId !== account.simulationId
  ) {
    throw new Error(
      `${source} optionContractId ${String(optionContractId)} does not resolve to an option contract owned by account ${account.id} in simulation ${account.simulationId}.`,
    );
  }

  return contract;
}

function normalizeHistoricalOrder(order: SimulatedOrder): SimulatedOrder {
  if (order.assetClass === "stock" || order.assetClass === "etf") {
    return {
      ...order,
      optionContractId: order.optionContractId ?? null,
    };
  }

  return { ...order };
}

function collectRetainedOptionContractIds({
  account,
  orders,
  events,
  quotes,
  snapshots,
}: {
  account: SimulatedAccount;
  orders: SimulatedOrder[];
  events: TimelineEvent[];
  quotes: OptionQuote[];
  snapshots: DailyAccountSnapshot[];
}): Set<string> {
  const ids = new Set<string>();

  for (const position of account.positions) {
    if (position.optionContractId) ids.add(position.optionContractId);
  }
  for (const snapshot of snapshots) {
    for (const position of snapshot.positions) {
      if (
        (position.assetClass === "call" || position.assetClass === "put") &&
        position.optionContractId
      ) {
        ids.add(position.optionContractId);
      }
    }
  }
  for (const order of orders) {
    if (order.optionContractId) ids.add(order.optionContractId);
  }
  for (const event of events) {
    const optionContractId = event.metadata.optionContractId;
    if (typeof optionContractId === "string" && optionContractId.trim()) {
      ids.add(optionContractId);
    }
  }
  for (const quote of quotes) ids.add(quote.contractId);

  return ids;
}

function sameOptionContract(left: OptionContract, right: OptionContract): boolean {
  return (
    left.id === right.id &&
    left.code === right.code &&
    left.simulationId === right.simulationId &&
    left.accountId === right.accountId &&
    left.underlyingTicker === right.underlyingTicker &&
    left.type === right.type &&
    Object.is(left.strike, right.strike) &&
    Object.is(left.expirationDay, right.expirationDay) &&
    left.source === right.source &&
    left.exerciseStyle === right.exerciseStyle &&
    left.multiplier === right.multiplier &&
    left.createdAt === right.createdAt
  );
}

function filterForAccountSimulation<
  T extends { accountId: string | null; simulationId: string },
>(items: T[], account: SimulatedAccount): T[] {
  return items.filter(
    (item) =>
      item.accountId === account.id && item.simulationId === account.simulationId,
  );
}

function validateUniqueSnapshotForDay(
  snapshots: DailyAccountSnapshot[],
  account: SimulatedAccount,
  day: number,
): void {
  const sameDayCount = snapshots.filter((snapshot) => snapshot.day === day).length;

  if (sameDayCount > 1) {
    throw new Error(
      `Duplicate account snapshots found for account ${account.id}, simulation ${account.simulationId}, day ${day}.`,
    );
  }
}

function cloneAccount(account: SimulatedAccount): SimulatedAccount {
  return {
    ...account,
    positions: account.positions.map(cloneNormalizedHistoricalPosition),
  };
}

function cloneSnapshot(snapshot: DailyAccountSnapshot): DailyAccountSnapshot {
  return {
    ...snapshot,
    closingPrices: { ...snapshot.closingPrices },
    positions: snapshot.positions.map(cloneNormalizedHistoricalPosition),
    pendingOrders: (snapshot.pendingOrders ?? []).map((order) => ({ ...order })),
  };
}

function cloneMarketSegment(segment: MarketSegment): MarketSegment {
  return {
    ...segment,
    scenario: { ...segment.scenario },
    tickers: [...segment.tickers],
  };
}

function cloneMarketCandle(candle: MarketCandle): MarketCandle {
  return { ...candle };
}

function cloneOrder(order: SimulatedOrder): SimulatedOrder {
  return { ...order };
}

function clonePendingOrder(order: SimulatedPendingOrder): SimulatedPendingOrder {
  return { ...order };
}

function cloneEvent(event: TimelineEvent): TimelineEvent {
  return {
    ...event,
    metadata: { ...event.metadata },
  };
}

function cloneAssumptionRevision(
  revision: SimulationAssumptionRevision,
): SimulationAssumptionRevision {
  return {
    ...revision,
    assets: revision.assets.map((asset) => ({ ...asset })),
  };
}

function uniqueTimelineEvents(events: TimelineEvent[]): TimelineEvent[] {
  const uniqueEvents = new Map<string, TimelineEvent>();
  for (const event of events) {
    uniqueEvents.set(event.id, event);
  }
  return [...uniqueEvents.values()];
}

function cloneCheckpoint(checkpoint: AccountCheckpoint): AccountCheckpoint {
  return { ...checkpoint };
}

function cloneNormalizedHistoricalPosition(
  position: SimulatedAccount["positions"][number],
): SimulatedAccount["positions"][number] {
  if (position.assetClass === "call" || position.assetClass === "put") {
    return { ...position };
  }

  return {
    ...position,
    optionContractId: position.optionContractId ?? null,
    underlyingTicker: position.underlyingTicker ?? null,
    strike: position.strike ?? null,
    expirationDay: position.expirationDay ?? null,
  };
}

function cloneOptionContract(contract: OptionContract): OptionContract {
  return { ...contract };
}

function cloneOptionQuote(quote: OptionQuote): OptionQuote {
  return { ...quote };
}
