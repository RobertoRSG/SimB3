import { describe, expect, it } from "vitest";
import { applyAssumptionChange } from "../assumptions/applyAssumptionChange";
import {
  createSimulationAssumptionRevision,
  resolveSimulationAssumptionRevision,
} from "../assumptions/simulationAssumptions";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import type { SimulatedAccount, TimelineEvent } from "../account/accountTypes";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { createDefaultSimulation } from "../domain/factories";
import type { OptionQuote } from "../options/optionTypes";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";

const CREATED_AT = "2026-07-21T12:00:00.000Z";

function createSimulation() {
  return {
    ...createDefaultSimulation(),
    id: "simulation-a",
    riskFreeRate: 0.1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function createAccount(): SimulatedAccount {
  return {
    id: "account-a",
    simulationId: "simulation-a",
    name: "Conta A",
    initialCapital: 50_000,
    cashBalance: 50_000,
    currentDay: 30,
    positions: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function createSegment(overrides: Partial<MarketSegment> = {}): MarketSegment {
  return {
    id: "segment-a",
    simulationId: "simulation-a",
    accountId: "account-a",
    startDay: 20,
    endDay: 40,
    scenario: {
      id: "scenario-a",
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
    revealedThroughDay: 30,
    status: "paused",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function createCandle(overrides: Partial<MarketCandle> = {}): MarketCandle {
  const segmentId = overrides.segmentId ?? "segment-a";
  const ticker = overrides.ticker ?? "PETR4";
  const day = overrides.day ?? 30;
  return {
    id: `${segmentId}:${ticker}:${day}`,
    segmentId,
    simulationId: "simulation-a",
    accountId: "account-a",
    ticker,
    day,
    open: 30,
    high: 33,
    low: 29,
    close: 32,
    effectiveVolatilityAnnual: 0.32,
    ...overrides,
  };
}

function createQuote(overrides: Partial<OptionQuote> = {}): OptionQuote {
  return {
    id: "quote-a-30",
    contractId: "contract-a",
    simulationId: "simulation-a",
    accountId: "account-a",
    day: 30,
    underlyingPrice: 32,
    marketPrice: 2,
    theoreticalPrice: 2,
    intrinsicValue: 0,
    timeValue: 2,
    delta: 0.5,
    theta: -0.01,
    volatilityAnnual: 0.32,
    moneyness: "ATM",
    ...overrides,
  };
}

function createEvent(overrides: Partial<TimelineEvent> = {}): TimelineEvent {
  return {
    id: "event-existing",
    simulationId: "simulation-a",
    accountId: "account-a",
    day: 30,
    kind: "playback_paused",
    label: "Playback pausado",
    detail: "Mercado sintetico pausado.",
    cashImpact: 0,
    portfolioValueAfter: 50_000,
    createdAt: "2026-01-01T00:00:00.000Z",
    metadata: {},
    ...overrides,
  };
}

function createInitialRevision() {
  return createSimulationAssumptionRevision({
    simulation: createSimulation(),
    assets: ASSET_CATALOG,
    effectiveFromDay: 0,
    id: "revision-a-0",
    createdAt: "2026-01-01T00:00:00.000Z",
  });
}

describe("applyAssumptionChange", () => {
  it("applies a next-day revision, discards only scoped future state, and records structured changes", () => {
    const simulation = createSimulation();
    const account = createAccount();
    const initialRevision = createInitialRevision();
    const values = {
      riskFreeRate: 0.11,
      assets: initialRevision.assets.map((asset) =>
        asset.ticker === "PETR4"
          ? { ...asset, driftAnnual: 0.075, volatilityAnnual: 0.36 }
          : { ...asset },
      ),
    };
    const marketSegments = [
      createSegment(),
      createSegment({
        id: "segment-other-account",
        accountId: "account-b",
        startDay: 30,
        endDay: 45,
        revealedThroughDay: 30,
        status: "reserved",
      }),
      createSegment({
        id: "segment-other-simulation",
        simulationId: "simulation-b",
        startDay: 30,
        endDay: 45,
        revealedThroughDay: 30,
        status: "reserved",
      }),
    ];
    const marketCandles = [
      createCandle({ day: 30 }),
      createCandle({ day: 31 }),
      createCandle({
        segmentId: "segment-other-account",
        accountId: "account-b",
        day: 31,
      }),
      createCandle({
        segmentId: "segment-other-simulation",
        simulationId: "simulation-b",
        day: 31,
      }),
    ];
    const futurePending = createPendingLimitOrder({
      id: "pending-future",
      simulationId: simulation.id,
      accountId: account.id,
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 10,
      limitPrice: 30,
      currentDay: 31,
      createdAt: "2026-01-02T00:00:00.000Z",
    });
    const pastPending = createPendingLimitOrder({
      ...futurePending,
      id: "pending-past",
      currentDay: 30,
    });
    const filledFuturePending = {
      ...futurePending,
      id: "pending-filled",
      status: "filled" as const,
      filledDay: 31,
    };
    const otherPending = { ...futurePending, id: "pending-other", accountId: "account-b" };
    const pendingOrders = [futurePending, pastPending, filledFuturePending, otherPending];
    const timelineEvents = [createEvent()];
    const optionQuotes = [
      createQuote({ id: "quote-a-30", day: 30 }),
      createQuote({ id: "quote-a-31", day: 31 }),
      createQuote({ id: "quote-b-31", accountId: "account-b", day: 31 }),
      createQuote({ id: "quote-other-simulation", simulationId: "simulation-b", day: 31 }),
    ];
    const originals = structuredClone({
      simulation,
      account,
      revisions: [initialRevision],
      values,
      marketSegments,
      marketCandles,
      pendingOrders,
      timelineEvents,
      optionQuotes,
    });

    const result = applyAssumptionChange({
      simulation,
      account,
      revisions: [initialRevision],
      values,
      marketSegments,
      marketCandles,
      pendingOrders,
      timelineEvents,
      optionQuotes,
      createdAt: CREATED_AT,
      revisionId: "revision-a-31",
    });

    expect(result.simulation).toMatchObject({ riskFreeRate: 0.11, updatedAt: CREATED_AT });
    expect(result.revision).toMatchObject({
      id: "revision-a-31",
      effectiveFromDay: 31,
      previousRevisionId: "revision-a-0",
      riskFreeRate: 0.11,
    });
    expect(result.assumptionRevisions.map((revision) => revision.id)).toEqual([
      "revision-a-0",
      "revision-a-31",
    ]);
    expect(result.discardedReservedFuture).toBe(true);
    expect(result.marketSegments).toEqual([
      marketSegments[1],
      marketSegments[2],
      { ...marketSegments[0], endDay: 30, revealedThroughDay: 30, status: "completed" },
    ]);
    expect(result.marketCandles.map((candle) => candle.id)).toEqual([
      "segment-other-account:PETR4:31",
      "segment-other-simulation:PETR4:31",
      "segment-a:PETR4:30",
    ]);
    expect(result.optionQuotes.map((quote) => quote.id)).toEqual([
      "quote-b-31",
      "quote-other-simulation",
      "quote-a-30",
    ]);
    expect(result.pendingOrders.find((order) => order.id === "pending-future")).toMatchObject({
      status: "discarded",
      updatedAt: CREATED_AT,
      discardedAt: CREATED_AT,
    });
    expect(result.pendingOrders.find((order) => order.id === "pending-past")).toEqual(pastPending);
    expect(result.pendingOrders.find((order) => order.id === "pending-filled")).toEqual(filledFuturePending);
    expect(result.pendingOrders.find((order) => order.id === "pending-other")).toEqual(otherPending);

    const futureEvent = result.timelineEvents.find((event) => event.kind === "future_discarded");
    expect(futureEvent).toMatchObject({
      accountId: "account-a",
      day: 30,
      metadata: {
        discardedAfterDay: 30,
        assumptionRevisionId: "revision-a-31",
        cause: "assumptions_changed",
      },
    });
    const changeEvent = result.timelineEvents.find((event) => event.kind === "assumptions_changed");
    expect(changeEvent).toMatchObject({
      simulationId: "simulation-a",
      accountId: "account-a",
      day: 30,
      label: "Premissas alteradas",
      cashImpact: 0,
      portfolioValueAfter: null,
      createdAt: CREATED_AT,
    });
    expect(changeEvent?.metadata).toMatchObject({
      assumptionRevisionId: "revision-a-31",
      effectiveFromDay: 31,
      previousRevisionId: "revision-a-0",
      changedFieldCount: 3,
      discardedReservedFuture: true,
    });
    expect(changeEvent?.detail).toContain("Taxa livre de risco");
    expect(changeEvent?.detail).toContain("PETR4 Tendência anual");
    expect(changeEvent?.detail).toContain("PETR4 volatilidade anual");
    expect(changeEvent?.detail).toContain("10.00% -> 11.00%");
    expect(changeEvent?.detail).toContain("6.00% -> 7.50%");
    expect(changeEvent?.detail).toContain("32.00% -> 36.00%");
    expect(changeEvent?.detail).not.toMatch(/recomend|comprar|vender|investir/i);
    expect({
      simulation,
      account,
      revisions: [initialRevision],
      values,
      marketSegments,
      marketCandles,
      pendingOrders,
      timelineEvents,
      optionQuotes,
    }).toEqual(originals);
  });

  it("rejects values that do not change the current resolved revision", () => {
    const simulation = createSimulation();
    const initialRevision = createInitialRevision();

    expect(() =>
      applyAssumptionChange({
        simulation,
        account: createAccount(),
        revisions: [initialRevision],
        values: {
          riskFreeRate: initialRevision.riskFreeRate,
          assets: initialRevision.assets.map((asset) => ({ ...asset })),
        },
        marketSegments: [],
        marketCandles: [],
        pendingOrders: [],
        timelineEvents: [],
        optionQuotes: [],
      }),
    ).toThrow("Assumption change must modify at least one value.");
  });

  it("supports a simulation-level change before an account exists", () => {
    const simulation = createSimulation();
    const initialRevision = createInitialRevision();

    const result = applyAssumptionChange({
      simulation,
      account: null,
      revisions: [initialRevision],
      values: {
        riskFreeRate: 0.115,
        assets: initialRevision.assets.map((asset) => ({ ...asset })),
      },
      marketSegments: [createSegment()],
      marketCandles: [createCandle({ day: 31 })],
      pendingOrders: [],
      timelineEvents: [],
      optionQuotes: [createQuote({ day: 31 })],
      createdAt: CREATED_AT,
      revisionId: "revision-a-1",
    });

    expect(result.revision).toMatchObject({
      id: "revision-a-1",
      effectiveFromDay: 1,
      previousRevisionId: "revision-a-0",
    });
    expect(result.discardedReservedFuture).toBe(false);
    expect(result.marketSegments).toEqual([createSegment()]);
    expect(result.marketCandles).toEqual([createCandle({ day: 31 })]);
    expect(result.optionQuotes).toEqual([createQuote({ day: 31 })]);
    expect(result.timelineEvents).toHaveLength(1);
    expect(result.timelineEvents[0]).toMatchObject({
      simulationId: "simulation-a",
      accountId: null,
      day: 0,
      kind: "assumptions_changed",
      metadata: {
        assumptionRevisionId: "revision-a-1",
        effectiveFromDay: 1,
        previousRevisionId: "revision-a-0",
        changedFieldCount: 1,
        discardedReservedFuture: false,
      },
    });
    expect(result.timelineEvents.some((event) => event.kind === "future_discarded")).toBe(false);
  });

  it("chains two changes reviewed on the same confirmed day", () => {
    const simulation = createSimulation();
    const initialRevision = createInitialRevision();
    const first = applyAssumptionChange({
      simulation,
      account: null,
      revisions: [initialRevision],
      values: {
        riskFreeRate: 0.11,
        assets: initialRevision.assets.map((asset) => ({ ...asset })),
      },
      marketSegments: [],
      marketCandles: [],
      pendingOrders: [],
      timelineEvents: [],
      optionQuotes: [],
      createdAt: "2026-07-21T12:01:00.000Z",
      revisionId: "revision-z-1",
    });

    const second = applyAssumptionChange({
      simulation: first.simulation,
      account: null,
      revisions: first.assumptionRevisions,
      values: {
        riskFreeRate: 0.12,
        assets: first.revision.assets.map((asset) => ({ ...asset })),
      },
      marketSegments: [],
      marketCandles: [],
      pendingOrders: [],
      timelineEvents: first.timelineEvents,
      optionQuotes: [],
      createdAt: "2026-07-21T12:01:00.000Z",
      revisionId: "revision-a-2",
    });

    expect(second.revision).toMatchObject({
      id: "revision-a-2",
      effectiveFromDay: 1,
      previousRevisionId: "revision-z-1",
    });
    expect(second.timelineEvents[second.timelineEvents.length - 1]).toMatchObject({
      detail: expect.stringContaining("11.00% -> 12.00%"),
      metadata: expect.objectContaining({
        assumptionRevisionId: "revision-a-2",
        previousRevisionId: "revision-z-1",
      }),
    });
    expect(
      resolveSimulationAssumptionRevision(second.assumptionRevisions, simulation.id, 1).id,
    ).toBe("revision-a-2");
  });

  it.each(["zzzz", "2026-07-21T12:00:00Z"])(
    "rejects a noncanonical change timestamp before creating a revision: %s",
    (createdAt) => {
      const simulation = createSimulation();
      const initialRevision = createInitialRevision();

      expect(() =>
        applyAssumptionChange({
          simulation,
          account: createAccount(),
          revisions: [initialRevision],
          values: {
            riskFreeRate: 0.12,
            assets: initialRevision.assets.map((asset) => ({ ...asset })),
          },
          marketSegments: [],
          marketCandles: [],
          pendingOrders: [],
          timelineEvents: [],
          optionQuotes: [],
          createdAt,
          revisionId: "revision-invalid-time",
        }),
      ).toThrow(/createdAt.*canonical ISO UTC/i);
    },
  );

  it("marks a discarded reserved segment even without future candles or pending orders", () => {
    const simulation = createSimulation();
    const account = createAccount();
    const initialRevision = createInitialRevision();

    const result = applyAssumptionChange({
      simulation,
      account,
      revisions: [initialRevision],
      values: {
        riskFreeRate: 0.12,
        assets: initialRevision.assets.map((asset) => ({ ...asset })),
      },
      marketSegments: [
        createSegment({
          id: "reserved-after-current-day",
          startDay: 30,
          endDay: 45,
          revealedThroughDay: 30,
          status: "reserved",
        }),
      ],
      marketCandles: [],
      pendingOrders: [],
      timelineEvents: [],
      optionQuotes: [
        createQuote({ id: "quote-current", day: 30 }),
        createQuote({ id: "quote-future", day: 31 }),
      ],
      createdAt: CREATED_AT,
      revisionId: "revision-a-31-segment-only",
    });

    expect(result.marketSegments).toEqual([]);
    expect(result.discardedReservedFuture).toBe(true);
    expect(result.optionQuotes.map((quote) => quote.id)).toEqual(["quote-current"]);
    expect(result.timelineEvents.filter((event) => event.kind === "future_discarded")).toHaveLength(1);
    expect(
      result.timelineEvents.find((event) => event.kind === "assumptions_changed")?.metadata,
    ).toMatchObject({ discardedReservedFuture: true });
  });
});
