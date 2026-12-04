import { describe, expect, it } from "vitest";
import {
  buildDailyCandle,
  createSeededRandom,
  deriveStableSeed,
  nextStandardNormal,
} from "../simulation/ohlcGenerator";

describe("OHLC generator", () => {
  it("derives stable ticker seeds", () => {
    expect(deriveStableSeed(20260615, "PETR4", 0, "1")).toBe(2664750491);
    expect(deriveStableSeed(20260615, "PETR4", 0, "1")).toBe(
      deriveStableSeed(20260615, "PETR4", 0, "1"),
    );
    expect(deriveStableSeed(20260615, "PETR4", 0, "1")).not.toBe(
      deriveStableSeed(20260615, "VALE3", 0, "1"),
    );
  });

  it("generates deterministic random and standard normal values", () => {
    const firstRandom = createSeededRandom(12345);
    const secondRandom = createSeededRandom(12345);

    expect([firstRandom(), firstRandom(), firstRandom()]).toEqual([
      0.9797282677609473,
      0.3067522644996643,
      0.484205421525985,
    ]);
    expect([secondRandom(), secondRandom(), secondRandom()]).toEqual([
      0.9797282677609473,
      0.3067522644996643,
      0.484205421525985,
    ]);

    const firstNormal = nextStandardNormal(createSeededRandom(54321));
    const secondNormal = nextStandardNormal(createSeededRandom(54321));
    expect(firstNormal).toBe(-1.2452473102036514);
    expect(secondNormal).toBe(-1.2452473102036514);
    expect(Number.isFinite(firstNormal)).toBe(true);
  });

  it("builds a deterministic positive candle with coherent bounds", () => {
    const input = {
      segmentId: "segment-1",
      simulationId: "sim-1",
      accountId: "account-1",
      ticker: "PETR4",
      day: 1,
      open: 32,
      close: 33.127,
      effectiveVolatilityAnnual: 0.32,
      rangeShock: 0.7,
    };

    const first = buildDailyCandle(input);
    const second = buildDailyCandle(input);

    expect(first).toEqual(second);
    expect(first.open).toBe(32);
    expect(first.close).toBe(33.13);
    expect(first.low).toBeLessThanOrEqual(Math.min(first.open, first.close));
    expect(first.high).toBeGreaterThanOrEqual(Math.max(first.open, first.close));
    expect(first.low).toBeGreaterThan(0);
  });

  it("floors every persisted OHLC price while preserving coherent bounds", () => {
    const candle = buildDailyCandle({
      segmentId: "segment-1",
      simulationId: "sim-1",
      accountId: "account-1",
      ticker: "PETR4",
      day: 1,
      open: 0.001,
      close: 0.004,
      effectiveVolatilityAnnual: 0.32,
      rangeShock: 0.7,
    });

    expect([candle.open, candle.high, candle.low, candle.close]).toEqual([
      0.01,
      0.01,
      0.01,
      0.01,
    ]);
    expect(candle.low).toBeLessThanOrEqual(Math.min(candle.open, candle.close));
    expect(candle.high).toBeGreaterThanOrEqual(Math.max(candle.open, candle.close));
  });

  it("preserves prices near the floor without breaking coherent bounds", () => {
    const candle = buildDailyCandle({
      segmentId: "segment-1",
      simulationId: "sim-1",
      accountId: "account-1",
      ticker: "PETR4",
      day: 1,
      open: 0.009,
      close: 0.014,
      effectiveVolatilityAnnual: 0.32,
      rangeShock: 0.7,
    });

    expect(candle.open).toBe(0.01);
    expect(candle.close).toBe(0.01);
    expect(candle.low).toBeGreaterThanOrEqual(0.01);
    expect(candle.low).toBeLessThanOrEqual(Math.min(candle.open, candle.close));
    expect(candle.high).toBeGreaterThanOrEqual(Math.max(candle.open, candle.close));
  });

  it("rejects invalid prices before persistence", () => {
    expect(() =>
      buildDailyCandle({
        segmentId: "segment-1",
        simulationId: "sim-1",
        accountId: "account-1",
        ticker: "PETR4",
        day: 1,
        open: 0,
        close: 32,
        effectiveVolatilityAnnual: 0.32,
        rangeShock: 0.5,
      }),
    ).toThrow("Candle prices must be positive finite numbers.");
  });

  it("rejects non-positive or fractional days", () => {
    expect(() =>
      buildDailyCandle({
        segmentId: "segment-1",
        simulationId: "sim-1",
        accountId: "account-1",
        ticker: "PETR4",
        day: 0.5,
        open: 32,
        close: 33,
        effectiveVolatilityAnnual: 0.32,
        rangeShock: 0.5,
      }),
    ).toThrow("Candle day must be a positive integer.");
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0.01])(
    "rejects invalid effective volatility %s",
    (effectiveVolatilityAnnual) => {
      expect(() =>
        buildDailyCandle({
          segmentId: "segment-1",
          simulationId: "sim-1",
          accountId: "account-1",
          ticker: "PETR4",
          day: 1,
          open: 32,
          close: 33,
          effectiveVolatilityAnnual,
          rangeShock: 0.5,
        }),
      ).toThrow("Candle volatility must be a non-negative finite number.");
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects invalid range shock %s",
    (rangeShock) => {
      expect(() =>
        buildDailyCandle({
          segmentId: "segment-1",
          simulationId: "sim-1",
          accountId: "account-1",
          ticker: "PETR4",
          day: 1,
          open: 32,
          close: 33,
          effectiveVolatilityAnnual: 0.32,
          rangeShock,
        }),
      ).toThrow("Candle range shock must be a finite number.");
    },
  );
});
