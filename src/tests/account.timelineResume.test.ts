import { describe, expect, it } from "vitest";
import type {
  AccountCheckpoint,
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrder,
  TimelineEvent,
} from "../account/accountTypes";
import {
  discardReservedFuture,
  findHistoricalSnapshot,
  resumeAccountFromDay,
} from "../account/timelineResume";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import type { OptionContract, OptionQuote } from "../options/optionTypes";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";
import { ASSET_CATALOG } from "../catalog/assetCatalog";

const CREATED_AT = "2026-06-16T12:00:00.000Z";

function createAccount(overrides: Partial<SimulatedAccount> = {}): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Carteira simulada",
    initialCapital: 50000,
    cashBalance: 44000,
    currentDay: 10,
    positions: [
      {
        id: "position-1",
        accountId: "account-1",
        ticker: "PETR4",
        name: "PETR4 sintetica",
        assetClass: "stock",
        sector: "Energia",
        quantity: 100,
        averagePrice: 32,
        lastPrice: 38,
        volatilityAnnual: 0.32,
        driftAnnual: 0.06,
        openedAtDay: 0,
        updatedAtDay: 10,
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      },
    ],
    createdAt: "2026-06-15T12:00:00.000Z",
    updatedAt: "2026-06-15T12:10:00.000Z",
    ...overrides,
  };
}

function createSnapshot(overrides: Partial<DailyAccountSnapshot> = {}): DailyAccountSnapshot {
  return {
    id: "snapshot-5",
    segmentId: "segment-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 5,
    cashBalance: 46800,
    positionsValue: 3350,
    equity: 50150,
    absoluteResult: 150,
    returnPercent: 0.003,
    positionCount: 1,
    closingPrices: { PETR4: 33.5 },
    positions: [
      {
        id: "position-1",
        accountId: "account-1",
        ticker: "PETR4",
        name: "PETR4 sintetica",
        assetClass: "stock",
        sector: "Energia",
        quantity: 100,
        averagePrice: 32,
        lastPrice: 33.5,
        volatilityAnnual: 0.32,
        driftAnnual: 0.06,
        openedAtDay: 0,
        updatedAtDay: 5,
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      },
    ],
    ...overrides,
    pendingOrders: overrides.pendingOrders ?? [],
    createdAt: overrides.createdAt ?? "2026-06-15T12:05:00.000Z",
  };
}

function createLegacySnapshotWithoutPendingOrders(
  overrides: Partial<DailyAccountSnapshot> = {},
): DailyAccountSnapshot {
  const { pendingOrders: _pendingOrders, ...snapshot } = createSnapshot(overrides);

  return snapshot as DailyAccountSnapshot;
}

function createSegment(overrides: Partial<MarketSegment> = {}): MarketSegment {
  return {
    id: "segment-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    startDay: 0,
    endDay: 10,
    scenario: {
      id: "scenario-1",
      name: "Base",
      kind: "calm_sideways",
      driftAnnual: 0.06,
      volatilityAnnual: 0.32,
      shockDay: null,
      shockPercent: null,
      volatilityShiftPercent: null,
    },
    seed: 123,
    algorithmVersion: "1",
    tickers: ["PETR4"],
    revealedThroughDay: 8,
    status: "playing",
    createdAt: "2026-06-15T12:00:00.000Z",
    updatedAt: "2026-06-15T12:08:00.000Z",
    ...overrides,
  };
}

function createCandle(overrides: Partial<MarketCandle> = {}): MarketCandle {
  const day = overrides.day ?? 5;
  const segmentId = overrides.segmentId ?? "segment-1";
  const ticker = overrides.ticker ?? "PETR4";

  return {
    id: `${segmentId}:${ticker}:${day}`,
    segmentId,
    simulationId: "simulation-1",
    accountId: "account-1",
    ticker,
    day,
    open: 32,
    high: 34,
    low: 31,
    close: 33.5,
    effectiveVolatilityAnnual: 0.32,
    ...overrides,
  };
}

function createOrder(overrides: Partial<SimulatedOrder> = {}): SimulatedOrder {
  return {
    id: "order-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 5,
    side: "buy",
    ticker: "PETR4",
    assetClass: "stock",
    quantity: 100,
    price: 32,
    grossValue: 3200,
    optionContractId: null,
    createdAt: "2026-06-15T12:04:00.000Z",
    ...overrides,
  };
}

function createEvent(overrides: Partial<TimelineEvent> = {}): TimelineEvent {
  return {
    id: "event-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 5,
    kind: "order_executed",
    label: "Compra executada",
    detail: "Compra sintetica executada.",
    cashImpact: -3200,
    portfolioValueAfter: 50000,
    createdAt: "2026-06-15T12:04:00.000Z",
    metadata: {},
    ...overrides,
  };
}

function createCheckpoint(overrides: Partial<AccountCheckpoint> = {}): AccountCheckpoint {
  return {
    id: "checkpoint-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 5,
    name: "Dia 5",
    cashBalance: 46800,
    equity: 50150,
    positionsValue: 3350,
    positionCount: 1,
    createdAt: "2026-06-15T12:05:00.000Z",
    ...overrides,
  };
}

function createOptionContract(
  overrides: Partial<OptionContract> = {},
): OptionContract {
  return {
    id: "option-call-34",
    code: "PETR4-C34-D10",
    simulationId: "simulation-1",
    accountId: "account-1",
    underlyingTicker: "PETR4",
    type: "call",
    strike: 34,
    expirationDay: 10,
    source: "automatic",
    exerciseStyle: "european",
    multiplier: 1,
    createdAt: "2026-06-15T12:00:00.000Z",
    ...overrides,
  };
}

