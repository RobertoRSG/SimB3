import { createLocalId } from "../domain/ids";
import type { Simulation } from "../domain/types";
import type { OptionQuote } from "../options/optionTypes";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import type { SimulatedAccount, TimelineEvent } from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import { appendTimelineEvent } from "../account/timeline";
import { discardReservedFuture } from "../account/timelineResume";
import { ASSET_CATALOG, type CatalogAsset } from "../catalog/assetCatalog";
import type { AssetAssumption, SimulationAssumptionRevision } from "./assumptionTypes";
import {
  createSimulationAssumptionRevision,
  isCanonicalIsoUtcTimestamp,
  resolveSimulationAssumptionRevision,
} from "./simulationAssumptions";

export interface AssumptionChangeValues {
  riskFreeRate: number;
  assets: AssetAssumption[];
}

export interface ApplyAssumptionChangeInput {
  simulation: Simulation;
  account: SimulatedAccount | null;
  revisions: SimulationAssumptionRevision[];
  values: AssumptionChangeValues;
  marketSegments: MarketSegment[];
  marketCandles: MarketCandle[];
  pendingOrders: SimulatedPendingOrder[];
  timelineEvents: TimelineEvent[];
  optionQuotes: OptionQuote[];
  createdAt?: string;
  revisionId?: string;
}

export interface ApplyAssumptionChangeResult {
  simulation: Simulation;
  assumptionRevisions: SimulationAssumptionRevision[];
  marketSegments: MarketSegment[];
  marketCandles: MarketCandle[];
  pendingOrders: SimulatedPendingOrder[];
  timelineEvents: TimelineEvent[];
  optionQuotes: OptionQuote[];
  revision: SimulationAssumptionRevision;
  discardedReservedFuture: boolean;
}

export interface DiscardAccountReservedFutureInput {
  account: SimulatedAccount;
  marketSegments: MarketSegment[];
  marketCandles: MarketCandle[];
  pendingOrders: SimulatedPendingOrder[];
  timelineEvents: TimelineEvent[];
  assumptionRevisionId?: string;
  cause?: string;
  createdAt?: string;
}

export interface DiscardAccountReservedFutureResult {
  marketSegments: MarketSegment[];
  marketCandles: MarketCandle[];
  pendingOrders: SimulatedPendingOrder[];
  timelineEvents: TimelineEvent[];
  discardedReservedFuture: boolean;
}

export function discardAccountReservedFuture({
  account,
  marketSegments,
  marketCandles,
  pendingOrders,
  timelineEvents,
  assumptionRevisionId,
  cause,
  createdAt = new Date().toISOString(),
}: DiscardAccountReservedFutureInput): DiscardAccountReservedFutureResult {
  const accountSegments = filterAccountScopedItems(marketSegments, account);
  const accountCandles = filterAccountScopedItems(marketCandles, account);
  const discarded = discardReservedFuture({
    segments: accountSegments,
    candles: accountCandles,
    afterDay: account.currentDay,
  });
  const nextPendingOrders = pendingOrders.map((order) => {
    if (
      order.accountId !== account.id ||
      order.simulationId !== account.simulationId ||
      order.createdDay <= account.currentDay ||
      order.status !== "pending"
    ) {
      return order;
    }

    return {
      ...order,
      status: "discarded" as const,
      updatedAt: createdAt,
      filledDay: null,
      filledPrice: null,
      filledOrderId: null,
      filledSegmentId: null,
      filledCandleId: null,
      cancelledAt: null,
      discardedAt: createdAt,
    };
  });
  const hasFuturePending = nextPendingOrders.some(
    (order, index) => order !== pendingOrders[index],
  );
  const discardedReservedFuture =
    marketDiscardChanged(accountSegments, discarded.segments, accountCandles, discarded.candles) ||
    hasFuturePending;
  const event: TimelineEvent = {
    id: createLocalId("event"),
    simulationId: account.simulationId,
    accountId: account.id,
    day: account.currentDay,
    kind: "future_discarded",
    label: "Futuro descartado",
    detail: `Candles posteriores ao dia ${account.currentDay} foram descartados.`,
    cashImpact: 0,
    portfolioValueAfter: null,
    createdAt,
    metadata: {
      discardedAfterDay: account.currentDay,
      ...(assumptionRevisionId ? { assumptionRevisionId } : {}),
      ...(cause ? { cause } : {}),
    },
  };

  return {
    marketSegments: mergeAccountScopedItems(marketSegments, discarded.segments, account),
    marketCandles: mergeAccountScopedItems(marketCandles, discarded.candles, account),
    pendingOrders: nextPendingOrders,
    timelineEvents: discardedReservedFuture
      ? appendTimelineEvent(timelineEvents, event)
      : timelineEvents,
    discardedReservedFuture,
  };
}

