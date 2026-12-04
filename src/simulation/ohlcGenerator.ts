import type { MarketCandle } from "./marketSegmentTypes";
import { marketCandleId } from "./marketSegmentTypes";

const MIN_PRICE = 0.01;

export function deriveStableSeed(
  mainSeed: number,
  ticker: string,
  startDay: number,
  algorithmVersion: string,
): number {
  const input = `${mainSeed}|${ticker.trim().toUpperCase()}|${startDay}|${algorithmVersion}`;
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function nextStandardNormal(random: () => number): number {
  const first = Math.max(random(), Number.EPSILON);
  const second = random();
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * second);
}

export function buildDailyCandle({
  segmentId,
  simulationId,
  accountId,
  ticker,
  day,
  open,
  close,
  effectiveVolatilityAnnual,
  rangeShock,
}: Omit<MarketCandle, "id" | "high" | "low"> & { rangeShock: number }): MarketCandle {
  if (![open, close].every((value) => Number.isFinite(value) && value > 0)) {
    throw new Error("Candle prices must be positive finite numbers.");
  }
  if (!Number.isInteger(day) || day < 1) {
    throw new Error("Candle day must be a positive integer.");
  }
  if (!Number.isFinite(effectiveVolatilityAnnual) || effectiveVolatilityAnnual < 0) {
    throw new Error("Candle volatility must be a non-negative finite number.");
  }
  if (!Number.isFinite(rangeShock)) {
    throw new Error("Candle range shock must be a finite number.");
  }
  const dailyRange =
    Math.max(open, close) *
    Math.max(0.001, effectiveVolatilityAnnual / Math.sqrt(365)) *
    (0.35 + Math.abs(rangeShock));
  const persistedOpen = roundPrice(open);
  const persistedClose = roundPrice(close);
  const high = Math.max(
    persistedOpen,
    persistedClose,
    roundPrice(Math.max(open, close) + dailyRange),
  );
  const low = Math.min(
    persistedOpen,
    persistedClose,
    roundPrice(Math.min(open, close) - dailyRange),
  );

  return {
    id: marketCandleId(segmentId, ticker, day),
    segmentId,
    simulationId,
    accountId,
    ticker,
    day,
    open: persistedOpen,
    high,
    low,
    close: persistedClose,
    effectiveVolatilityAnnual: roundSix(effectiveVolatilityAnnual),
  };
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundPrice(value: number): number {
  return Math.max(MIN_PRICE, roundCurrency(value));
}

function roundSix(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}