function createOptionQuote(overrides: Partial<OptionQuote> = {}): OptionQuote {
  return {
    id: "quote-call-34-day-5",
    contractId: "option-call-34",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 5,
    underlyingPrice: 33.5,
    marketPrice: 2.4,
    theoreticalPrice: 2.25,
    intrinsicValue: 0,
    timeValue: 2.25,
    delta: 0.46,
    theta: -0.08,
    volatilityAnnual: 0.32,
    moneyness: "ATM",
    ...overrides,
  };
}

function createAssumptionRevision(
  overrides: Partial<SimulationAssumptionRevision> = {},
): SimulationAssumptionRevision {
  return {
    id: "revision-0",
    simulationId: "simulation-1",
    effectiveFromDay: 0,
    createdAt: "2026-06-01T00:00:00.000Z",
    previousRevisionId: null,
    riskFreeRate: 0.1,
    assets: ASSET_CATALOG.map((asset) => ({
      ticker: asset.ticker,
      driftAnnual: asset.driftAnnual,
      volatilityAnnual: asset.volatilityAnnual,
    })),
    ...overrides,
  };
}

function createOptionPosition(
  overrides: Partial<SimulatedAccount["positions"][number]> = {},
): SimulatedAccount["positions"][number] {
  return {
    ...createAccount().positions[0],
    id: "position-call-34",
    ticker: "PETR4-C34-D10",
    name: "Call PETR4 K34 D10",
    assetClass: "call",
    quantity: -2,
    averagePrice: 2.1,
    lastPrice: 2.4,
    volatilityAnnual: 0.32,
    updatedAtDay: 5,
    optionContractId: "option-call-34",
    underlyingTicker: "PETR4",
    strike: 34,
    expirationDay: 10,
    ...overrides,
  };
}

