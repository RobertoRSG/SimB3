import { describe, expect, it } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import { createSimulatedAccount } from "../account/accountFactory";
import { executePendingLimitOrdersForDay } from "../account/limitOrderExecution";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import type { MarketCandle } from "../simulation/marketSegmentTypes";

const createdAt = "2026-06-23T12:00:00.000Z";
const asset = ASSET_CATALOG[0];

function candle(overrides: Partial<MarketCandle> = {}): MarketCandle {
  return {
    id: "segment-1:PETR4:1",
    segmentId: "segment-1",
    simulationId: "sim-1",
    accountId: "account-1",
    ticker: asset.ticker,
    day: 1,
    open: 30,
    high: 34,
    low: 29,
    close: 33,
    effectiveVolatilityAnnual: 0.28,
    ...overrides,
  };
}

function position(
  account: SimulatedAccount,
  overrides: Partial<SimulatedPosition> = {},
): SimulatedPosition {
  return {
    id: "position-1",
    accountId: account.id,
    ticker: asset.ticker,
    name: asset.name,
    assetClass: asset.class,
    sector: asset.sector,
    quantity: 100,
    averagePrice: 32,
    lastPrice: 32,
    volatilityAnnual: asset.volatilityAnnual,
    driftAnnual: asset.driftAnnual,
    openedAtDay: 0,
    updatedAtDay: 0,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
    ...overrides,
  };
}

describe("limit order execution", () => {
  it("executes a buy limit at open on a favorable gap", () => {
    const account = createSimulatedAccount({
      simulationId: "sim-1",
      initialCapital: 10000,
      createdAt,
    });
    const pendingOrder = createPendingLimitOrder({
      id: "pending-buy",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: asset.ticker,
      assetClass: asset.class,
      quantity: 100,
      limitPrice: 31,
      currentDay: 0,
      createdAt,
    });

    const result = executePendingLimitOrdersForDay({
      account,
      pendingOrders: [pendingOrder],
      candles: [candle({ accountId: account.id, open: 30, low: 29, high: 34 })],
      assets: ASSET_CATALOG,
      createdAt,
    });

    expect(result.filledOrders).toHaveLength(1);
    expect(result.filledOrders[0]).toMatchObject({
      id: "pending-buy",
      status: "filled",
      filledDay: 1,
      filledPrice: 30,
      filledSegmentId: "segment-1",
      filledCandleId: "segment-1:PETR4:1",
    });
    expect(result.simulatedOrders[0]).toMatchObject({
      side: "buy",
      price: 30,
      quantity: 100,
    });
    expect(result.pendingOrders[0]).toEqual(result.filledOrders[0]);
    expect(result.timelineEvents[0]).toMatchObject({
      kind: "limit_order_filled",
      metadata: {
        pendingOrderId: "pending-buy",
        limitPrice: 31,
        candleId: "segment-1:PETR4:1",
        segmentId: "segment-1",
      },
    });
    expect(result.account.cashBalance).toBe(7000);
    expect(result.shouldPausePlayback).toBe(true);
  });

  it("executes buy and sell touch rules at the limit price", () => {
    const account = createSimulatedAccount({
      simulationId: "sim-1",
      initialCapital: 10000,
      createdAt,
    });
    const owned = {
      ...account,
      cashBalance: 5000,
      positions: [position(account)],
    };
    const buy = createPendingLimitOrder({
      id: "pending-buy",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: asset.ticker,
      assetClass: asset.class,
      quantity: 10,
      limitPrice: 31,
      currentDay: 0,
      createdAt,
    });
    const sell = createPendingLimitOrder({
      id: "pending-sell",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "sell",
      ticker: asset.ticker,
      assetClass: asset.class,
      quantity: 20,
      limitPrice: 35,
      currentDay: 0,
      createdAt,
    });

    const result = executePendingLimitOrdersForDay({
      account: owned,
      pendingOrders: [buy, sell],
      candles: [candle({ accountId: account.id, open: 33, low: 30.5, high: 35.5 })],
      assets: ASSET_CATALOG,
      createdAt,
    });

    expect(result.filledOrders.map((order) => [order.id, order.filledPrice])).toEqual([
      ["pending-buy", 31],
      ["pending-sell", 35],
    ]);
    expect(result.simulatedOrders.map((order) => [order.id, order.price])).toEqual([
      [result.filledOrders[0].filledOrderId, 31],
      [result.filledOrders[1].filledOrderId, 35],
    ]);
    expect(result.shouldPausePlayback).toBe(true);
  });

  it("keeps untouched orders pending and is idempotent for filled orders", () => {
    const account = createSimulatedAccount({
      simulationId: "sim-1",
      initialCapital: 10000,
      createdAt,
    });
    const untouched = createPendingLimitOrder({
      id: "untouched",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: asset.ticker,
      assetClass: asset.class,
      quantity: 100,
      limitPrice: 20,
      currentDay: 0,
      createdAt,
    });
    const alreadyFilled = {
      ...untouched,
      id: "filled",
      status: "filled" as const,
      filledDay: 1,
      filledPrice: 20,
    };

    const result = executePendingLimitOrdersForDay({
      account,
      pendingOrders: [untouched, alreadyFilled],
      candles: [candle({ accountId: account.id, open: 33, low: 30, high: 34 })],
      assets: ASSET_CATALOG,
      createdAt,
    });

    expect(result.pendingOrders).toEqual([untouched, alreadyFilled]);
    expect(result.filledOrders).toEqual([]);
    expect(result.simulatedOrders).toEqual([]);
    expect(result.timelineEvents).toEqual([]);
    expect(result.shouldPausePlayback).toBe(false);
  });

  it("ignores candles from another account or simulation before matching by ticker", () => {
    const account = createSimulatedAccount({
      simulationId: "sim-1",
      initialCapital: 10000,
      createdAt,
    });
    const pendingOrder = createPendingLimitOrder({
      id: "pending-buy",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: asset.ticker,
      assetClass: asset.class,
      quantity: 100,
      limitPrice: 31,
      currentDay: 0,
      createdAt,
    });

    const isolatedResult = executePendingLimitOrdersForDay({
      account,
      pendingOrders: [pendingOrder],
      candles: [
        candle({
          id: "other-account-candle",
          accountId: "other-account",
          open: 30,
          low: 29,
        }),
        candle({
          id: "other-simulation-candle",
          simulationId: "other-simulation",
          accountId: account.id,
          open: 30,
          low: 29,
        }),
      ],
      assets: ASSET_CATALOG,
      createdAt,
    });

    expect(isolatedResult.pendingOrders).toEqual([pendingOrder]);
    expect(isolatedResult.filledOrders).toEqual([]);
    expect(isolatedResult.simulatedOrders).toEqual([]);

    const scopedResult = executePendingLimitOrdersForDay({
      account,
      pendingOrders: [pendingOrder],
      candles: [
        candle({
          id: "other-account-candle",
          accountId: "other-account",
          open: 30,
          low: 29,
        }),
        candle({
          id: "matching-candle",
          accountId: account.id,
          simulationId: account.simulationId,
          open: 30,
          low: 29,
        }),
      ],
      assets: ASSET_CATALOG,
      createdAt,
    });

    expect(scopedResult.filledOrders).toHaveLength(1);
    expect(scopedResult.filledOrders[0]).toMatchObject({
      id: "pending-buy",
      filledCandleId: "matching-candle",
      filledPrice: 30,
    });
  });
});
