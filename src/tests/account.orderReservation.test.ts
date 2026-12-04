import { describe, expect, it } from "vitest";
import type { SimulatedAccount } from "../account/accountTypes";
import {
  calculateOrderReservations,
  requireAvailableCashForOrder,
  requireAvailableQuantityForOrder,
} from "../account/orderReservation";
import {
  createPendingLimitOrder,
  type SimulatedPendingOrder,
  pendingOrderId,
} from "../account/pendingOrderTypes";

describe("pending order contracts", () => {
  const baseInput = {
    id: "pending-test",
    simulationId: "simulation-1",
    accountId: "account-1",
    side: "buy" as const,
    ticker: "PETR4",
    assetClass: "stock" as const,
    quantity: 100,
    limitPrice: 31.25,
    currentDay: 0,
    createdAt: "2026-06-23T12:00:00.000Z",
  };

  it("creates a stable pending buy limit order with reserved cash", () => {
    const order = createPendingLimitOrder({
      id: pendingOrderId("account-1", 0, "PETR4", "buy"),
      simulationId: "simulation-1",
      accountId: "account-1",
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 100,
      limitPrice: 31.25,
      currentDay: 0,
      createdAt: "2026-06-23T12:00:00.000Z",
    });

    expect(order).toMatchObject({
      id: "pending:account-1:0:PETR4:buy",
      kind: "limit",
      status: "pending",
      reservedCash: 3125,
      blockedQuantity: 0,
      filledDay: null,
      filledPrice: null,
      filledOrderId: null,
      filledSegmentId: null,
      filledCandleId: null,
      cancelledAt: null,
      discardedAt: null,
    });
  });

  it("creates a pending sell limit order with blocked quantity", () => {
    const order = createPendingLimitOrder({
      id: "pending-sell-1",
      simulationId: "simulation-1",
      accountId: "account-1",
      side: "sell",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 40,
      limitPrice: 35,
      currentDay: 3,
      createdAt: "2026-06-23T12:01:00.000Z",
    });

    expect(order.reservedCash).toBe(0);
    expect(order.blockedQuantity).toBe(40);
    expect(order.createdDay).toBe(3);
  });

  it.each([0, -1, Infinity, NaN])(
    "rejects invalid pending order quantity %s",
    (quantity) => {
      expect(() =>
        createPendingLimitOrder({
          ...baseInput,
          quantity,
        }),
      ).toThrow("Pending order quantity must be greater than zero.");
    },
  );

  it.each([0, -1, Infinity, NaN])(
    "rejects invalid pending order limit price %s",
    (limitPrice) => {
      expect(() =>
        createPendingLimitOrder({
          ...baseInput,
          limitPrice,
        }),
      ).toThrow("Pending order limit price must be greater than zero.");
    },
  );

  it("rounds fractional-cent limit prices before calculating reserved cash", () => {
    const order = createPendingLimitOrder({
      ...baseInput,
      quantity: 3,
      limitPrice: 31.255,
    });

    expect(order.limitPrice).toBe(31.26);
    expect(order.reservedCash).toBe(93.78);
  });
});

function account(overrides: Partial<SimulatedAccount> = {}): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Carteira",
    initialCapital: 10000,
    cashBalance: 5000,
    currentDay: 2,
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
        lastPrice: 33,
        volatilityAnnual: 0.28,
        driftAnnual: 0.06,
        openedAtDay: 0,
        updatedAtDay: 2,
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      },
    ],
    createdAt: "2026-06-23T12:00:00.000Z",
    updatedAt: "2026-06-23T12:00:00.000Z",
    ...overrides,
  };
}

function pending(overrides: Partial<SimulatedPendingOrder>): SimulatedPendingOrder {
  return {
    id: "pending-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    kind: "limit",
    side: "buy",
    ticker: "PETR4",
    assetClass: "stock",
    quantity: 100,
    limitPrice: 31,
    reservedCash: 3100,
    blockedQuantity: 0,
    status: "pending",
    createdDay: 2,
    createdAt: "2026-06-23T12:00:00.000Z",
    updatedAt: "2026-06-23T12:00:00.000Z",
    filledDay: null,
    filledPrice: null,
    filledOrderId: null,
    filledSegmentId: null,
    filledCandleId: null,
    cancelledAt: null,
    discardedAt: null,
    ...overrides,
  };
}

describe("order reservations", () => {
  it("derives reserved cash, free cash, blocked quantity and available quantity", () => {
    const result = calculateOrderReservations({
      account: account(),
      pendingOrders: [
        pending({ id: "buy-1", side: "buy", reservedCash: 3100, blockedQuantity: 0 }),
        pending({ id: "sell-1", side: "sell", reservedCash: 0, blockedQuantity: 30 }),
        pending({ id: "filled", status: "filled", reservedCash: 1000, blockedQuantity: 10 }),
      ],
    });

    expect(result.reservedCash).toBe(3100);
    expect(result.freeCash).toBe(1900);
    expect(result.blockedQuantityByTicker).toEqual({ PETR4: 30 });
    expect(result.availableQuantityByTicker).toEqual({ PETR4: 70 });
  });

  it("rejects buy orders above free cash and sell orders above available quantity", () => {
    const openOrders = [
      pending({ id: "buy-1", side: "buy", reservedCash: 3100, blockedQuantity: 0 }),
      pending({ id: "sell-1", side: "sell", reservedCash: 0, blockedQuantity: 80 }),
    ];

    expect(() =>
      requireAvailableCashForOrder({
        account: account(),
        pendingOrders: openOrders,
        grossValue: 2000,
      }),
    ).toThrow("Saldo livre insuficiente.");

    expect(() =>
      requireAvailableQuantityForOrder({
        account: account(),
        pendingOrders: openOrders,
        ticker: "PETR4",
        quantity: 30,
      }),
    ).toThrow("Quantidade disponivel insuficiente.");
  });
});
