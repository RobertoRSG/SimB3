import type { ScenarioKind } from "../domain/types";

export const MARKET_ALGORITHM_VERSION = "1" as const;

export type MarketSegmentStatus = "reserved" | "playing" | "paused" | "completed";

export interface MarketScenarioSnapshot {
  id: string;
  name: string;
  kind: ScenarioKind;
  driftAnnual: number;
  volatilityAnnual: number;
  shockDay: number | null;
  shockPercent: number | null;
  volatilityShiftPercent: number | null;
}

export interface MarketSegment {
  id: string;
  simulationId: string;
  accountId: string;
  startDay: number;
  endDay: number;
  scenario: MarketScenarioSnapshot;
  seed: number;
  algorithmVersion: typeof MARKET_ALGORITHM_VERSION;
  tickers: string[];
  revealedThroughDay: number;
  status: MarketSegmentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MarketCandle {
  id: string;
  segmentId: string;
  simulationId: string;
  accountId: string;
  ticker: string;
  day: number;
  open: number;
  high: number;
  low: number;
  close: number;
  effectiveVolatilityAnnual: number;
}

export function marketCandleId(segmentId: string, ticker: string, day: number): string {
  return `${segmentId}:${ticker}:${day}`;
}
