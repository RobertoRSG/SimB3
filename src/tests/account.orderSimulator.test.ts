import { describe, expect, it } from "vitest";
import { createSimulatedAccount } from "../account/accountFactory";
import { applySimulatedOrder } from "../account/orderSimulator";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import { findCatalogAsset } from "../catalog/assetCatalog";

const CREATED_AT = "2026-06-08T12:00:00.000Z";

function createAccount(initialCapital = 50000) {
  return createSimulatedAccount({
    simulationId: "simulation-1",
    initialCapital,
    createdAt: CREATED_AT,
  });
}

function findAsset(ticker = "PETR4") {
  const asset = findCatalogAsset(ticker);

  if (!asset) {
    throw new Error(`Missing test asset ${ticker}.`);
  }

  return asset;
}

function createPosition(
  overrides: Partial<SimulatedPosition>,
): SimulatedPosition {
  return {
    id: "position-1",
    accountId: "account-1",
    ticker: "PETR4",
    name: "PETR4 sintetica",
    assetClass: "stock",
    sector: "Energia",
    quantity: 1,
    averagePrice: 32,
    lastPrice: 32,
    volatilityAnnual: 0.32,
    driftAnnual: 0.06,
    openedAtDay: 0,
    updatedAtDay: 0,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
    ...overrides,
  };
}

function withPositions(
  account: SimulatedAccount,
  positions: SimulatedPosition[],
): SimulatedAccount {
  return {
    ...account,
    positions: positions.map((position) => ({
      ...position,
      accountId: account.id,
    })),
  };
}

