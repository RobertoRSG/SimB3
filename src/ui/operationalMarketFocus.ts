import type { SimulatedAccount, TimelineEvent } from "../account/accountTypes";

export function resolveOperationalMarketFocusTicker({
  account,
  events,
  availableTickers,
  fallbackTicker,
}: {
  account: SimulatedAccount;
  events: TimelineEvent[];
  availableTickers: readonly string[];
  fallbackTicker: string;
}): string {
  const normalizedTickers = availableTickers
    .map(normalizeTicker)
    .filter((ticker): ticker is string => ticker !== null);
  let mostRecentMatch: { event: TimelineEvent; ticker: string } | null = null;

  for (const event of events) {
    if (
      event.accountId !== account.id ||
      event.simulationId !== account.simulationId ||
      event.day > account.currentDay
    ) {
      continue;
    }

    const ticker = normalizeTicker(event.metadata.underlyingTicker) ??
      normalizeTicker(event.metadata.ticker);

    if (!ticker || !normalizedTickers.includes(ticker)) {
      continue;
    }

    if (!mostRecentMatch || compareRecency(event, mostRecentMatch.event) > 0) {
      mostRecentMatch = { event, ticker };
    }
  }

  if (mostRecentMatch) {
    return mostRecentMatch.ticker;
  }

  const normalizedFallback = normalizeTicker(fallbackTicker);
  if (normalizedFallback && normalizedTickers.includes(normalizedFallback)) {
    return normalizedFallback;
  }

  return normalizedTickers[0] ?? normalizedFallback ?? "";
}

function normalizeTicker(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toUpperCase();
  return normalized || null;
}

function compareRecency(left: TimelineEvent, right: TimelineEvent): number {
  if (left.day !== right.day) {
    return left.day - right.day;
  }

  const createdAtComparison = left.createdAt.localeCompare(right.createdAt);
  if (createdAtComparison !== 0) {
    return createdAtComparison;
  }

  return left.id.localeCompare(right.id);
}