export function applyAssumptionChange(
  input: ApplyAssumptionChangeInput,
): ApplyAssumptionChangeResult {
  const requestedCreatedAt = input.createdAt ?? new Date().toISOString();
  if (!isCanonicalIsoUtcTimestamp(requestedCreatedAt)) {
    throw new Error("Assumption revision createdAt must be a canonical ISO UTC timestamp.");
  }
  const confirmedDay = input.account?.currentDay ?? 0;
  const effectiveFromDay = confirmedDay + 1;
  const previousRevision = resolveSimulationAssumptionRevision(
    input.revisions,
    input.simulation.id,
    effectiveFromDay,
  );
  const createdAt = advanceCreatedAtAfterSameDayRevision(
    requestedCreatedAt,
    previousRevision,
    effectiveFromDay,
  );
  const nextSimulation: Simulation = {
    ...input.simulation,
    riskFreeRate: input.values.riskFreeRate,
    updatedAt: createdAt,
  };
  const revision = createSimulationAssumptionRevision({
    simulation: nextSimulation,
    assets: materializeFactoryAssets(input.values.assets),
    effectiveFromDay,
    previousRevisionId: previousRevision.id,
    createdAt,
    id: input.revisionId,
  });
  const changedFields = collectChangedFields(previousRevision, revision);

  if (changedFields.length === 0) {
    throw new Error("Assumption change must modify at least one value.");
  }

  const discarded = input.account
    ? discardAccountReservedFuture({
        account: input.account,
        marketSegments: input.marketSegments,
        marketCandles: input.marketCandles,
        pendingOrders: input.pendingOrders,
        timelineEvents: input.timelineEvents,
        assumptionRevisionId: revision.id,
        cause: "assumptions_changed",
        createdAt,
      })
    : {
        marketSegments: input.marketSegments,
        marketCandles: input.marketCandles,
        pendingOrders: input.pendingOrders,
        timelineEvents: input.timelineEvents,
        discardedReservedFuture: false,
      };
  const changeEvent: TimelineEvent = {
    id: createLocalId("event"),
    simulationId: input.simulation.id,
    accountId: input.account?.id ?? null,
    day: confirmedDay,
    kind: "assumptions_changed",
    label: "Premissas alteradas",
    detail: `Premissas alteradas com vigencia a partir do dia ${effectiveFromDay}: ${changedFields
      .map((field) => `${field.label}: ${formatPercent(field.previous)} -> ${formatPercent(field.next)}`)
      .join("; ")}.`,
    cashImpact: 0,
    portfolioValueAfter: null,
    createdAt,
    metadata: {
      assumptionRevisionId: revision.id,
      effectiveFromDay,
      previousRevisionId: previousRevision.id,
      changedFieldCount: changedFields.length,
      discardedReservedFuture: discarded.discardedReservedFuture,
    },
  };

  return {
    simulation: nextSimulation,
    assumptionRevisions: [
      ...input.revisions.map(cloneRevision),
      cloneRevision(revision),
    ],
    marketSegments: discarded.marketSegments,
    marketCandles: discarded.marketCandles,
    pendingOrders: discarded.pendingOrders,
    timelineEvents: appendTimelineEvent(discarded.timelineEvents, changeEvent),
    optionQuotes:
      input.account && discarded.discardedReservedFuture
        ? mergeAccountScopedItems(
            input.optionQuotes,
            filterAccountScopedItems(input.optionQuotes, input.account).filter(
              (quote) => quote.day <= input.account!.currentDay,
            ),
            input.account,
          )
        : input.optionQuotes,
    revision: cloneRevision(revision),
    discardedReservedFuture: discarded.discardedReservedFuture,
  };
}