describe("account order simulator", () => {
  it("buys an asset and creates a simulated position", () => {
    const account = createAccount();
    const asset = findAsset();

    const result = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 100,
      price: 32,
      createdAt: CREATED_AT,
    });

    expect(result.account.cashBalance).toBe(46800);
    expect(result.account.positions).toHaveLength(1);
    expect(result.account.positions[0]).toMatchObject({
      ticker: "PETR4",
      quantity: 100,
      averagePrice: 32,
      lastPrice: 32,
      optionContractId: null,
      underlyingTicker: null,
      strike: null,
      expirationDay: null,
    });
    expect(result.order).toMatchObject({
      side: "buy",
      ticker: "PETR4",
      quantity: 100,
      price: 32,
      grossValue: 3200,
      optionContractId: null,
    });
    expect(result.event.kind).toBe("order_executed");
  });

  it("averages price when buying an existing position", () => {
    const account = createAccount();
    const asset = findAsset();
    const firstBuy = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 100,
      price: 32,
      createdAt: CREATED_AT,
    });

    const secondBuy = applySimulatedOrder({
      account: firstBuy.account,
      asset,
      side: "buy",
      quantity: 100,
      price: 36,
      createdAt: CREATED_AT,
    });

    expect(secondBuy.account.positions[0]).toMatchObject({
      quantity: 200,
      averagePrice: 34,
      lastPrice: 36,
    });
  });

  it("sells part of a simulated position", () => {
    const account = createAccount();
    const asset = findAsset();
    const buy = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 100,
      price: 32,
      createdAt: CREATED_AT,
    });

    const sell = applySimulatedOrder({
      account: buy.account,
      asset,
      side: "sell",
      quantity: 40,
      price: 35,
      createdAt: CREATED_AT,
    });

    expect(sell.account.cashBalance).toBe(48200);
    expect(sell.account.positions[0]).toMatchObject({
      quantity: 60,
      averagePrice: 32,
      lastPrice: 35,
    });
    expect(sell.event.cashImpact).toBe(1400);
  });

  it("rejects a buy order above available cash", () => {
    const account = createAccount();
    const asset = findAsset();

    expect(() =>
      applySimulatedOrder({
        account,
        asset,
        side: "buy",
        quantity: 2000,
        price: 32,
        createdAt: CREATED_AT,
      }),
    ).toThrow("Insufficient cash for simulated buy order.");
  });

  it("rejects selling more than the current position", () => {
    const account = createAccount();
    const asset = findAsset();
    const buy = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 100,
      price: 32,
      createdAt: CREATED_AT,
    });

    expect(() =>
      applySimulatedOrder({
        account: buy.account,
        asset,
        side: "sell",
        quantity: 101,
        price: 35,
        createdAt: CREATED_AT,
      }),
    ).toThrow("Cannot sell more than the simulated position.");
  });

  it("does not mutate the original account or position", () => {
    const account = createAccount();
    const asset = findAsset();
    const buy = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 100,
      price: 32,
      createdAt: CREATED_AT,
    });
    const originalPosition = buy.account.positions[0];

    const sell = applySimulatedOrder({
      account: buy.account,
      asset,
      side: "sell",
      quantity: 40,
      price: 35,
      createdAt: CREATED_AT,
    });

    expect(account.positions).toEqual([]);
    expect(account.cashBalance).toBe(50000);
    expect(buy.account.positions[0]).toBe(originalPosition);
    expect(buy.account.positions[0]).toMatchObject({
      quantity: 100,
      lastPrice: 32,
    });
    expect(sell.account.positions[0]).not.toBe(originalPosition);
  });

  it("removes the position after a full sell", () => {
    const account = createAccount();
    const asset = findAsset();
    const buy = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 100,
      price: 32,
      createdAt: CREATED_AT,
    });

    const sell = applySimulatedOrder({
      account: buy.account,
      asset,
      side: "sell",
      quantity: 100,
      price: 35,
      createdAt: CREATED_AT,
    });

    expect(sell.account.cashBalance).toBe(50300);
    expect(sell.account.positions).toEqual([]);
  });

  it("rounds 1.005-style prices and gross values to cents", () => {
    const account = createAccount(100);
    const asset = findAsset();

    const result = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 1,
      price: 1.005,
      createdAt: CREATED_AT,
    });

    expect(result.order.price).toBe(1.01);
    expect(result.order.grossValue).toBe(1.01);
    expect(result.account.cashBalance).toBe(98.99);
    expect(Number.isFinite(result.order.grossValue)).toBe(true);
  });

  it("uses rounded execution price for gross value and cash movement", () => {
    const account = createAccount(100);
    const asset = findAsset();

    const result = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 2,
      price: 1.005,
      createdAt: CREATED_AT,
    });

    expect(result.order.price).toBe(1.01);
    expect(result.order.grossValue).toBe(2.02);
    expect(result.event.cashImpact).toBe(-2.02);
    expect(result.account.cashBalance).toBe(97.98);
    expect(result.account.positions[0]).toMatchObject({
      quantity: 2,
      averagePrice: 1.01,
      lastPrice: 1.01,
    });
  });

  it("normalizes duplicated ticker positions into one position on partial sell", () => {
    const account = withPositions(createAccount(), [
      createPosition({
        id: "position-petr4-a",
        quantity: 60,
        averagePrice: 30,
        lastPrice: 32,
      }),
      createPosition({
        id: "position-petr4-b",
        quantity: 60,
        averagePrice: 34,
        lastPrice: 33,
      }),
    ]);
    const asset = findAsset();

    const result = applySimulatedOrder({
      account,
      asset,
      side: "sell",
      quantity: 50,
      price: 35,
      createdAt: CREATED_AT,
    });

    const petr4Positions = result.account.positions.filter(
      (position) => position.ticker === "PETR4",
    );

    expect(result.account.cashBalance).toBe(51750);
    expect(result.order.grossValue).toBe(1750);
    expect(result.event.cashImpact).toBe(1750);
    expect(petr4Positions).toHaveLength(1);
    expect(petr4Positions[0]).toMatchObject({
      quantity: 70,
      averagePrice: 32,
      lastPrice: 35,
    });
  });

  it("allows selling from aggregate duplicate ticker quantity", () => {
    const account = withPositions(createAccount(), [
      createPosition({
        id: "position-petr4-a",
        quantity: 60,
        averagePrice: 30,
      }),
      createPosition({
        id: "position-petr4-b",
        quantity: 60,
        averagePrice: 34,
      }),
    ]);
    const asset = findAsset();

    const result = applySimulatedOrder({
      account,
      asset,
      side: "sell",
      quantity: 100,
      price: 35,
      createdAt: CREATED_AT,
    });

    expect(result.account.cashBalance).toBe(53500);
    expect(result.account.positions).toHaveLength(1);
    expect(result.account.positions[0]).toMatchObject({
      ticker: "PETR4",
      quantity: 20,
      averagePrice: 32,
      lastPrice: 35,
    });
  });

  it("rejects market buy when pending buy reservations consume free cash", () => {
    const asset = findAsset();
    const account = { ...createAccount(5000), cashBalance: 5000 };

    expect(() =>
      applySimulatedOrder({
        account,
        asset,
        side: "buy",
        quantity: 100,
        price: 25,
        pendingOrders: [
          createPendingLimitOrder({
            id: "pending-buy",
            simulationId: account.simulationId,
            accountId: account.id,
            side: "buy",
            ticker: asset.ticker,
            assetClass: asset.class,
            quantity: 100,
            limitPrice: 30,
            currentDay: account.currentDay,
            createdAt: CREATED_AT,
          }),
        ],
        createdAt: CREATED_AT,
      }),
    ).toThrow("Saldo livre insuficiente.");
  });

  it("rejects market sell when pending sell orders block the quantity", () => {
    const asset = findAsset();
    const account = withPositions(createAccount(), [
      createPosition({
        ticker: asset.ticker,
        name: asset.name,
        assetClass: asset.class,
        sector: asset.sector,
        quantity: 100,
      }),
    ]);

    expect(() =>
      applySimulatedOrder({
        account,
        asset,
        side: "sell",
        quantity: 60,
        price: 33,
        pendingOrders: [
          createPendingLimitOrder({
            id: "pending-sell",
            simulationId: account.simulationId,
            accountId: account.id,
            side: "sell",
            ticker: asset.ticker,
            assetClass: asset.class,
            quantity: 50,
            limitPrice: 36,
            currentDay: account.currentDay,
            createdAt: CREATED_AT,
          }),
        ],
        createdAt: CREATED_AT,
      }),
    ).toThrow("Quantidade disponivel insuficiente.");
  });
});
