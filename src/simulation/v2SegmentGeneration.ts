import { createDailyAccountSnapshot } from "../account/dailyAccountSnapshot";
import { appendTimelineEvent } from "../account/timeline";
import type {
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrder,
  TimelineEvent,
} from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import type { CatalogAsset } from "../catalog/assetCatalog";
import { createLocalId } from "../domain/ids";
import type { ScenarioKind } from "../domain/types";
import type { OptionContract, OptionQuote } from "../options/optionTypes";
import type { MarketCandle, MarketSegment } from "./marketSegmentTypes";
import { getScenarioPreset } from "./scenarioPresets";
import { generateSyntheticMarketSegment } from "./syntheticMarket";

export interface V2SegmentGenerationState {
  simulatedAccounts: SimulatedAccount[];
  simulatedOrders: SimulatedOrder[];
  pendingOrders: SimulatedPendingOrder[];
  marketSegments: MarketSegment[];
  marketCandles: MarketCandle[];
  dailyAccountSnapshots: DailyAccountSnapshot[];
  timelineEvents: TimelineEvent[];
  optionContracts: OptionContract[];
  optionQuotes: OptionQuote[];
}

export interface BuildV2SegmentGenerationStateInput {
  account: SimulatedAccount;
  scenarioKind: ScenarioKind;
  durationDaysInput: string;
  seedInput: string;
  assets: readonly Readonly<CatalogAsset>[];
  riskFreeRate: number;
  simulatedAccounts: SimulatedAccount[];
  simulatedOrders?: SimulatedOrder[];
  pendingOrders?: SimulatedPendingOrder[];
  marketSegments: MarketSegment[];
  marketCandles: MarketCandle[];
  dailyAccountSnapshots: DailyAccountSnapshot[];
  optionContracts?: OptionContract[];
  optionQuotes?: OptionQuote[];
  timelineEvents: TimelineEvent[];
  createdAt?: string;
}

export function buildV2SegmentGenerationState({
  account,
  scenarioKind,
  durationDaysInput,
  seedInput,
  assets,
  riskFreeRate,
  simulatedAccounts,
  simulatedOrders = [],
  pendingOrders = [],
  marketSegments,
  marketCandles,
  dailyAccountSnapshots,
  optionContracts = [],
  optionQuotes = [],
  timelineEvents,
  createdAt = new Date().toISOString(),
}: BuildV2SegmentGenerationStateInput): V2SegmentGenerationState {
  const activeSegment = findActiveMarketSegment(account, marketSegments);
  if (activeSegment && activeSegment.revealedThroughDay < activeSegment.endDay) {
    throw new Error(
      "Existe um futuro reservado. Conclua ou descarte o segmento atual antes de gerar outro.",
    );
  }

  const durationDays = Number.parseInt(durationDaysInput, 10);
  const seed = Number.parseInt(seedInput, 10);
  if (!Number.isFinite(riskFreeRate)) {
    throw new Error("A taxa livre de risco resolvida deve ser finita.");
  }
  const scenario = { ...getScenarioPreset(scenarioKind), durationDays };
  const generated = generateSyntheticMarketSegment({
    simulationId: account.simulationId,
    accountId: account.id,
    startDay: account.currentDay,
    durationDays,
    seed,
    scenario,
    assets,
    initialPrices: buildInitialMarketPrices(account, marketCandles, assets),
    createdAt,
  });
  const baselineSnapshot = createDailyAccountSnapshot({
    account,
    day: account.currentDay,
    segmentId: null,
    closingPrices: buildConfirmedPricesForAccount(account, marketCandles, assets),
    pendingOrders: filterAccountScopedItems(pendingOrders, account),
    createdAt,
  });
  const event: TimelineEvent = {
    id: createLocalId("event"),
    simulationId: account.simulationId,
    accountId: account.id,
    day: account.currentDay,
    kind: "segment_generated",
    label: "Segmento gerado",
    detail: `Futuro reservado ate o dia ${generated.segment.endDay}.`,
    cashImpact: 0,
    portfolioValueAfter: baselineSnapshot.equity,
    createdAt,
    metadata: { segmentId: generated.segment.id, durationDays, seed, scenarioKind },
  };

  return {
    simulatedAccounts: replaceAccount(simulatedAccounts, account),
    simulatedOrders,
    pendingOrders,
    marketSegments: [...marketSegments, generated.segment],
    marketCandles: [...marketCandles, ...generated.candles],
    dailyAccountSnapshots: upsertSnapshot(dailyAccountSnapshots, baselineSnapshot),
    timelineEvents: appendTimelineEvent(timelineEvents, event),
    optionContracts,
    optionQuotes,
  };
}

function findActiveMarketSegment(
  account: SimulatedAccount,
  segments: readonly MarketSegment[],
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

function replaceAccount(
  accounts: readonly SimulatedAccount[],
  nextAccount: SimulatedAccount,
): SimulatedAccount[] {
  return accounts.map((account) => (account.id === nextAccount.id ? nextAccount : account));
}

function upsertSnapshot(
  snapshots: readonly DailyAccountSnapshot[],
  nextSnapshot: DailyAccountSnapshot,
): DailyAccountSnapshot[] {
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

function buildInitialMarketPrices(
  account: SimulatedAccount,
  candles: readonly MarketCandle[],
  assets: readonly Readonly<CatalogAsset>[],
): Record<string, number> {
  return Object.fromEntries(
    assets.map((asset) => [
      asset.ticker,
      findLatestConfirmedClose(account, candles, asset.ticker) ?? asset.syntheticPrice,
    ]),
  );
}

function buildConfirmedPricesForAccount(
  account: SimulatedAccount,
  candles: readonly MarketCandle[],
  assets: readonly Readonly<CatalogAsset>[],
): Record<string, number> {
  return buildInitialMarketPrices(account, candles, assets);
}

function findLatestConfirmedClose(
  account: SimulatedAccount,
  candles: readonly MarketCandle[],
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

function filterAccountScopedItems<T extends { accountId: string | null; simulationId: string }>(
  items: readonly T[],
  account: SimulatedAccount,
): T[] {
  return items.filter(
    (item) => item.accountId === account.id && item.simulationId === account.simulationId,
  );
}