function advanceCreatedAtAfterSameDayRevision(
  requestedCreatedAt: string,
  previousRevision: SimulationAssumptionRevision,
  effectiveFromDay: number,
): string {
  if (
    previousRevision.effectiveFromDay !== effectiveFromDay ||
    requestedCreatedAt > previousRevision.createdAt
  ) {
    return requestedCreatedAt;
  }

  const previousTimestamp = Date.parse(previousRevision.createdAt);
  return Number.isFinite(previousTimestamp)
    ? new Date(previousTimestamp + 1).toISOString()
    : requestedCreatedAt;
}

interface ChangedField {
  key: string;
  label: string;
  previous: number;
  next: number;
}

function collectChangedFields(
  previousRevision: SimulationAssumptionRevision,
  revision: SimulationAssumptionRevision,
): ChangedField[] {
  const fields: ChangedField[] = [];
  if (previousRevision.riskFreeRate !== revision.riskFreeRate) {
    fields.push({
      key: "0:riskFreeRate",
      label: "Taxa livre de risco",
      previous: previousRevision.riskFreeRate,
      next: revision.riskFreeRate,
    });
  }

  const previousAssets = new Map(
    previousRevision.assets.map((asset) => [asset.ticker, asset] as const),
  );
  for (const asset of revision.assets) {
    const previousAsset = previousAssets.get(asset.ticker);
    if (!previousAsset) continue;
    if (previousAsset.driftAnnual !== asset.driftAnnual) {
      fields.push({
        key: `1:${asset.ticker}:driftAnnual`,
        label: `${asset.ticker} Tendência anual`,
        previous: previousAsset.driftAnnual,
        next: asset.driftAnnual,
      });
    }
    if (previousAsset.volatilityAnnual !== asset.volatilityAnnual) {
      fields.push({
        key: `1:${asset.ticker}:volatilityAnnual`,
        label: `${asset.ticker} volatilidade anual`,
        previous: previousAsset.volatilityAnnual,
        next: asset.volatilityAnnual,
      });
    }
  }

  return fields.sort((left, right) => compareCodeUnits(left.key, right.key));
}

function filterAccountScopedItems<
  T extends { accountId: string | null; simulationId: string },
>(items: T[], account: SimulatedAccount): T[] {
  return items.filter(
    (item) =>
      item.accountId === account.id && item.simulationId === account.simulationId,
  );
}

function mergeAccountScopedItems<
  T extends { accountId: string | null; simulationId: string },
>(existing: T[], replacements: T[], account: SimulatedAccount): T[] {
  return [
    ...existing.filter(
      (item) =>
        item.accountId !== account.id || item.simulationId !== account.simulationId,
    ),
    ...replacements,
  ];
}

function cloneRevision(
  revision: SimulationAssumptionRevision,
): SimulationAssumptionRevision {
  return {
    ...revision,
    assets: revision.assets.map((asset) => ({ ...asset })),
  };
}

function materializeFactoryAssets(assets: AssetAssumption[]): CatalogAsset[] {
  return assets.map((asset) => ({
    ...(ASSET_CATALOG.find((catalogAsset) => catalogAsset.ticker === asset.ticker) ??
      ASSET_CATALOG[0]),
    ...asset,
  }));
}

function marketDiscardChanged(
  previousSegments: MarketSegment[],
  nextSegments: MarketSegment[],
  previousCandles: MarketCandle[],
  nextCandles: MarketCandle[],
): boolean {
  if (previousCandles.length !== nextCandles.length) return true;
  if (previousSegments.length !== nextSegments.length) return true;

  return previousSegments.some((segment, index) => {
    const nextSegment = nextSegments[index];
    return (
      segment.id !== nextSegment.id ||
      segment.endDay !== nextSegment.endDay ||
      segment.revealedThroughDay !== nextSegment.revealedThroughDay ||
      segment.status !== nextSegment.status
    );
  });
}

function compareCodeUnits(left: string, right: string): number {
  return left === right ? 0 : left < right ? -1 : 1;
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}
