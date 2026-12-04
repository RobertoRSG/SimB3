import type { DailyAccountSnapshot, SimulatedAccount } from "../account/accountTypes";
import {
  createDailyAccountSnapshot,
  restoreAccountFromSnapshot,
} from "../account/dailyAccountSnapshot";
import type { MarketCandle, MarketSegment } from "./marketSegmentTypes";

export interface PlaybackResult {
  account: SimulatedAccount;
  segment: MarketSegment;
  snapshots: DailyAccountSnapshot[];
  confirmedCandles: MarketCandle[];
}

export function revealNextMarketDay({
  account,
  segment,
  candles,
  snapshots,
  updatedAt = new Date().toISOString(),
  playing = false,
}: {
  account: SimulatedAccount;
  segment: MarketSegment;
  candles: MarketCandle[];
  snapshots: DailyAccountSnapshot[];
  updatedAt?: string;
  playing?: boolean;
}): PlaybackResult {
  if (segment.status === "completed" || segment.revealedThroughDay >= segment.endDay) {
    throw new Error("Market segment is already completed.");
  }

  validateAccountSegmentBoundary(account, segment);

  const nextDay = segment.revealedThroughDay + 1;
  const dayCandles = candles.filter(
    (candle) => candle.segmentId === segment.id && candle.day === nextDay,
  );
  validateDayCandles({ segment, dayCandles, day: nextDay });

  const closingPrices = Object.fromEntries(
    dayCandles.map((candle) => [candle.ticker, candle.close]),
  );
  const snapshot = createDailyAccountSnapshot({
    account,
    day: nextDay,
    segmentId: segment.id,
    closingPrices,
    createdAt: updatedAt,
  });
  const completed = nextDay === segment.endDay;

  return {
    account: restoreAccountFromSnapshot(account, snapshot),
    segment: {
      ...segment,
      revealedThroughDay: nextDay,
      status: completed ? "completed" : playing ? "playing" : "paused",
      updatedAt,
    },
    snapshots: replaceSnapshot(snapshots, snapshot).sort(compareSnapshots),
    confirmedCandles: candles
      .filter((candle) => candle.segmentId === segment.id && candle.day <= nextDay)
      .map((candle) => ({ ...candle }))
      .sort(compareCandles),
  };
}

export function revealMarketToEnd({
  account,
  segment,
  candles,
  snapshots,
  updatedAtForDay = () => new Date().toISOString(),
}: {
  account: SimulatedAccount;
  segment: MarketSegment;
  candles: MarketCandle[];
  snapshots: DailyAccountSnapshot[];
  updatedAtForDay?: (day: number) => string;
}): PlaybackResult {
  let result: PlaybackResult = {
    account,
    segment,
    snapshots: snapshots.map((snapshot) => cloneSnapshot(snapshot)),
    confirmedCandles: candles
      .filter((candle) => candle.segmentId === segment.id && candle.day <= segment.revealedThroughDay)
      .map((candle) => ({ ...candle }))
      .sort(compareCandles),
  };

  while (result.segment.revealedThroughDay < result.segment.endDay) {
    result = revealNextMarketDay({
      account: result.account,
      segment: result.segment,
      candles,
      snapshots: result.snapshots,
      updatedAt: updatedAtForDay(result.segment.revealedThroughDay + 1),
      playing: true,
    });
  }

  return result;
}

function validateAccountSegmentBoundary(
  account: SimulatedAccount,
  segment: MarketSegment,
): void {
  if (account.id !== segment.accountId) {
    throw new Error(
      `Account ${account.id} does not match market segment account ${segment.accountId}.`,
    );
  }

  if (account.simulationId !== segment.simulationId) {
    throw new Error(
      `Account simulation ${account.simulationId} does not match market segment simulation ${segment.simulationId}.`,
    );
  }

  if (account.currentDay !== segment.revealedThroughDay) {
    throw new Error(
      `Account current day ${account.currentDay} must match market segment revealed through day ${segment.revealedThroughDay} before revealing the next day.`,
    );
  }
}

function validateDayCandles({
  segment,
  dayCandles,
  day,
}: {
  segment: MarketSegment;
  dayCandles: MarketCandle[];
  day: number;
}): void {
  const expectedTickers = new Set(segment.tickers);
  const seenTickers = new Set<string>();

  for (const candle of dayCandles) {
    if (candle.accountId !== segment.accountId) {
      throw new Error(
        `Market candle ${candle.id} belongs to account ${candle.accountId}, expected ${segment.accountId}.`,
      );
    }

    if (candle.simulationId !== segment.simulationId) {
      throw new Error(
        `Market candle ${candle.id} belongs to simulation ${candle.simulationId}, expected ${segment.simulationId}.`,
      );
    }

    if (!expectedTickers.has(candle.ticker)) {
      throw new Error(
        `Market candle ${candle.id} has unexpected ticker ${candle.ticker} for segment ${segment.id} day ${day}.`,
      );
    }

    if (seenTickers.has(candle.ticker)) {
      throw new Error(
        `Market segment ${segment.id} has duplicate candle for ticker ${candle.ticker} on day ${day}.`,
      );
    }

    seenTickers.add(candle.ticker);
  }

  for (const ticker of segment.tickers) {
    if (!seenTickers.has(ticker)) {
      throw new Error(`Market segment is missing candles for day ${day}.`);
    }
  }

  if (dayCandles.length !== segment.tickers.length) {
    throw new Error(`Market segment is missing candles for day ${day}.`);
  }
}

function replaceSnapshot(
  snapshots: DailyAccountSnapshot[],
  replacement: DailyAccountSnapshot,
): DailyAccountSnapshot[] {
  return [
    ...snapshots
      .filter((snapshot) => {
        const sameAccountDay =
          snapshot.accountId === replacement.accountId && snapshot.day === replacement.day;

        if (!sameAccountDay) {
          return true;
        }

        if (
          snapshot.segmentId !== replacement.segmentId &&
          snapshot.segmentId !== null &&
          replacement.segmentId !== null
        ) {
          throw new Error(
            `Cannot replace snapshot ${snapshot.id} for account ${replacement.accountId} day ${replacement.day} from segment ${snapshot.segmentId} with segment ${replacement.segmentId}.`,
          );
        }

        return false;
      })
      .map((snapshot) => cloneSnapshot(snapshot)),
    cloneSnapshot(replacement),
  ];
}

function compareSnapshots(
  left: DailyAccountSnapshot,
  right: DailyAccountSnapshot,
): number {
  return (
    left.accountId.localeCompare(right.accountId) ||
    left.day - right.day ||
    compareNullableString(left.segmentId, right.segmentId) ||
    left.id.localeCompare(right.id)
  );
}

function compareCandles(left: MarketCandle, right: MarketCandle): number {
  return left.day - right.day || left.ticker.localeCompare(right.ticker);
}

function compareNullableString(left: string | null, right: string | null): number {
  if (left === right) {
    return 0;
  }

  if (left === null) {
    return -1;
  }

  if (right === null) {
    return 1;
  }

  return left.localeCompare(right);
}

function cloneSnapshot(snapshot: DailyAccountSnapshot): DailyAccountSnapshot {
  return {
    ...snapshot,
    closingPrices: { ...snapshot.closingPrices },
    positions: snapshot.positions.map((position) => ({ ...position })),
    pendingOrders: (snapshot.pendingOrders ?? []).map((order) => ({ ...order })),
  };
}
