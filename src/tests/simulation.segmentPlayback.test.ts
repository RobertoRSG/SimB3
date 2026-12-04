import { describe, expect, it } from "vitest";
import type { DailyAccountSnapshot, SimulatedAccount } from "../account/accountTypes";
import { createDailyAccountSnapshot } from "../account/dailyAccountSnapshot";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import { revealMarketToEnd, revealNextMarketDay } from "../simulation/segmentPlayback";

const createdAt = "2026-06-15T12:00:00.000Z";

function createAccount(): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta simulada",
    initialCapital: 10000,
    cashBalance: 6000,
    currentDay: 0,
    positions: [
      {
        id: "position-1",
        accountId: "account-1",
        ticker: "PETR4",
        name: "PETR4 sintetica",
        assetClass: "stock",
        sector: "Energia",
        quantity: 100,
        averagePrice: 30,
        lastPrice: 30,
        volatilityAnnual: 0.32,
        driftAnnual: 0.06,
        openedAtDay: 0,
        updatedAtDay: 0,
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      },
      {
        id: "position-2",
        accountId: "account-1",
        ticker: "VALE3",
        name: "VALE3 sintetica",
        assetClass: "stock",
        sector: "Materiais",
        quantity: 10,
        averagePrice: 60,
        lastPrice: 60,
        volatilityAnnual: 0.28,
        driftAnnual: 0.04,
        openedAtDay: 0,
        updatedAtDay: 0,
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      },
    ],
    createdAt,
    updatedAt: createdAt,
  };
}