describe("account timeline resume", () => {
  it("finds a historical snapshot by account and day without mutating inputs", () => {
    const snapshot = createSnapshot();
    const snapshots = [
      createSnapshot({ id: "other-day", day: 4 }),
      snapshot,
      createSnapshot({ id: "other-account", accountId: "account-2" }),
    ];
    const original = structuredClone(snapshots);

    const result = findHistoricalSnapshot(snapshots, "account-1", 5);

    expect(result).toBe(snapshot);
    expect(snapshots).toEqual(original);
    expect(findHistoricalSnapshot(snapshots, "account-1", 99)).toBeNull();
  });

  it("finds a historical snapshot within the requested simulation when provided", () => {
    const snapshots = [
      createSnapshot({ id: "same-account-other-simulation", simulationId: "simulation-2" }),
      createSnapshot({ id: "same-account-main-simulation", simulationId: "simulation-1" }),
    ];

    const result = findHistoricalSnapshot(snapshots, "account-1", 5, "simulation-1");

    expect(result?.id).toBe("same-account-main-simulation");
    expect(findHistoricalSnapshot(snapshots, "account-1", 5, "simulation-3")).toBeNull();
  });

  it("discards reserved future by truncating segments and candles through the selected day", () => {
    const segments = [
      createSegment({ id: "segment-before", startDay: 0, endDay: 4, revealedThroughDay: 4, status: "completed" }),
      createSegment({ id: "segment-active", startDay: 4, endDay: 10, revealedThroughDay: 8, status: "playing" }),
      createSegment({ id: "segment-empty", startDay: 7, endDay: 12, revealedThroughDay: 12, status: "reserved" }),
      createSegment({ id: "segment-other", accountId: "account-2", startDay: 0, endDay: 10 }),
    ];
    const candles = [
      createCandle({ segmentId: "segment-before", day: 4 }),
      createCandle({ segmentId: "segment-active", day: 5 }),
      createCandle({ segmentId: "segment-active", day: 6 }),
      createCandle({ segmentId: "segment-empty", day: 7 }),
      createCandle({ segmentId: "segment-other", accountId: "account-2", day: 5 }),
    ];
    const originalSegments = structuredClone(segments);
    const originalCandles = structuredClone(candles);

    const result = discardReservedFuture({ segments, candles, afterDay: 5 });

    expect(result.segments).toEqual([
      segments[0],
      {
        ...segments[1],
        endDay: 5,
        revealedThroughDay: 5,
        status: "completed",
      },
      {
        ...segments[3],
        endDay: 5,
        revealedThroughDay: 5,
        status: "completed",
      },
    ]);
    expect(result.candles.map((candle) => candle.id)).toEqual([
      "segment-before:PETR4:4",
      "segment-active:PETR4:5",
      "segment-other:PETR4:5",
    ]);
    expect(segments).toEqual(originalSegments);
    expect(candles).toEqual(originalCandles);
  });

  it("discardReservedFuture keeps only valid historical segments and clones returned candles", () => {
    const segments = [
      createSegment({ id: "started-after-but-revealed", startDay: 6, endDay: 8, revealedThroughDay: 5, status: "reserved" }),
      createSegment({ id: "zero-duration", startDay: 5, endDay: 9, revealedThroughDay: 9, status: "playing" }),
      createSegment({ id: "kept", startDay: 4, endDay: 9, revealedThroughDay: 9, status: "playing" }),
    ];
    const candles = [
      createCandle({ id: "started-after-but-revealed:PETR4:5", segmentId: "started-after-but-revealed", day: 5 }),
      createCandle({ id: "zero-duration:PETR4:5", segmentId: "zero-duration", day: 5 }),
      createCandle({ id: "kept:PETR4:5", segmentId: "kept", day: 5 }),
      createCandle({ id: "kept:PETR4:6", segmentId: "kept", day: 6 }),
    ];

    const result = discardReservedFuture({ segments, candles, afterDay: 5 });

    expect(result.segments.map((segment) => segment.id)).toEqual(["kept"]);
    expect(result.segments[0]).toMatchObject({
      endDay: 5,
      revealedThroughDay: 5,
      status: "completed",
    });
    expect(result.candles.map((candle) => candle.id)).toEqual(["kept:PETR4:5"]);
    expect(result.candles[0]).not.toBe(candles[2]);

    result.candles[0].close = 99;
    expect(candles[2].close).toBe(33.5);
  });

  it("resumes an account from a historical day and removes future records for that account", () => {
    const account = createAccount();
    const snapshots = [
      createSnapshot({ id: "snapshot-day-5", day: 5 }),
      createSnapshot({ id: "snapshot-day-6", day: 6 }),
      createSnapshot({ id: "snapshot-other-account", accountId: "account-2", day: 5 }),
    ];
    const segments = [createSegment({ id: "segment-1", endDay: 10, revealedThroughDay: 8 })];
    const candles = [createCandle({ day: 5 }), createCandle({ day: 6 })];
    const orders = [createOrder({ id: "order-day-5", day: 5 }), createOrder({ id: "order-day-6", day: 6 })];
    const events = [createEvent({ id: "event-day-5", day: 5 }), createEvent({ id: "event-day-6", day: 6 })];
    const checkpoints = [
      createCheckpoint({ id: "checkpoint-day-5", day: 5 }),
      createCheckpoint({ id: "checkpoint-day-6", day: 6 }),
    ];
    const originals = structuredClone({ account, snapshots, segments, candles, orders, events, checkpoints });

    const result = resumeAccountFromDay({
      account,
      day: 5,
      snapshots,
      segments,
      candles,
      orders,
      events,
      checkpoints,
      createdAt: CREATED_AT,
    });

    expect(result.account).toMatchObject({
      id: "account-1",
      simulationId: "simulation-1",
      currentDay: 5,
      cashBalance: 46800,
      updatedAt: "2026-06-15T12:05:00.000Z",
      positions: [{ ticker: "PETR4", lastPrice: 33.5, updatedAtDay: 5 }],
    });
    expect(Object.keys(result)).toEqual([
      "account",
      "segments",
      "candles",
      "snapshots",
      "orders",
      "pendingOrders",
      "events",
      "checkpoints",
      "optionContracts",
      "optionQuotes",
      "assumptionRevisions",
    ]);
    expect(result.snapshots.map((snapshot) => snapshot.id)).toEqual(["snapshot-day-5"]);
    expect(result.orders.map((order) => order.id)).toEqual(["order-day-5"]);
    expect(result.checkpoints.map((checkpoint) => checkpoint.id)).toEqual(["checkpoint-day-5"]);
    expect(result.segments[0]).toMatchObject({
      id: "segment-1",
      endDay: 5,
      revealedThroughDay: 5,
      status: "completed",
    });
    expect(result.candles.map((candle) => candle.day)).toEqual([5]);
    expect(result.events.map((event) => event.kind)).toEqual([
      "order_executed",
      "historical_resumed",
    ]);
    expect(result.events[result.events.length - 1]).toMatchObject({
      simulationId: "simulation-1",
      accountId: "account-1",
      day: 5,
      kind: "historical_resumed",
      label: "Historico retomado",
      cashImpact: 0,
      portfolioValueAfter: 50150,
      createdAt: CREATED_AT,
      metadata: { resumedDay: 5 },
    });
    expect({ account, snapshots, segments, candles, orders, events, checkpoints }).toEqual(originals);
  });

  it("marks future pending orders as discarded and keeps only snapshot-active pending orders", () => {
    const account = createAccount();
    const activePending = createPendingLimitOrder({
      id: "pending-active",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 10,
      limitPrice: 31,
      currentDay: 5,
      createdAt: CREATED_AT,
    });
    const futurePending = createPendingLimitOrder({
      id: "pending-future",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "sell",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 10,
      limitPrice: 40,
      currentDay: 6,
      createdAt: CREATED_AT,
    });
    const otherAccountPending = createPendingLimitOrder({
      id: "pending-other-account",
      simulationId: account.simulationId,
      accountId: "account-2",
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 10,
      limitPrice: 30,
      currentDay: 6,
      createdAt: CREATED_AT,
    });

    const result = resumeAccountFromDay({
      account,
      day: 5,
      snapshots: [createSnapshot({ day: 5, pendingOrders: [activePending] })],
      segments: [createSegment()],
      candles: [createCandle({ day: 5 })],
      orders: [createOrder({ id: "order-day-5", day: 5 })],
      pendingOrders: [activePending, futurePending, otherAccountPending],
      events: [],
      checkpoints: [],
      createdAt: CREATED_AT,
    });

    expect(result.pendingOrders).toEqual([
      activePending,
      expect.objectContaining({
        id: "pending-future",
        status: "discarded",
        updatedAt: CREATED_AT,
        discardedAt: CREATED_AT,
      }),
    ]);
    expect(result.pendingOrders[0]).not.toBe(activePending);
    expect(result.pendingOrders.map((order) => order.id)).not.toContain(
      "pending-other-account",
    );
  });

  it("does not duplicate snapshot pending orders when discarding future fills", () => {
    const account = createAccount();
    const snapshotPending = createPendingLimitOrder({
      id: "pending-crosses-resume-day",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 10,
      limitPrice: 31,
      currentDay: 5,
      createdAt: CREATED_AT,
    });
    const futureFilledPending = {
      ...snapshotPending,
      status: "filled" as const,
      filledDay: 6,
      filledPrice: 31,
      filledOrderId: "order-fill",
      filledSegmentId: "segment-1",
      filledCandleId: "segment-1:PETR4:6",
    };
    const futureOnlyFilledPending = {
      ...createPendingLimitOrder({
        id: "pending-filled-after-resume",
        simulationId: account.simulationId,
        accountId: account.id,
        side: "sell",
        ticker: "PETR4",
        assetClass: "stock",
        quantity: 10,
        limitPrice: 40,
        currentDay: 4,
        createdAt: CREATED_AT,
      }),
      status: "filled" as const,
      filledDay: 6,
      filledPrice: 40,
      filledOrderId: "order-future-fill",
      filledSegmentId: "segment-1",
      filledCandleId: "segment-1:PETR4:6",
    };

    const result = resumeAccountFromDay({
      account,
      day: 5,
      snapshots: [createSnapshot({ day: 5, pendingOrders: [snapshotPending] })],
      segments: [createSegment()],
      candles: [createCandle({ day: 5 })],
      orders: [],
      pendingOrders: [futureFilledPending, futureOnlyFilledPending],
      events: [],
      checkpoints: [],
      createdAt: CREATED_AT,
    });

    expect(result.pendingOrders.map((order) => order.id)).toEqual([
      "pending-crosses-resume-day",
      "pending-filled-after-resume",
    ]);
    expect(result.pendingOrders[1]).toMatchObject({
      status: "discarded",
      filledDay: null,
      filledPrice: null,
      filledOrderId: null,
      filledSegmentId: null,
      filledCandleId: null,
      cancelledAt: null,
      discardedAt: CREATED_AT,
    });
  });

  it("rejects duplicate same-day snapshots before restoring account state", () => {
    const account = createAccount();

    expect(() =>
      resumeAccountFromDay({
        account,
        day: 5,
        snapshots: [
          createSnapshot({ id: "snapshot-a", day: 5 }),
          createSnapshot({ id: "snapshot-b", day: 5 }),
        ],
        segments: [],
        candles: [],
        orders: [],
        events: [],
        checkpoints: [],
        createdAt: CREATED_AT,
      }),
    ).toThrow(
      "Duplicate account snapshots found for account account-1, simulation simulation-1, day 5.",
    );

    expect(account.currentDay).toBe(10);
  });

  it("normalizes legacy snapshots without pending orders when resuming", () => {
    const account = createAccount();

    const result = resumeAccountFromDay({
      account,
      day: 5,
      snapshots: [createLegacySnapshotWithoutPendingOrders({ id: "legacy-snapshot", day: 5 })],
      segments: [],
      candles: [],
      orders: [],
      events: [],
      checkpoints: [],
      createdAt: CREATED_AT,
    });

    expect(result.snapshots[0].pendingOrders).toEqual([]);
    expect(result.optionContracts).toEqual([]);
    expect(result.optionQuotes).toEqual([]);
  });

  it("normalizes undefined legacy spot metadata in both restored account and returned snapshots", () => {
    const legacyPosition = {
      ...createSnapshot().positions[0],
      optionContractId: undefined,
      underlyingTicker: undefined,
      strike: undefined,
      expirationDay: undefined,
    } as unknown as SimulatedAccount["positions"][number];

    const result = resumeAccountFromDay({
      account: createAccount(),
      day: 5,
      snapshots: [createSnapshot({ positions: [legacyPosition] })],
      segments: [],
      candles: [],
      orders: [],
      events: [],
      checkpoints: [],
      createdAt: CREATED_AT,
    });

    for (const position of [
      result.account.positions[0],
      result.snapshots[0].positions[0],
    ]) {
      expect(position).toMatchObject({
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      });
    }
    expect(legacyPosition.optionContractId).toBeUndefined();
  });

  it("restores an exercised option from the snapshot and discards its future option records", () => {
    const optionContract = createOptionContract();
    const optionPosition = createOptionPosition({
      ticker: optionContract.code,
      optionContractId: optionContract.id,
    });
    const dayQuote = createOptionQuote();
    const futureQuote = createOptionQuote({
      id: "quote-call-34-day-10",
      day: 10,
      marketPrice: 4,
    });
    const otherAccountContract = createOptionContract({
      id: "other-account-contract",
      accountId: "account-2",
    });
    const otherSimulationContract = createOptionContract({
      id: "other-simulation-contract",
      simulationId: "simulation-2",
    });
    const optionContracts = [
      optionContract,
      createOptionContract({ id: "automatic-unreferenced", code: "PETR4-C36-D10", strike: 36 }),
      createOptionContract({ id: "manual-unreferenced", code: "PETR4-C38-D10", strike: 38, source: "manual" }),
      otherAccountContract,
      otherSimulationContract,
    ];
    const optionQuotes = [
      dayQuote,
      futureQuote,
      createOptionQuote({
        id: "other-account-quote",
        contractId: otherAccountContract.id,
        accountId: "account-2",
      }),
      createOptionQuote({
        id: "other-simulation-quote",
        contractId: otherSimulationContract.id,
        simulationId: "simulation-2",
      }),
    ];
    const futureOptionOrder = createOrder({
      id: "future-option-order",
      day: 10,
      ticker: optionContract.code,
      assetClass: "call",
      optionContractId: optionContract.id,
    });
    const exerciseEvent = createEvent({
      id: "future-exercise",
      day: 10,
      kind: "option_exercised",
      metadata: { optionContractId: optionContract.id },
    });
    const originals = structuredClone({ optionContracts, optionQuotes });

    const result = resumeAccountFromDay({
      account: createAccount({ positions: [] }),
      day: 5,
      snapshots: [createSnapshot({ day: 5, positions: [optionPosition] })],
      segments: [],
      candles: [],
      orders: [
        createOrder({
          id: "day-option-order",
          ticker: optionContract.code,
          assetClass: "call",
          optionContractId: optionContract.id,
        }),
        futureOptionOrder,
      ],
      events: [
        createEvent({
          id: "day-option-event",
          metadata: { optionContractId: optionContract.id },
        }),
        exerciseEvent,
      ],
      checkpoints: [],
      optionContracts,
      optionQuotes,
      createdAt: CREATED_AT,
    });

    expect(result.account.positions).toEqual([optionPosition]);
    expect(result.orders.map((order) => order.id)).toEqual(["day-option-order"]);
    expect(result.events.map((event) => event.id)).not.toContain("future-exercise");
    expect(result.optionQuotes).toEqual([dayQuote]);
    expect(result.optionContracts.map((contract) => contract.id)).toEqual([
      optionContract.id,
      "automatic-unreferenced",
    ]);
    expect(result.optionContracts).not.toBe(optionContracts);
    expect(result.optionContracts[0]).not.toBe(optionContract);
    expect(result.optionQuotes[0]).not.toBe(dayQuote);
    result.optionContracts[0].strike = 99;
    result.optionQuotes[0].marketPrice = 99;
    expect({ optionContracts, optionQuotes }).toEqual(originals);
  });

  it("retains referenced manual contracts and de-duplicates identical contracts", () => {
    const manual = createOptionContract({ source: "manual" });
    const result = resumeAccountFromDay({
      account: createAccount(),
      day: 5,
      snapshots: [createSnapshot()],
      segments: [],
      candles: [],
      orders: [
        createOrder({
          assetClass: "call",
          ticker: manual.code,
          optionContractId: manual.id,
        }),
      ],
      events: [],
      checkpoints: [],
      optionContracts: [manual, { ...manual }],
      optionQuotes: [],
      createdAt: CREATED_AT,
    });

    expect(result.optionContracts).toEqual([manual]);
  });

  it.each([
    [
      "snapshot option position with a missing contract",
      "position",
      [] as OptionContract[],
    ],
    [
      "snapshot option position with a foreign-only contract",
      "position",
      [createOptionContract({ accountId: "account-2" })],
    ],
    ["kept option order with a missing contract", "order", []],
    [
      "kept option order with a foreign-only contract",
      "order",
      [createOptionContract({ simulationId: "simulation-2" })],
    ],
    ["kept option event with a missing contract", "event", []],
    [
      "kept option event with a foreign-only contract",
      "event",
      [createOptionContract({ accountId: "account-2" })],
    ],
  ])("rejects a %s reference", (_, referenceKind, optionContracts) => {
    const optionPosition = createOptionPosition();
    const optionOrder = createOrder({
      assetClass: "call",
      ticker: "PETR4-C34-D10",
      optionContractId: "option-call-34",
    });
    const optionEvent = createEvent({
      kind: "option_expired",
      metadata: { optionContractId: "option-call-34" },
    });

    expect(() =>
      resumeAccountFromDay({
        account: createAccount(),
        day: 5,
        snapshots: [
          createSnapshot({
            positions: referenceKind === "position" ? [optionPosition] : [],
          }),
        ],
        segments: [],
        candles: [],
        orders: referenceKind === "order" ? [optionOrder] : [],
        events: referenceKind === "event" ? [optionEvent] : [],
        checkpoints: [],
        optionContracts,
        optionQuotes: [],
        createdAt: CREATED_AT,
      }),
    ).toThrow(/does not resolve to an option contract owned by account account-1/i);
  });

  it.each([null, 42, true])(
    "rejects non-string option contract metadata value %s on kept events",
    (optionContractId) => {
      expect(() =>
        resumeAccountFromDay({
          account: createAccount(),
          day: 5,
          snapshots: [createSnapshot()],
          segments: [],
          candles: [],
          orders: [],
          events: [createEvent({ metadata: { optionContractId } })],
          checkpoints: [],
          optionContracts: [createOptionContract()],
          optionQuotes: [],
          createdAt: CREATED_AT,
        }),
      ).toThrow(/optionContractId metadata must be a string/i);
    },
  );

  it.each(["option_exercised", "option_expired"] as const)(
    "rejects retained %s events without option contract metadata",
    (kind) => {
      expect(() =>
        resumeAccountFromDay({
          account: createAccount(),
          day: 5,
          snapshots: [createSnapshot()],
          segments: [],
          candles: [],
          orders: [],
          events: [createEvent({ kind, metadata: {} })],
          checkpoints: [],
          optionContracts: [createOptionContract()],
          optionQuotes: [],
          createdAt: CREATED_AT,
        }),
      ).toThrow(/option_exercised|option_expired.*requires.*optionContractId/i);
    },
  );

  it.each(["option_exercised", "option_expired"] as const)(
    "retains valid %s events with an owned option contract",
    (kind) => {
      const contract = createOptionContract({ source: "manual" });
      const event = createEvent({
        kind,
        metadata: { optionContractId: contract.id },
      });

      const result = resumeAccountFromDay({
        account: createAccount(),
        day: 5,
        snapshots: [createSnapshot()],
        segments: [],
        candles: [],
        orders: [],
        events: [event],
        checkpoints: [],
        optionContracts: [contract],
        optionQuotes: [],
        createdAt: CREATED_AT,
      });

      expect(result.events).toContainEqual(event);
      expect(result.optionContracts).toEqual([contract]);
    },
  );

  it("retains valid manual contracts referenced by positions, orders, and events", () => {
    const positionContract = createOptionContract({
      id: "manual-position-contract",
      source: "manual",
    });
    const orderContract = createOptionContract({
      id: "manual-order-contract",
      source: "manual",
    });
    const eventContract = createOptionContract({
      id: "manual-event-contract",
      source: "manual",
    });

    const result = resumeAccountFromDay({
      account: createAccount(),
      day: 5,
      snapshots: [
        createSnapshot({
          positions: [
            createOptionPosition({
              optionContractId: positionContract.id,
            }),
          ],
        }),
      ],
      segments: [],
      candles: [],
      orders: [
        createOrder({
          assetClass: "call",
          ticker: orderContract.code,
          optionContractId: orderContract.id,
        }),
      ],
      events: [
        createEvent({ metadata: { optionContractId: eventContract.id } }),
      ],
      checkpoints: [],
      optionContracts: [positionContract, orderContract, eventContract],
      optionQuotes: [],
      createdAt: CREATED_AT,
    });

    expect(result.optionContracts.map((contract) => contract.id)).toEqual([
      positionContract.id,
      orderContract.id,
      eventContract.id,
    ]);
  });

  it.each([
    [
      "ETF order with a foreign optionContractId",
      "etf",
      "foreign-contract",
      [createOptionContract({ id: "foreign-contract", accountId: "account-2" })],
    ],
    ["stock order with a non-string optionContractId", "stock", 42, []],
    [
      "ETF order with a non-null owned optionContractId",
      "etf",
      "option-call-34",
      [createOptionContract()],
    ],
  ])(
    "rejects malformed resumed %s",
    (_, assetClass, optionContractId, optionContracts) => {
      const malformedOrder = {
        ...createOrder({ assetClass: assetClass as "stock" | "etf" }),
        optionContractId,
      } as unknown as SimulatedOrder;

      expect(() =>
        resumeAccountFromDay({
          account: createAccount(),
          day: 5,
          snapshots: [createSnapshot()],
          segments: [],
          candles: [],
          orders: [malformedOrder],
          events: [],
          checkpoints: [],
          optionContracts,
          optionQuotes: [],
          createdAt: CREATED_AT,
        }),
      ).toThrow(/stock and ETF orders must have optionContractId exactly null/i);
    },
  );

  it.each(["stock", "etf"] as const)(
    "normalizes a legacy %s order with undefined optionContractId to null",
    (assetClass) => {
      const legacyOrder = {
        ...createOrder({ assetClass }),
        optionContractId: undefined,
      } as unknown as SimulatedOrder;

      const result = resumeAccountFromDay({
        account: createAccount(),
        day: 5,
        snapshots: [createSnapshot()],
        segments: [],
        candles: [],
        orders: [legacyOrder],
        events: [],
        checkpoints: [],
        optionContracts: [],
        optionQuotes: [],
        createdAt: CREATED_AT,
      });

      expect(result.orders[0].optionContractId).toBeNull();
      expect(legacyOrder.optionContractId).toBeUndefined();
    },
  );

  it("rejects a resumed option order with null optionContractId", () => {
    expect(() =>
      resumeAccountFromDay({
        account: createAccount(),
        day: 5,
        snapshots: [createSnapshot()],
        segments: [],
        candles: [],
        orders: [createOrder({ assetClass: "call", optionContractId: null })],
        events: [],
        checkpoints: [],
        optionContracts: [createOptionContract()],
        optionQuotes: [],
        createdAt: CREATED_AT,
      }),
    ).toThrow(/option order .* requires a nonblank optionContractId/i);
  });

  it("retains valid spot orders with null metadata and option orders with owned contracts", () => {
    const contract = createOptionContract();
    const spotOrder = createOrder({ id: "spot-order", optionContractId: null });
    const optionOrder = createOrder({
      id: "option-order",
      assetClass: "call",
      ticker: contract.code,
      optionContractId: contract.id,
    });

    const result = resumeAccountFromDay({
      account: createAccount(),
      day: 5,
      snapshots: [createSnapshot()],
      segments: [],
      candles: [],
      orders: [spotOrder, optionOrder],
      events: [],
      checkpoints: [],
      optionContracts: [contract],
      optionQuotes: [],
      createdAt: CREATED_AT,
    });

    expect(result.orders).toEqual([spotOrder, optionOrder]);
    expect(result.optionContracts).toEqual([contract]);
  });

  it.each([
    [
      "position type",
      createOptionPosition(),
      createOptionContract({ type: "put" }),
      [] as SimulatedOrder[],
    ],
    [
      "position ticker",
      createOptionPosition({ ticker: "PETR4-C99-D10" }),
      createOptionContract(),
      [],
    ],
    [
      "position underlying ticker",
      createOptionPosition({ underlyingTicker: "VALE3" }),
      createOptionContract(),
      [],
    ],
    [
      "position strike",
      createOptionPosition({ strike: 35 }),
      createOptionContract(),
      [],
    ],
    [
      "position expiration",
      createOptionPosition({ expirationDay: 11 }),
      createOptionContract(),
      [],
    ],
    [
      "order type",
      null,
      createOptionContract({ type: "put" }),
      [
        createOrder({
          assetClass: "call",
          ticker: "PETR4-C34-D10",
          optionContractId: "option-call-34",
        }),
      ],
    ],
    [
      "order ticker",
      null,
      createOptionContract(),
      [
        createOrder({
          assetClass: "call",
          ticker: "PETR4-C99-D10",
          optionContractId: "option-call-34",
        }),
      ],
    ],
  ])(
    "rejects an option contract identity mismatch for %s",
    (_, position, contract, orders) => {
      expect(() =>
        resumeAccountFromDay({
          account: createAccount(),
          day: 5,
          snapshots: [
            createSnapshot({ positions: position === null ? [] : [position] }),
          ],
          segments: [],
          candles: [],
          orders,
          events: [],
          checkpoints: [],
          optionContracts: [contract],
          optionQuotes: [],
          createdAt: CREATED_AT,
        }),
      ).toThrow(/does not match option contract option-call-34/i);
    },
  );

  it("discards duplicate and orphan future quotes before reference validation", () => {
    const contract = createOptionContract();
    const keptQuote = createOptionQuote();
    const futureDuplicate = createOptionQuote({
      day: 6,
      marketPrice: 9,
    });
    const futureOrphans = [
      createOptionQuote({
        id: "future-orphan",
        contractId: "missing-contract",
        day: 7,
      }),
      createOptionQuote({
        id: "future-duplicate",
        contractId: "missing-contract",
        day: 8,
      }),
      createOptionQuote({
        id: "future-duplicate",
        contractId: "also-missing",
        day: 9,
      }),
    ];

    const result = resumeAccountFromDay({
      account: createAccount(),
      day: 5,
      snapshots: [createSnapshot()],
      segments: [],
      candles: [],
      orders: [],
      events: [],
      checkpoints: [],
      optionContracts: [contract],
      optionQuotes: [keptQuote, futureDuplicate, ...futureOrphans],
      createdAt: CREATED_AT,
    });

    expect(result.optionQuotes).toEqual([keptQuote]);
  });

  it("retains a manual contract referenced only by an earlier retained snapshot", () => {
    const contract = createOptionContract({ source: "manual" });
    const earlierOptionPosition = createOptionPosition({
      updatedAtDay: 3,
      optionContractId: contract.id,
    });

    const result = resumeAccountFromDay({
      account: createAccount(),
      day: 5,
      snapshots: [
        createSnapshot({
          id: "snapshot-day-3",
          day: 3,
          positions: [earlierOptionPosition],
        }),
        createSnapshot({ id: "snapshot-day-5", day: 5, positions: [] }),
      ],
      segments: [],
      candles: [],
      orders: [],
      events: [],
      checkpoints: [],
      optionContracts: [contract],
      optionQuotes: [],
      createdAt: CREATED_AT,
    });

    expect(result.optionContracts).toEqual([contract]);
    const retainedContractIds = new Set(
      result.optionContracts.map((item) => item.id),
    );
    const returnedOptionPositions = result.snapshots.flatMap((snapshot) =>
      snapshot.positions.filter(
        (position) =>
          position.assetClass === "call" || position.assetClass === "put",
      ),
    );
    expect(returnedOptionPositions).toHaveLength(1);
    expect(
      returnedOptionPositions.every(
        (position) =>
          position.optionContractId !== null &&
          retainedContractIds.has(position.optionContractId),
      ),
    ).toBe(true);
  });

  it.each([
    ["missing", [] as OptionContract[], createOptionPosition()],
    [
      "foreign-only",
      [createOptionContract({ accountId: "account-2" })],
      createOptionPosition(),
    ],
    [
      "semantically mismatched",
      [createOptionContract()],
      createOptionPosition({ strike: 99 }),
    ],
  ])(
    "rejects an earlier retained snapshot with a %s option contract",
    (_, optionContracts, earlierPosition) => {
      expect(() =>
        resumeAccountFromDay({
          account: createAccount(),
          day: 5,
          snapshots: [
            createSnapshot({
              id: "snapshot-day-3",
              day: 3,
              positions: [earlierPosition],
            }),
            createSnapshot({ id: "snapshot-day-5", day: 5, positions: [] }),
          ],
          segments: [],
          candles: [],
          orders: [],
          events: [],
          checkpoints: [],
          optionContracts,
          optionQuotes: [],
          createdAt: CREATED_AT,
        }),
      ).toThrow(/snapshot option position .*option contract/i);
    },
  );

  it.each([
    [
      "conflicting duplicate contracts",
      [createOptionContract(), createOptionContract({ strike: 35 })],
      [],
      /conflicting duplicate option contract/i,
    ],
    [
      "duplicate quote ids",
      [createOptionContract()],
      [createOptionQuote(), createOptionQuote()],
      /duplicate option quote/i,
    ],
    [
      "a quote with no matching contract",
      [],
      [createOptionQuote()],
      /matching option contract/i,
    ],
    [
      "an unsafe quote day",
      [createOptionContract()],
      [createOptionQuote({ day: Number.MAX_SAFE_INTEGER + 1 })],
      /safe non-negative integer/i,
    ],
  ])("rejects %s", (_, optionContracts, optionQuotes, expected) => {
    expect(() =>
      resumeAccountFromDay({
        account: createAccount(),
        day: 5,
        snapshots: [createSnapshot()],
        segments: [],
        candles: [],
        orders: [],
        events: [],
        checkpoints: [],
        optionContracts,
        optionQuotes,
        createdAt: CREATED_AT,
      }),
    ).toThrow(expected);
  });

  it("returns cloned resume records without aliasing the input collections", () => {
    const account = createAccount();
    const pendingOrder = createPendingLimitOrder({
      id: "pending-day-5",
      simulationId: "simulation-1",
      accountId: "account-1",
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 10,
      limitPrice: 31.25,
      currentDay: 5,
      createdAt: CREATED_AT,
    });
    const snapshots = [
      createSnapshot({
        id: "snapshot-day-5",
        day: 5,
        pendingOrders: [pendingOrder],
      }),
    ];
    const segments = [createSegment({ id: "segment-1", startDay: 4, endDay: 10, revealedThroughDay: 8 })];
    const candles = [createCandle({ id: "candle-day-5", segmentId: "segment-1", day: 5 })];
    const orders = [createOrder({ id: "order-day-5", day: 5 })];
    const events = [
      createEvent({
        id: "event-day-5",
        day: 5,
        metadata: { orderId: "order-day-5" },
      }),
    ];
    const checkpoints = [createCheckpoint({ id: "checkpoint-day-5", day: 5 })];
    const originals = structuredClone({ account, snapshots, segments, candles, orders, events, checkpoints });

    const result = resumeAccountFromDay({
      account,
      day: 5,
      snapshots,
      segments,
      candles,
      orders,
      events,
      checkpoints,
      createdAt: CREATED_AT,
    });

    result.account.positions[0].lastPrice = 1;
    result.segments[0].scenario.name = "Mutado";
    result.candles[0].close = 1;
    result.snapshots[0].closingPrices.PETR4 = 1;
    result.snapshots[0].positions[0].lastPrice = 1;
    result.snapshots[0].pendingOrders[0].limitPrice = 1;
    result.orders[0].price = 1;
    result.events[0].metadata.orderId = "mutado";
    result.events[result.events.length - 1].metadata.resumedDay = 99;
    result.checkpoints[0].equity = 1;

    expect({ account, snapshots, segments, candles, orders, events, checkpoints }).toEqual(originals);
  });

  it("filters out other accounts and simulations when resuming", () => {
    const account = createAccount();

    const result = resumeAccountFromDay({
      account,
      day: 5,
      snapshots: [
        createSnapshot({ id: "snapshot-main", day: 5 }),
        createSnapshot({ id: "snapshot-other-account", accountId: "account-2", day: 5 }),
        createSnapshot({ id: "snapshot-other-simulation", simulationId: "simulation-2", day: 5 }),
      ],
      segments: [
        createSegment({ id: "segment-main" }),
        createSegment({ id: "segment-other-account", accountId: "account-2" }),
        createSegment({ id: "segment-other-simulation", simulationId: "simulation-2" }),
      ],
      candles: [
        createCandle({ id: "candle-main", segmentId: "segment-main" }),
        createCandle({ id: "candle-other-account", accountId: "account-2" }),
        createCandle({ id: "candle-other-simulation", simulationId: "simulation-2" }),
      ],
      orders: [
        createOrder({ id: "order-main" }),
        createOrder({ id: "order-other-account", accountId: "account-2" }),
        createOrder({ id: "order-other-simulation", simulationId: "simulation-2" }),
      ],
      events: [
        createEvent({ id: "event-main" }),
        createEvent({ id: "event-other-account", accountId: "account-2" }),
        createEvent({ id: "event-other-simulation", simulationId: "simulation-2" }),
      ],
      checkpoints: [
        createCheckpoint({ id: "checkpoint-main" }),
        createCheckpoint({ id: "checkpoint-other-account", accountId: "account-2" }),
        createCheckpoint({ id: "checkpoint-other-simulation", simulationId: "simulation-2" }),
      ],
      createdAt: CREATED_AT,
    });

    expect(result.snapshots.map((item) => item.id)).toEqual(["snapshot-main"]);
    expect(result.segments.map((item) => item.id)).toEqual(["segment-main"]);
    expect(result.candles.map((item) => item.id)).toEqual(["candle-main"]);
    expect(result.orders.map((item) => item.id)).toEqual(["order-main"]);
    expect(result.checkpoints.map((item) => item.id)).toEqual(["checkpoint-main"]);
    expect(result.events.map((item) => item.id)).toEqual(["event-main", expect.stringMatching(/^event-/)]);
  });

  it("throws when no snapshot exists for the selected day", () => {
    expect(() =>
      resumeAccountFromDay({
        account: createAccount(),
        day: 5,
        snapshots: [createSnapshot({ day: 4 })],
        segments: [],
        candles: [],
        orders: [],
        events: [],
        checkpoints: [],
        createdAt: CREATED_AT,
      }),
    ).toThrow("No account snapshot exists for day 5.");
  });

  it("removes future assumption revisions and their linked events by effective day", () => {
    const revision0 = createAssumptionRevision();
    const revision12 = createAssumptionRevision({
      id: "revision-12",
      effectiveFromDay: 12,
      previousRevisionId: revision0.id,
      riskFreeRate: 0.11,
    });
    const revision31 = createAssumptionRevision({
      id: "revision-31",
      effectiveFromDay: 31,
      previousRevisionId: revision12.id,
      riskFreeRate: 0.12,
      createdAt: "2026-06-01T00:01:00.000Z",
    });
    const revision31Second = createAssumptionRevision({
      id: "revision-31-second",
      effectiveFromDay: 31,
      previousRevisionId: revision31.id,
      riskFreeRate: 0.13,
      createdAt: "2026-06-01T00:02:00.000Z",
    });
    const otherSimulationRevision = createAssumptionRevision({
      id: "revision-other-31",
      simulationId: "simulation-2",
      effectiveFromDay: 31,
    });
    const assumptionRevisions = [
      revision0,
      revision12,
      revision31,
      revision31Second,
      otherSimulationRevision,
    ];
    const events = [
      createEvent({
        id: "event-revision-12",
        accountId: null,
        day: 11,
        kind: "assumptions_changed",
        metadata: {
          assumptionRevisionId: revision12.id,
          effectiveFromDay: 12,
        },
      }),
      createEvent({
        id: "event-revision-12",
        accountId: null,
        day: 11,
        kind: "assumptions_changed",
        metadata: {
          assumptionRevisionId: revision12.id,
          effectiveFromDay: 12,
        },
      }),
      createEvent({
        id: "event-revision-31",
        accountId: null,
        day: 20,
        kind: "assumptions_changed",
        metadata: {
          assumptionRevisionId: revision31.id,
          effectiveFromDay: 31,
        },
      }),
      createEvent({
        id: "event-future-discard-revision-31",
        day: 20,
        kind: "future_discarded",
        metadata: {
          discardedAfterDay: 20,
          assumptionRevisionId: revision31.id,
          cause: "assumptions_changed",
        },
      }),
      createEvent({
        id: "event-revision-31-second",
        accountId: null,
        day: 20,
        kind: "assumptions_changed",
        metadata: {
          assumptionRevisionId: revision31Second.id,
          effectiveFromDay: 31,
        },
      }),
      createEvent({
        id: "event-future-discard-revision-31-second",
        day: 20,
        kind: "future_discarded",
        metadata: {
          discardedAfterDay: 20,
          assumptionRevisionId: revision31Second.id,
          cause: "assumptions_changed",
        },
      }),
      createEvent({ id: "event-order", day: 20 }),
    ];
    const originals = structuredClone({ assumptionRevisions, events });

    const result = resumeAccountFromDay({
      account: createAccount({ currentDay: 40 }),
      day: 20,
      snapshots: [createSnapshot({ id: "snapshot-20", day: 20 })],
      segments: [],
      candles: [],
      orders: [],
      events,
      checkpoints: [],
      assumptionRevisions,
      createdAt: CREATED_AT,
    });

    expect(result.assumptionRevisions.map((revision) => revision.id)).toEqual([
      "revision-0",
      "revision-12",
      "revision-other-31",
    ]);
    expect(result.events.map((event) => event.id)).toEqual([
      "event-revision-12",
      "event-order",
      expect.stringMatching(/^event-/),
    ]);
    expect(result.assumptionRevisions[0]).not.toBe(revision0);
    expect(result.assumptionRevisions[0].assets).not.toBe(revision0.assets);
    expect(result.assumptionRevisions[0].assets[0]).not.toBe(revision0.assets[0]);

    result.assumptionRevisions[0].assets[0].driftAnnual = 99;
    expect({ assumptionRevisions, events }).toEqual(originals);
  });
});
