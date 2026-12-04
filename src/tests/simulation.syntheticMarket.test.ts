import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { getScenarioPreset } from "../simulation/scenarioPresets";
import { generateSyntheticMarketSegment } from "../simulation/syntheticMarket";
import { MARKET_ALGORITHM_VERSION, marketCandleId } from "../simulation/marketSegmentTypes";

describe("continuous market contracts", () => {
  it("uses a stable algorithm version and candle identity", () => {
    expect(MARKET_ALGORITHM_VERSION).toBe("1");
    expect(marketCandleId("segment-1", "PETR4", 12)).toBe("segment-1:PETR4:12");
  });
});

describe("synthetic market segment generation", () => {
  const input = {
    simulationId: "sim-1",
    accountId: "account-1",
    startDay: 0,
    durationDays: 3,
    seed: 20260615,
    scenario: { ...getScenarioPreset("gradual_up"), durationDays: 3 },
    assets: ASSET_CATALOG.slice(0, 2),
    initialPrices: { PETR4: 32, VALE3: 62 },
    segmentId: "segment-1",
    createdAt: "2026-06-15T12:00:00.000Z",
  };

  it("creates a reserved multi-asset segment and snapshots its scenario", () => {
    const result = generateSyntheticMarketSegment(input);

    expect(result.segment).toMatchObject({
      id: "segment-1",
      startDay: 0,
      endDay: 3,
      revealedThroughDay: 0,
      status: "reserved",
      seed: 20260615,
      algorithmVersion: "1",
      tickers: ["PETR4", "VALE3"],
      createdAt: "2026-06-15T12:00:00.000Z",
      updatedAt: "2026-06-15T12:00:00.000Z",
      scenario: {
        id: "scenario-gradual_up",
        name: "Alta gradual",
        kind: "gradual_up",
        driftAnnual: 0.18,
        volatilityAnnual: 0.24,
        shockDay: null,
        shockPercent: null,
        volatilityShiftPercent: null,
      },
    });
    expect(result.candles).toHaveLength(6);
    expect(
      result.candles.filter((candle) => candle.ticker === "PETR4").map((candle) => candle.day),
    ).toEqual([1, 2, 3]);
  });

  it("is deterministic while keeping distinct paths and continuous opens", () => {
    const first = generateSyntheticMarketSegment(input);
    const second = generateSyntheticMarketSegment(input);
    const petrCandles = first.candles.filter((candle) => candle.ticker === "PETR4");
    const valeCandles = first.candles.filter((candle) => candle.ticker === "VALE3");

    expect(first).toEqual(second);
    expect(Math.sign(petrCandles[0].close - petrCandles[0].open)).toBe(
      Math.sign(valeCandles[0].close - valeCandles[0].open),
    );
    expect(petrCandles[1].open).toBe(petrCandles[0].close);
    expect(valeCandles[1].open).toBe(valeCandles[0].close);
    expect(valeCandles.map((item) => item.close)).not.toEqual(
      petrCandles.map((item) => item.close),
    );
  });

  it("preserves the default golden and changes candles for customized asset risk values", () => {
    const defaultResult = generateSyntheticMarketSegment(input);
    const customizedAssets = input.assets.map((asset) =>
      asset.ticker === "PETR4"
        ? { ...asset, volatilityAnnual: 0.61, driftAnnual: -0.14 }
        : asset,
    );
    const customizedResult = generateSyntheticMarketSegment({
      ...input,
      assets: customizedAssets,
    });

    expect(
      defaultResult.candles
        .filter((candle) => candle.ticker === "PETR4")
        .map(({ day, open, high, low, close, effectiveVolatilityAnnual }) => ({
          day,
          open,
          high,
          low,
          close,
          effectiveVolatilityAnnual,
        })),
    ).toEqual([
      { day: 1, open: 32, high: 32.61, low: 30.62, close: 31.23, effectiveVolatilityAnnual: 0.28 },
      { day: 2, open: 31.23, high: 31.59, low: 30.72, close: 31.08, effectiveVolatilityAnnual: 0.28 },
      { day: 3, open: 31.08, high: 32.34, low: 29.98, close: 31.23, effectiveVolatilityAnnual: 0.28 },
    ]);
    expect(
      customizedResult.candles.filter((candle) => candle.ticker === "PETR4"),
    ).not.toEqual(defaultResult.candles.filter((candle) => candle.ticker === "PETR4"));
    expect(
      customizedResult.candles.find(
        (candle) => candle.ticker === "PETR4" && candle.day === 1,
      )?.effectiveVolatilityAnnual,
    ).toBe(0.425);
  });

  it("keeps a majority of daily return directions aligned for a fixed longer segment", () => {
    const result = generateSyntheticMarketSegment({ ...input, durationDays: 60 });
    const petrCandles = result.candles.filter((candle) => candle.ticker === "PETR4");
    const valeCandles = result.candles.filter((candle) => candle.ticker === "VALE3");
    const alignedDays = petrCandles.filter(
      (candle, index) =>
        Math.sign(candle.close - candle.open) ===
        Math.sign(valeCandles[index].close - valeCandles[index].open),
    ).length;

    expect(alignedDays / petrCandles.length).toBeGreaterThan(0.5);
  });

  it("generates the same persistable result regardless of asset order", () => {
    const forward = generateSyntheticMarketSegment(input);
    const reversed = generateSyntheticMarketSegment({ ...input, assets: [...input.assets].reverse() });

    expect(reversed).toEqual(forward);
  });

  it("uses the catalog price when an initial price override is absent", () => {
    const result = generateSyntheticMarketSegment({
      ...input,
      assets: ASSET_CATALOG.slice(0, 1),
      initialPrices: {},
    });

    expect(result.candles[0].open).toBe(ASSET_CATALOG[0].syntheticPrice);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid duration %s",
    (durationDays) => {
    expect(() => generateSyntheticMarketSegment({ ...input, durationDays })).toThrow(
      "Segment duration must be a positive integer.",
    );
    },
  );

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])("rejects invalid seed %s", (seed) => {
    expect(() => generateSyntheticMarketSegment({ ...input, seed })).toThrow(
      "Segment seed must be a non-negative integer.",
    );
  });

  it("rejects an empty asset list", () => {
    expect(() => generateSyntheticMarketSegment({ ...input, assets: [] })).toThrow(
      "Segment requires at least one catalog asset.",
    );
  });

  it("rejects duplicate normalized asset tickers", () => {
    expect(() =>
      generateSyntheticMarketSegment({
        ...input,
        assets: [ASSET_CATALOG[0], { ...ASSET_CATALOG[0], ticker: " petr4 " }],
      }),
    ).toThrow('Segment asset tickers must be unique after normalization: PETR4.');
  });

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid start day %s",
    (startDay) => {
      expect(() => generateSyntheticMarketSegment({ ...input, startDay })).toThrow(
        "Segment start day must be a non-negative safe integer.",
      );
    },
  );

  it("rejects a duration that produces an unsafe end day", () => {
    expect(() =>
      generateSyntheticMarketSegment({
        ...input,
        startDay: Number.MAX_SAFE_INTEGER,
        durationDays: 1,
      }),
    ).toThrow("Segment end day must be a safe integer.");
  });

  it.each([
    ["driftAnnual", Number.NaN, "Asset PETR4 driftAnnual must be finite."],
    ["driftAnnual", Number.POSITIVE_INFINITY, "Asset PETR4 driftAnnual must be finite."],
    ["volatilityAnnual", Number.NaN, "Asset PETR4 volatilityAnnual must be a non-negative finite number."],
    ["volatilityAnnual", -0.01, "Asset PETR4 volatilityAnnual must be a non-negative finite number."],
  ] as const)("rejects invalid asset %s %s", (field, value, message) => {
    expect(() =>
      generateSyntheticMarketSegment({
        ...input,
        assets: [{ ...ASSET_CATALOG[0], [field]: value }],
      }),
    ).toThrow(message);
  });

  it.each([
    ["driftAnnual", Number.NaN, "Scenario driftAnnual must be finite."],
    ["volatilityAnnual", Number.NaN, "Scenario volatilityAnnual must be a non-negative finite number."],
    ["volatilityAnnual", -0.01, "Scenario volatilityAnnual must be a non-negative finite number."],
    ["volatilityShiftPercent", Number.POSITIVE_INFINITY, "Scenario volatilityShiftPercent must be finite when present."],
    ["shockDay", Number.NaN, "Scenario shockDay must be finite when present."],
    ["shockPercent", Number.NaN, "Scenario shockPercent must be finite when present."],
    ["shockPercent", Number.POSITIVE_INFINITY, "Scenario shockPercent must be finite when present."],
    ["shockPercent", -1, "Scenario shockPercent must be greater than -1 when present."],
  ] as const)("rejects invalid scenario %s %s", (field, value, message) => {
    expect(() =>
      generateSyntheticMarketSegment({
        ...input,
        scenario: { ...input.scenario, [field]: value },
      }),
    ).toThrow(message);
  });

  it.each([-1, 0, 1.5, 4])("rejects shock day outside the segment range: %s", (shockDay) => {
    expect(() =>
      generateSyntheticMarketSegment({
        ...input,
        scenario: { ...input.scenario, shockDay },
      }),
    ).toThrow("Scenario shockDay must be a safe integer between 1 and segment duration.");
  });

  it("rejects a non-finite effective volatility", () => {
    expect(() =>
      generateSyntheticMarketSegment({
        ...input,
        assets: [{ ...ASSET_CATALOG[0], volatilityAnnual: Number.MAX_VALUE }],
        scenario: { ...input.scenario, volatilityAnnual: Number.MAX_VALUE },
      }),
    ).toThrow("Effective volatility must be a non-negative finite number for PETR4.");
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid initial price %s",
    (price) => {
      expect(() =>
        generateSyntheticMarketSegment({
          ...input,
          assets: ASSET_CATALOG.slice(0, 1),
          initialPrices: { PETR4: price },
        }),
      ).toThrow("Initial market prices must be positive finite numbers.");
    },
  );
});