function createSegment(overrides: Partial<MarketSegment> = {}): MarketSegment {
  return {
    id: "segment-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    startDay: 0,
    endDay: 3,
    scenario: {
      id: "calm_sideways",
      name: "Lateral calmo",
      kind: "calm_sideways",
      driftAnnual: 0,
      volatilityAnnual: 0.2,
      shockDay: null,
      shockPercent: null,
      volatilityShiftPercent: null,
    },
    seed: 20260615,
    algorithmVersion: "1",
    tickers: ["PETR4", "VALE3"],
    revealedThroughDay: 0,
    status: "reserved",
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

function createCandle(ticker: string, day: number, close: number): MarketCandle {
  return {
    id: `segment-1:${ticker}:${day}`,
    segmentId: "segment-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    ticker,
    day,
    open: close - 0.5,
    high: close + 0.5,
    low: close - 1,
    close,
    effectiveVolatilityAnnual: 0.24,
  };
}

function createCandles(): MarketCandle[] {
  return [
    createCandle("PETR4", 1, 31),
    createCandle("VALE3", 1, 62),
    createCandle("PETR4", 2, 32),
    createCandle("VALE3", 2, 61),
    createCandle("PETR4", 3, 33),
    createCandle("VALE3", 3, 63),
    { ...createCandle("PETR4", 1, 99), segmentId: "other-segment" },
  ];
}

function createDayZeroSnapshot(account = createAccount()): DailyAccountSnapshot {
  return createDailyAccountSnapshot({
    account,
    day: 0,
    segmentId: "segment-1",
    closingPrices: { PETR4: 30, VALE3: 60 },
    createdAt,
  });
}

function createLegacySnapshotWithoutPendingOrders(
  account = createAccount(),
): DailyAccountSnapshot {
  const { pendingOrders: _pendingOrders, ...snapshot } = createDayZeroSnapshot(account);

  return snapshot as DailyAccountSnapshot;
}

describe("segment playback", () => {
  it("reveals one market day, snapshots the account and confirms candles through the next day", () => {
    const account = createAccount();
    const segment = createSegment();
    const candles = createCandles();

    const result = revealNextMarketDay({
      account,
      segment,
      candles,
      snapshots: [createDayZeroSnapshot(account)],
      updatedAt: "2026-06-15T12:01:00.000Z",
    });

    expect(result.account.currentDay).toBe(1);
    expect(result.account.positions.map((position) => position.lastPrice)).toEqual([31, 62]);
    expect(result.account.updatedAt).toBe("2026-06-15T12:01:00.000Z");
    expect(result.segment).toMatchObject({
      revealedThroughDay: 1,
      status: "paused",
      updatedAt: "2026-06-15T12:01:00.000Z",
    });
    expect(result.snapshots.map((snapshot) => snapshot.day)).toEqual([0, 1]);
    expect(result.snapshots[1]).toMatchObject({
      id: "account-1:1",
      segmentId: "segment-1",
      closingPrices: { PETR4: 31, VALE3: 62 },
    });
    expect(result.confirmedCandles.map((candle) => candle.id)).toEqual([
      "segment-1:PETR4:1",
      "segment-1:VALE3:1",
    ]);
    expect(result.confirmedCandles.every((candle) => candle.day <= 1)).toBe(true);
  });

  it("marks the segment completed when the next day reaches the end", () => {
    const result = revealNextMarketDay({
      account: { ...createAccount(), currentDay: 2 },
      segment: createSegment({ revealedThroughDay: 2, status: "playing" }),
      candles: createCandles(),
      snapshots: [],
      updatedAt: "2026-06-15T12:03:00.000Z",
      playing: true,
    });

    expect(result.account.currentDay).toBe(3);
    expect(result.segment).toMatchObject({
      revealedThroughDay: 3,
      status: "completed",
      updatedAt: "2026-06-15T12:03:00.000Z",
    });
  });

  it("throws when a day is missing a candle for any segment ticker", () => {
    expect(() =>
      revealNextMarketDay({
        account: createAccount(),
        segment: createSegment(),
        candles: createCandles().filter((candle) => candle.ticker !== "VALE3" || candle.day !== 1),
        snapshots: [],
        updatedAt: "2026-06-15T12:01:00.000Z",
      }),
    ).toThrow("Market segment is missing candles for day 1.");
  });

  it("throws when account identity does not match the segment", () => {
    expect(() =>
      revealNextMarketDay({
        account: { ...createAccount(), id: "other-account" },
        segment: createSegment(),
        candles: createCandles(),
        snapshots: [],
      }),
    ).toThrow("Account other-account does not match market segment account account-1.");

    expect(() =>
      revealNextMarketDay({
        account: { ...createAccount(), simulationId: "other-simulation" },
        segment: createSegment(),
        candles: createCandles(),
        snapshots: [],
      }),
    ).toThrow(
      "Account simulation other-simulation does not match market segment simulation simulation-1.",
    );
  });

  it("throws when account current day is not aligned with the segment reveal cursor", () => {
    expect(() =>
      revealNextMarketDay({
        account: { ...createAccount(), currentDay: 1 },
        segment: createSegment({ revealedThroughDay: 0 }),
        candles: createCandles(),
        snapshots: [],
      }),
    ).toThrow(
      "Account current day 1 must match market segment revealed through day 0 before revealing the next day.",
    );
  });

  it("throws when a day candle belongs to another account", () => {
    expect(() =>
      revealNextMarketDay({
        account: createAccount(),
        segment: createSegment(),
        candles: [
          { ...createCandle("PETR4", 1, 31), accountId: "other-account" },
          createCandle("VALE3", 1, 62),
        ],
        snapshots: [],
      }),
    ).toThrow(
      "Market candle segment-1:PETR4:1 belongs to account other-account, expected account-1.",
    );
  });

  it("throws when a day candle belongs to another simulation", () => {
    expect(() =>
      revealNextMarketDay({
        account: createAccount(),
        segment: createSegment(),
        candles: [
          { ...createCandle("PETR4", 1, 31), simulationId: "other-simulation" },
          createCandle("VALE3", 1, 62),
        ],
        snapshots: [],
      }),
    ).toThrow(
      "Market candle segment-1:PETR4:1 belongs to simulation other-simulation, expected simulation-1.",
    );
  });

  it("throws when a day contains duplicate candles for a ticker", () => {
    expect(() =>
      revealNextMarketDay({
        account: createAccount(),
        segment: createSegment(),
        candles: [
          createCandle("PETR4", 1, 31),
          { ...createCandle("PETR4", 1, 31.5), id: "segment-1:PETR4:1:duplicate" },
          createCandle("VALE3", 1, 62),
        ],
        snapshots: [],
      }),
    ).toThrow("Market segment segment-1 has duplicate candle for ticker PETR4 on day 1.");
  });

  it("throws instead of replacing a snapshot from another non-null segment", () => {
    const account = createAccount();
    const conflictingSnapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "other-segment",
      closingPrices: { PETR4: 99, VALE3: 99 },
      createdAt: "2026-06-15T11:59:00.000Z",
    });

    expect(() =>
      revealNextMarketDay({
        account,
        segment: createSegment(),
        candles: createCandles(),
        snapshots: [conflictingSnapshot],
      }),
    ).toThrow(
      "Cannot replace snapshot account-1:1 for account account-1 day 1 from segment other-segment with segment segment-1.",
    );
  });

  it("throws when the segment is already completed", () => {
    expect(() =>
      revealNextMarketDay({
        account: createAccount(),
        segment: createSegment({ revealedThroughDay: 3, status: "completed" }),
        candles: createCandles(),
        snapshots: [],
      }),
    ).toThrow("Market segment is already completed.");
    expect(() =>
      revealNextMarketDay({
        account: createAccount(),
        segment: createSegment({ revealedThroughDay: 3, status: "paused" }),
        candles: createCandles(),
        snapshots: [],
      }),
    ).toThrow("Market segment is already completed.");
  });

  it("replaces a duplicated snapshot and keeps snapshots ordered by day", () => {
    const account = createAccount();
    const duplicateDayOne = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "segment-1",
      closingPrices: { PETR4: 99, VALE3: 99 },
      createdAt: "2026-06-15T11:59:00.000Z",
    });

    const result = revealNextMarketDay({
      account,
      segment: createSegment(),
      candles: createCandles(),
      snapshots: [duplicateDayOne, createDayZeroSnapshot(account)],
      updatedAt: "2026-06-15T12:01:00.000Z",
    });

    expect(result.snapshots.map((snapshot) => snapshot.day)).toEqual([0, 1]);
    expect(result.snapshots.find((snapshot) => snapshot.day === 1)?.closingPrices).toEqual({
      PETR4: 31,
      VALE3: 62,
    });
  });

  it("normalizes legacy snapshots without pending orders during playback", () => {
    const account = createAccount();

    const result = revealNextMarketDay({
      account,
      segment: createSegment(),
      candles: createCandles(),
      snapshots: [createLegacySnapshotWithoutPendingOrders(account)],
      updatedAt: "2026-06-15T12:01:00.000Z",
    });

    expect(result.snapshots[0].pendingOrders).toEqual([]);
  });

  it("orders snapshots canonically and confirmed candles by day then ticker", () => {
    const account = createAccount();
    const otherAccountSnapshot = createDailyAccountSnapshot({
      account: { ...account, id: "account-0" },
      day: 1,
      segmentId: "segment-0",
      closingPrices: { PETR4: 29, VALE3: 59 },
      createdAt,
    });
    const nullSegmentSnapshot = createDailyAccountSnapshot({
      account,
      day: 2,
      segmentId: null,
      closingPrices: { PETR4: 32, VALE3: 61 },
      createdAt,
    });

    const result = revealNextMarketDay({
      account: { ...account, currentDay: 1 },
      segment: createSegment({ revealedThroughDay: 1 }),
      candles: [
        createCandle("VALE3", 2, 61),
        createCandle("PETR4", 1, 31),
        createCandle("VALE3", 1, 62),
        createCandle("PETR4", 2, 32),
      ],
      snapshots: [nullSegmentSnapshot, otherAccountSnapshot, createDayZeroSnapshot(account)],
      updatedAt: "2026-06-15T12:02:00.000Z",
    });

    expect(
      result.snapshots.map((snapshot) => [
        snapshot.accountId,
        snapshot.day,
        snapshot.segmentId,
      ]),
    ).toEqual([
      ["account-0", 1, "segment-0"],
      ["account-1", 0, "segment-1"],
      ["account-1", 2, "segment-1"],
    ]);
    expect(result.confirmedCandles.map((candle) => `${candle.day}:${candle.ticker}`)).toEqual([
      "1:PETR4",
      "1:VALE3",
      "2:PETR4",
      "2:VALE3",
    ]);
  });

  it("reveals to segment end equivalently to repeated one-day reveals", () => {
    const account = createAccount();
    const segment = createSegment();
    const candles = createCandles();
    const snapshots = [createDayZeroSnapshot(account)];
    const updatedAtForDay = (day: number) =>
      `2026-06-15T12:${String(day).padStart(2, "0")}:00.000Z`;

    const skipped = revealMarketToEnd({
      account,
      segment,
      candles,
      snapshots,
      updatedAtForDay,
    });

    let repeated = {
      account,
      segment,
      snapshots,
      confirmedCandles: candles.filter((candle) => candle.day <= segment.revealedThroughDay),
    };
    while (repeated.segment.revealedThroughDay < repeated.segment.endDay) {
      repeated = revealNextMarketDay({
        account: repeated.account,
        segment: repeated.segment,
        candles,
        snapshots: repeated.snapshots,
        updatedAt: updatedAtForDay(repeated.segment.revealedThroughDay + 1),
        playing: true,
      });
    }

    expect(skipped).toEqual(repeated);
    expect(skipped.account.currentDay).toBe(segment.endDay);
    expect(skipped.segment.status).toBe("completed");
  });

  it("does not mutate the provided account, segment, candles or snapshots", () => {
    const account = createAccount();
    const segment = createSegment();
    const candles = createCandles();
    const snapshots = [
      createDailyAccountSnapshot({
        account,
        day: 0,
        segmentId: "segment-1",
        closingPrices: { PETR4: 30, VALE3: 60 },
        pendingOrders: [
          createPendingLimitOrder({
            id: "pending-day-0",
            simulationId: "simulation-1",
            accountId: "account-1",
            side: "buy",
            ticker: "PETR4",
            assetClass: "stock",
            quantity: 10,
            limitPrice: 31.25,
            currentDay: 0,
            createdAt,
          }),
        ],
        createdAt,
      }),
    ];
    const originalAccount = structuredClone(account);
    const originalSegment = structuredClone(segment);
    const originalCandles = structuredClone(candles);
    const originalSnapshots = structuredClone(snapshots);

    const result = revealNextMarketDay({
      account,
      segment,
      candles,
      snapshots,
      updatedAt: "2026-06-15T12:01:00.000Z",
    });

    result.account.positions[0].lastPrice = 999;
    result.snapshots[0].positions[0].lastPrice = 999;
    result.snapshots[0].pendingOrders[0].limitPrice = 999;

    expect(account).toEqual(originalAccount);
    expect(segment).toEqual(originalSegment);
    expect(candles).toEqual(originalCandles);
    expect(snapshots).toEqual(originalSnapshots);
  });
});
