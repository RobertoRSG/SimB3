import { describe, expect, it } from "vitest";
import type {
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedPosition,
  TimelineEvent,
} from "../account/accountTypes";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import type { OptionContract } from "../options/optionTypes";
import {
  buildOperationalMarketViewModel,
  limitOperationalMarketViewModelToRecentDays,
  type OperationalMarketViewModel,
} from "../ui/operationalMarketViewModel";

const createdAt = "2026-06-15T12:00:00.000Z";

function createAccount(overrides: Partial<SimulatedAccount> = {}): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta simulada",
    initialCapital: 10000,
    cashBalance: 10000,
    currentDay: 2,
    positions: [],
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

function createSegment(
  id: string,
  overrides: Partial<MarketSegment> = {},
): MarketSegment {
  return {
    id,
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
    revealedThroughDay: 2,
    status: "paused",
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

function createCandle(
  segmentId: string,
  ticker: string,
  day: number,
  close: number,
  overrides: Partial<MarketCandle> = {},
): MarketCandle {
  return {
    id: `${segmentId}:${ticker}:${day}`,
    segmentId,
    simulationId: "simulation-1",
    accountId: "account-1",
    ticker,
    day,
    open: close - 1,
    close,
    low: close - 1.5,
    high: close + 0.5,
    effectiveVolatilityAnnual: 0.24,
    ...overrides,
  };
}

function createSnapshot(
  day: number,
  equity: number,
  overrides: Partial<DailyAccountSnapshot> = {},
): DailyAccountSnapshot {
  return {
    id: `account-1:${day}`,
    segmentId: "segment-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    day,
    cashBalance: equity,
    positionsValue: 0,
    equity,
    absoluteResult: equity - 10000,
    returnPercent: (equity - 10000) / 10000,
    positionCount: 0,
    closingPrices: {},
    positions: [],
    ...overrides,
    pendingOrders: overrides.pendingOrders ?? [],
    createdAt: overrides.createdAt ?? `2026-06-15T12:0${day}:00.000Z`,
  };
}

function createEvent(
  id: string,
  kind: TimelineEvent["kind"],
  day: number,
  createdAtOverride: string,
  overrides: Partial<TimelineEvent> = {},
): TimelineEvent {
  return {
    id,
    simulationId: "simulation-1",
    accountId: "account-1",
    day,
    kind,
    label: `Evento ${id}`,
    detail: "",
    cashImpact: 0,
    portfolioValueAfter: null,
    createdAt: createdAtOverride,
    metadata: {},
    ...overrides,
  };
}

const petrCall: OptionContract = {
  id: "contract-call",
  code: "PETR4-C-33-3300",
  simulationId: "simulation-1",
  accountId: "account-1",
  underlyingTicker: "PETR4",
  type: "call",
  strike: 33,
  expirationDay: 33,
  source: "automatic",
  exerciseStyle: "european",
  multiplier: 1,
  createdAt,
};

const valeCallAtDay60: OptionContract = {
  ...petrCall,
  id: "contract-vale3-call-60",
  code: "VALE3-C-60-6000",
  underlyingTicker: "VALE3",
  strike: 60,
  expirationDay: 60,
};

const segments = [createSegment("segment-1")];
const candles = [
  createCandle("segment-1", "PETR4", 3, 35),
  createCandle("segment-1", "PETR4", 1, 33),
  createCandle("segment-1", "VALE3", 1, 62),
  createCandle("segment-1", "PETR4", 2, 34),
  createCandle("segment-1", "VALE3", 2, 63),
  createCandle("segment-1", "VALE3", 3, 64),
];
const snapshots = [createSnapshot(2, 10200), createSnapshot(0, 10000), createSnapshot(1, 10100)];

describe("buildOperationalMarketViewModel", () => {
  it("exposes confirmed candles, sorted account series and historical cursor state", () => {
    const viewModel = buildOperationalMarketViewModel({
      account: createAccount(),
      segments,
      candles,
      snapshots,
      events: [],
      selectedTicker: "PETR4",
      selectedDay: 1,
      simulationCreatedAt: "2026-08-27T14:00:00.000Z",
    });

    expect(viewModel).toMatchObject({
      selectedTicker: "PETR4",
      selectedDay: 1,
      currentDay: 2,
      isHistorical: true,
    });
    expect(viewModel.candles.map((item) => item.day)).toEqual([1, 2]);
    expect(viewModel.candles.map((item) => item.tradingDate)).toEqual([
      "2026-08-28",
      "2026-08-31",
    ]);
    expect(viewModel.selectedTradingDate).toBe("2026-08-28");
    expect(viewModel.candles[0].ohlc).toEqual([32, 33, 31.5, 33.5]);
    expect(viewModel.candles[0].volatilityAnnual).toBe(0.24);
    expect(viewModel.equity).toEqual([
      { day: 0, value: 10000 },
      { day: 1, value: 10100 },
      { day: 2, value: 10200 },
    ]);
    expect(viewModel.result).toEqual([
      { day: 0, value: 0 },
      { day: 1, value: 100 },
      { day: 2, value: 200 },
    ]);
  });

  it("derives stable sorted tickers only from confirmed segment candles", () => {
    const viewModel = buildOperationalMarketViewModel({
      account: createAccount(),
      segments: [
        createSegment("segment-2", {
          tickers: ["ABEV3"],
          revealedThroughDay: 0,
        }),
        ...segments,
      ],
      candles: [
        createCandle("segment-2", "ABEV3", 1, 15),
        createCandle("segment-1", "ITUB4", 3, 31),
        ...candles,
      ],
      snapshots,
      events: [],
      selectedTicker: "PETR4",
      selectedDay: 2,
    });

    expect(viewModel.availableTickers).toEqual(["PETR4", "VALE3"]);
  });

  it("keeps catalog tickers selectable before any candle is confirmed", () => {
    const viewModel = buildOperationalMarketViewModel({
      account: createAccount({ currentDay: 0 }),
      segments: [],
      candles: [],
      snapshots: [createSnapshot(0, 10000)],
      events: [],
      selectedTicker: "VALE3",
      selectedDay: 0,
      catalogTickers: ["PETR4", "VALE3", "ITUB4"],
    });

    expect(viewModel.availableTickers).toEqual(["ITUB4", "PETR4", "VALE3"]);
    expect(viewModel.selectedTicker).toBe("VALE3");
    expect(viewModel.candles).toEqual([]);
    expect(viewModel.selectedCandle).toBeNull();
  });

  it("clamps selected day to the account current day and reads only an exact selected candle", () => {
    const clampedPast = buildOperationalMarketViewModel({
      account: createAccount(),
      segments,
      candles,
      snapshots,
      events: [],
      selectedTicker: "PETR4",
      selectedDay: -3,
    });
    const clampedFuture = buildOperationalMarketViewModel({
      account: createAccount(),
      segments,
      candles,
      snapshots,
      events: [],
      selectedTicker: "PETR4",
      selectedDay: 99,
    });

    expect(clampedPast.selectedDay).toBe(0);
    expect(clampedPast.selectedCandle).toBeNull();
    expect(clampedFuture.selectedDay).toBe(2);
    expect(clampedFuture.isHistorical).toBe(false);
    expect(clampedFuture.selectedCandle?.id).toBe("segment-1:PETR4:2");
  });

  it("keeps only operational visual timeline markers sorted by day and creation date", () => {
    const viewModel = buildOperationalMarketViewModel({
      account: createAccount(),
      segments,
      candles,
      snapshots,
      events: [
        createEvent("note", "note", 1, "2026-06-15T12:01:00.000Z"),
        createEvent("order", "order_executed", 1, "2026-06-15T12:02:00.000Z"),
        createEvent("limit-fill", "limit_order_filled", 1, "2026-06-15T12:02:30.000Z", {
          label: "Compra limitada executada",
        }),
        createEvent("checkpoint", "checkpoint_created", 1, "2026-06-15T12:01:30.000Z"),
        createEvent("scenario", "scenario_changed", 2, "2026-06-15T12:03:00.000Z"),
        createEvent("resume", "historical_resumed", 2, "2026-06-15T12:04:00.000Z"),
        createEvent("advanced", "time_advanced", 2, "2026-06-15T12:05:00.000Z"),
        createEvent("created", "account_created", 0, "2026-06-15T12:00:00.000Z"),
        createEvent("generated", "segment_generated", 0, "2026-06-15T12:00:30.000Z"),
        createEvent("playback-started", "playback_started", 1, "2026-06-15T12:01:10.000Z"),
        createEvent("playback-paused", "playback_paused", 1, "2026-06-15T12:01:20.000Z"),
        createEvent("playback-completed", "playback_completed", 1, "2026-06-15T12:01:40.000Z"),
        createEvent("future-discarded", "future_discarded", 2, "2026-06-15T12:04:30.000Z"),
      ],
      selectedTicker: "PETR4",
      selectedDay: 2,
    });

    expect(
      viewModel.markers.map(({ id, day, label, kind }) => ({ id, day, label, kind })),
    ).toEqual([
      { id: "checkpoint", day: 1, label: "Evento checkpoint", kind: "checkpoint_created" },
      { id: "order", day: 1, label: "Evento order", kind: "order_executed" },
      {
        id: "limit-fill",
        day: 1,
        label: "Compra limitada executada",
        kind: "limit_order_filled",
      },
      { id: "scenario", day: 2, label: "Evento scenario", kind: "scenario_changed" },
      { id: "resume", day: 2, label: "Evento resume", kind: "historical_resumed" },
    ]);
  });

  it("falls back from empty or unavailable selected tickers and returns empty series when no ticker is available", () => {
    const emptySelectedTicker = buildOperationalMarketViewModel({
      account: createAccount(),
      segments,
      candles,
      snapshots,
      events: [],
      selectedTicker: "",
      selectedDay: 2,
    });
    const staleSelectedTicker = buildOperationalMarketViewModel({
      account: createAccount(),
      segments,
      candles,
      snapshots,
      events: [],
      selectedTicker: "BBDC4",
      selectedDay: 2,
    });
    const futureOnlySelectedTicker = buildOperationalMarketViewModel({
      account: createAccount(),
      segments,
      candles: [createCandle("segment-1", "WEGE3", 3, 42)],
      snapshots,
      events: [],
      selectedTicker: "WEGE3",
      selectedDay: 2,
    });

    expect(emptySelectedTicker.selectedTicker).toBe("PETR4");
    expect(staleSelectedTicker.selectedTicker).toBe("PETR4");
    expect(futureOnlySelectedTicker).toMatchObject({
      selectedTicker: "",
      availableTickers: [],
      candles: [],
      selectedCandle: null,
    });
  });

  it("filters snapshots and account series by account, simulation and current day", () => {
    const viewModel = buildOperationalMarketViewModel({
      account: createAccount({ currentDay: 1 }),
      segments,
      candles,
      snapshots: [
        createSnapshot(2, 10200),
        createSnapshot(1, 10100),
        createSnapshot(0, 10000),
        createSnapshot(1, 99999, { id: "other-account", accountId: "account-2" }),
        createSnapshot(1, 88888, { id: "other-simulation", simulationId: "simulation-2" }),
      ],
      events: [],
      selectedTicker: "PETR4",
      selectedDay: 1,
    });

    expect(viewModel.equity).toEqual([
      { day: 0, value: 10000 },
      { day: 1, value: 10100 },
    ]);
    expect(viewModel.result).toEqual([
      { day: 0, value: 0 },
      { day: 1, value: 100 },
    ]);
  });

  it("filters markers by account, simulation and current day", () => {
    const viewModel = buildOperationalMarketViewModel({
      account: createAccount({ currentDay: 1 }),
      segments,
      candles,
      snapshots,
      events: [
        createEvent("order", "order_executed", 1, "2026-06-15T12:01:00.000Z"),
        createEvent("future", "checkpoint_created", 2, "2026-06-15T12:02:00.000Z"),
        createEvent("other-account", "scenario_changed", 1, "2026-06-15T12:03:00.000Z", {
          accountId: "account-2",
        }),
        createEvent("other-simulation", "historical_resumed", 1, "2026-06-15T12:04:00.000Z", {
          simulationId: "simulation-2",
        }),
      ],
      selectedTicker: "PETR4",
      selectedDay: 1,
    });

    expect(
      viewModel.markers.map(({ id, day, label, kind }) => ({ id, day, label, kind })),
    ).toEqual([{ id: "order", day: 1, label: "Evento order", kind: "order_executed" }]);
  });

  it("deduplicates confirmed candles by ticker and day preferring the latest segment", () => {
    const viewModel = buildOperationalMarketViewModel({
      account: createAccount(),
      segments: [
        createSegment("segment-1", { startDay: 0, updatedAt: "2026-06-15T12:00:00.000Z" }),
        createSegment("segment-2", { startDay: 1, updatedAt: "2026-06-15T12:01:00.000Z" }),
        createSegment("segment-3", { startDay: 1, updatedAt: "2026-06-15T12:02:00.000Z" }),
      ],
      candles: [
        createCandle("segment-1", "PETR4", 1, 31),
        createCandle("segment-2", "PETR4", 1, 32),
        createCandle("segment-3", "PETR4", 1, 33),
        createCandle("segment-1", "PETR4", 2, 34),
      ],
      snapshots,
      events: [],
      selectedTicker: "PETR4",
      selectedDay: 1,
    });

    expect(viewModel.candles.map((item) => item.day)).toEqual([1, 2]);
    expect(viewModel.candles[0].ohlc).toEqual([32, 33, 31.5, 33.5]);
    expect(viewModel.selectedCandle?.id).toBe("segment-3:PETR4:1");
  });

  it("does not mutate provided inputs", () => {
    const account = createAccount();
    const inputSegments = [createSegment("segment-1")];
    const inputCandles = [...candles];
    const inputSnapshots = [...snapshots];
    const inputEvents = [createEvent("order", "order_executed", 1, createdAt)];
    const original = structuredClone({
      account,
      inputSegments,
      inputCandles,
      inputSnapshots,
      inputEvents,
    });

    const viewModel = buildOperationalMarketViewModel({
      account,
      segments: inputSegments,
      candles: inputCandles,
      snapshots: inputSnapshots,
      events: inputEvents,
      selectedTicker: "PETR4",
      selectedDay: 1,
    });
    viewModel.candles[0].ohlc[0] = 999;
    if (viewModel.selectedCandle) viewModel.selectedCandle.close = 999;

    expect({ account, inputSegments, inputCandles, inputSnapshots, inputEvents }).toEqual(original);
  });
});

describe("limitOperationalMarketViewModelToRecentDays", () => {
  const baseViewModel: OperationalMarketViewModel = {
    selectedTicker: "PETR4",
    selectedDay: 5,
    currentDay: 5,
    isHistorical: false,
    availableTickers: ["PETR4"],
    candles: [1, 2, 3, 4, 5].map((day) => ({
      day,
      ohlc: [30, 31, 29, 31.5] as [number, number, number, number],
      volatilityAnnual: 0.3,
    })),
    equity: [1, 2, 3, 4, 5].map((day) => ({ day, value: 10000 + day })),
    result: [1, 2, 3, 4, 5].map((day) => ({ day, value: day })),
    markers: [
      {
        id: "m1",
        day: 1,
        shape: "triangle",
        fill: "#22c55e",
        ring: null,
        anchor: "low",
        label: "Ordem executada",
        tooltip: "Dia 1 — Ordem executada.",
        kind: "order_executed",
      },
      {
        id: "m4",
        day: 4,
        shape: "triangle",
        fill: "#22c55e",
        ring: null,
        anchor: "low",
        label: "Ordem executada",
        tooltip: "Dia 4 — Ordem executada.",
        kind: "order_executed",
      },
    ],
    selectedCandle: null,
    optionOverlays: { strikes: [], expirations: [] },
  };

  it("keeps only the most recent N confirmed days across candles, curves and markers", () => {
    const limited = limitOperationalMarketViewModelToRecentDays(baseViewModel, 2);

    expect(limited.candles.map((candle) => candle.day)).toEqual([4, 5]);
    expect(limited.equity.map((point) => point.day)).toEqual([4, 5]);
    expect(limited.result.map((point) => point.day)).toEqual([4, 5]);
    expect(limited.markers.map((marker) => marker.day)).toEqual([4]);
  });

  it("returns an equivalent view model for the 'all' window", () => {
    const limited = limitOperationalMarketViewModelToRecentDays(baseViewModel, "all");

    expect(limited).toEqual(baseViewModel);
  });

  it("does not mutate the input view model", () => {
    const snapshot = JSON.parse(JSON.stringify(baseViewModel));

    limitOperationalMarketViewModelToRecentDays(baseViewModel, 1);

    expect(baseViewModel).toEqual(snapshot);
  });
});

describe("classificacao visual dos marcadores", () => {
  function markersFor(events: TimelineEvent[], selectedTicker: string) {
    return buildOperationalMarketViewModel({
      account: createAccount(),
      segments,
      candles,
      snapshots,
      events,
      optionContracts: [petrCall],
      selectedTicker,
      selectedDay: 2,
    }).markers;
  }

  it("classifies a stock buy as a low green triangle", () => {
    const markers = markersFor(
      [
        createEvent("buy-petr4", "order_executed", 1, "2026-06-15T12:01:00.000Z", {
          metadata: { ticker: "PETR4", side: "buy", quantity: 100, price: 33.5, grossValue: 3350 },
        }),
      ],
      "PETR4",
    );

    expect(markers).toHaveLength(1);
    expect(markers[0]).toMatchObject({
      shape: "triangle",
      fill: "#22c55e",
      ring: null,
      anchor: "low",
      label: "Compra de ação",
    });
    expect(markers[0].tooltip).toContain("100");
    expect(markers[0].tooltip).toContain("PETR4");
  });

  it("classifies a stock sell as a high red inverted triangle", () => {
    const markers = markersFor(
      [
        createEvent("sell-petr4", "order_executed", 1, "2026-06-15T12:01:00.000Z", {
          metadata: { ticker: "PETR4", side: "sell", quantity: 50, price: 34, grossValue: 1700 },
        }),
      ],
      "PETR4",
    );

    expect(markers).toHaveLength(1);
    expect(markers[0]).toMatchObject({
      shape: "triangle-down",
      fill: "#ef4444",
      ring: null,
      anchor: "high",
      label: "Venda de ação",
    });
  });

  it("resolves call/put via the option contract lookup when optionType is absent from metadata", () => {
    const markers = markersFor(
      [
        createEvent("sell-call", "order_executed", 1, "2026-06-15T12:01:00.000Z", {
          metadata: {
            optionContractId: "contract-call",
            underlyingTicker: "PETR4",
            strike: 33,
            expirationDay: 33,
            side: "sell",
            quantity: 100,
            price: 1.2,
            grossValue: 120,
          },
        }),
      ],
      "PETR4",
    );

    expect(markers).toHaveLength(1);
    expect(markers[0]).toMatchObject({
      shape: "diamond",
      fill: "#ef4444",
      ring: "#38bdf8",
      anchor: "high",
      label: "Venda de call",
    });
    expect(markers[0].tooltip).toContain("PETR4-C-33-3300");
  });

  it("never guesses call or put when the option contract is unknown", () => {
    const markers = markersFor(
      [
        createEvent("sell-unknown-option", "order_executed", 1, "2026-06-15T12:01:00.000Z", {
          metadata: {
            optionContractId: "contract-missing",
            underlyingTicker: "PETR4",
            side: "sell",
            quantity: 100,
            price: 1.2,
            grossValue: 120,
          },
        }),
      ],
      "PETR4",
    );

    expect(markers).toHaveLength(1);
    expect(markers[0]).toMatchObject({
      shape: "diamond",
      fill: "#ef4444",
      ring: null,
      label: "Venda de opção",
      anchor: "high",
    });
  });

  it("classifies option_exercised and option_expired events", () => {
    const exercised = markersFor(
      [
        createEvent("exercise", "option_exercised", 1, "2026-06-15T12:01:00.000Z", {
          metadata: {
            optionContractId: "contract-call",
            underlyingTicker: "PETR4",
            optionType: "call",
            strike: 33,
            expirationDay: 33,
            signedQuantity: 100,
            exercised: true,
            underlyingDelta: 100,
          },
        }),
      ],
      "PETR4",
    );
    const expired = markersFor(
      [
        createEvent("expire", "option_expired", 1, "2026-06-15T12:01:00.000Z", {
          metadata: {
            optionContractId: "contract-call",
            underlyingTicker: "PETR4",
            optionType: "call",
            strike: 33,
            expirationDay: 33,
            signedQuantity: 100,
            exercised: false,
            underlyingDelta: 0,
          },
        }),
      ],
      "PETR4",
    );

    expect(exercised[0]).toMatchObject({
      shape: "diamond",
      ring: "#eab308",
      label: "Exercício",
    });
    expect(expired[0]).toMatchObject({
      shape: "circle",
      label: "Virou po",
    });
  });

  it("filters out markers for a different ticker but keeps ticker-agnostic events", () => {
    const markers = markersFor(
      [
        createEvent("vale-buy", "order_executed", 1, "2026-06-15T12:01:00.000Z", {
          metadata: { ticker: "VALE3", side: "buy", quantity: 10, price: 62, grossValue: 620 },
        }),
        createEvent("checkpoint", "checkpoint_created", 1, "2026-06-15T12:02:00.000Z"),
      ],
      "PETR4",
    );

    expect(markers).toHaveLength(1);
    expect(markers[0]).toMatchObject({ id: "checkpoint", shape: "pin", anchor: "high" });
  });

  it("shows an option order only on its underlying ticker's chart", () => {
    const event = createEvent("petr-call-buy", "order_executed", 1, "2026-06-15T12:01:00.000Z", {
      metadata: {
        optionContractId: "contract-call",
        underlyingTicker: "PETR4",
        strike: 33,
        expirationDay: 33,
        side: "buy",
        quantity: 100,
        price: 1.5,
        grossValue: 150,
      },
    });

    expect(markersFor([event], "PETR4")).toHaveLength(1);
    expect(markersFor([event], "VALE3")).toHaveLength(0);
  });

  it("keeps a reloaded VALE3 call sale and exercise out of the PETR4 chart", () => {
    const account = createAccount({ currentDay: 60 });
    const lifecycleEvents = [
      createEvent("vale3-call-sale", "order_executed", 30, "2026-07-20T12:30:00.000Z", {
        metadata: {
          optionContractId: valeCallAtDay60.id,
          underlyingTicker: "VALE3",
          side: "sell",
          quantity: valeCallAtDay60.multiplier,
          price: 2.4,
          grossValue: 2.4,
        },
      }),
      createEvent("vale3-call-exercise", "option_exercised", 60, "2026-07-20T13:00:00.000Z", {
        metadata: {
          optionContractId: valeCallAtDay60.id,
          underlyingTicker: "VALE3",
          signedQuantity: -valeCallAtDay60.multiplier,
          exercised: true,
          underlyingDelta: -valeCallAtDay60.multiplier,
        },
      }),
    ];
    const lifecycleSegments = [
      createSegment("segment-lifecycle", {
        endDay: 60,
        revealedThroughDay: 60,
        status: "completed",
      }),
    ];
    const lifecycleCandles = [
      createCandle("segment-lifecycle", "VALE3", 30, 60.5),
      createCandle("segment-lifecycle", "VALE3", 60, 64),
      createCandle("segment-lifecycle", "PETR4", 60, 31.5),
    ];
    const lifecycleSnapshots = [
      createSnapshot(30, 50480, { createdAt: "2026-07-20T12:30:00.000Z" }),
      createSnapshot(60, 54200, { createdAt: "2026-07-20T13:00:00.000Z" }),
    ];
    const buildLifecycleViewModel = (selectedTicker: string) =>
      buildOperationalMarketViewModel({
        account,
        segments: lifecycleSegments,
        candles: lifecycleCandles,
        snapshots: lifecycleSnapshots,
        events: lifecycleEvents,
        optionContracts: [valeCallAtDay60],
        catalogTickers: ["PETR4", "VALE3"],
        selectedTicker,
        selectedDay: 60,
      });

    expect(buildLifecycleViewModel("VALE3").markers.map((marker) => marker.label)).toEqual([
      "Venda de call",
      "Exercício",
    ]);
    expect(buildLifecycleViewModel("PETR4").markers).toEqual([]);
  });
});

describe("overlays de opção", () => {
  function optionPosition(
    id: string,
    overrides: Partial<SimulatedPosition> = {},
  ): SimulatedPosition {
    return {
      id,
      accountId: "account-1",
      ticker: "PETR4-C-33-3300",
      name: "PETR4-C-33-3300",
      assetClass: "call",
      sector: "Opções",
      quantity: 1,
      averagePrice: 5,
      lastPrice: 5.2,
      volatilityAnnual: 0.3,
      driftAnnual: 0,
      openedAtDay: 1,
      updatedAtDay: 2,
      optionContractId: "contract-call",
      underlyingTicker: "PETR4",
      strike: 33,
      expirationDay: 33,
      ...overrides,
    };
  }

  function buildOverlays(positions: SimulatedPosition[], selectedTicker = "PETR4") {
    return buildOperationalMarketViewModel({
      account: createAccount({ positions }),
      segments,
      candles,
      snapshots,
      events: [],
      selectedTicker,
      selectedDay: 2,
    }).optionOverlays;
  }

  it("exposes a strike line and an expiration line for one open call", () => {
    const overlays = buildOverlays([optionPosition("pos-call")]);

    expect(overlays.strikes).toEqual([
      { id: "pos-call", value: 33, label: "PETR4-C-33-3300 · R$ 33,00", color: "#38bdf8" },
    ]);
    expect(overlays.expirations).toEqual([{ day: 33, label: "Venc. dia 33" }]);
  });

  it("colors a put position's strike line with the put color", () => {
    const overlays = buildOverlays([
      optionPosition("pos-put", {
        ticker: "PETR4-P-33-3300",
        name: "PETR4-P-33-3300",
        assetClass: "put",
      }),
    ]);

    expect(overlays.strikes).toEqual([
      { id: "pos-put", value: 33, label: "PETR4-P-33-3300 · R$ 33,00", color: "#fb923c" },
    ]);
  });

  it("collapses two positions expiring on the same day into a single expiration line", () => {
    const overlays = buildOverlays([
      optionPosition("pos-call-33", { strike: 33 }),
      optionPosition("pos-call-35", {
        id: "pos-call-35",
        ticker: "PETR4-C-33-3500",
        name: "PETR4-C-33-3500",
        strike: 35,
      }),
    ]);

    expect(overlays.strikes).toHaveLength(2);
    expect(overlays.strikes.map((strike) => strike.value)).toEqual([33, 35]);
    expect(overlays.expirations).toEqual([{ day: 33, label: "Venc. dia 33" }]);
  });

  it("ignores positions of a different underlying, already expired options and plain stocks", () => {
    const overlays = buildOverlays([
      optionPosition("pos-other-underlying", {
        id: "pos-other-underlying",
        underlyingTicker: "VALE3",
      }),
      optionPosition("pos-expired", {
        id: "pos-expired",
        expirationDay: 1,
      }),
      {
        id: "pos-stock",
        accountId: "account-1",
        ticker: "PETR4",
        name: "Petrobras PN",
        assetClass: "stock",
        sector: "Energia",
        quantity: 100,
        averagePrice: 30,
        lastPrice: 34,
        volatilityAnnual: 0.24,
        driftAnnual: 0,
        openedAtDay: 0,
        updatedAtDay: 2,
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      },
    ]);

    expect(overlays.strikes).toEqual([]);
    expect(overlays.expirations).toEqual([]);
  });

  it("does not mutate the provided positions", () => {
    const positions = [optionPosition("pos-call")];
    const snapshot = JSON.parse(JSON.stringify(positions));

    buildOverlays(positions);

    expect(positions).toEqual(snapshot);
  });
});
