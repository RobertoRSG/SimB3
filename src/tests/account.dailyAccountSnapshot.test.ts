import { describe, expect, it } from "vitest";
import type { SimulatedAccount } from "../account/accountTypes";
import {
  createDailyAccountSnapshot,
  restoreAccountFromSnapshot,
} from "../account/dailyAccountSnapshot";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";

function createAccount(): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Carteira simulada",
    initialCapital: 50000,
    cashBalance: 46800,
    currentDay: 0,
    positions: [
      {
        id: "position-1",
        accountId: "account-1",
        ticker: "PETR4",
        name: "PETR4 sintética",
        assetClass: "stock",
        sector: "Energia",
        quantity: 100,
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
      },
    ],
    createdAt: "2026-06-15T12:00:00.000Z",
    updatedAt: "2026-06-15T12:00:00.000Z",
  };
}

describe("daily account snapshots", () => {
  it("snapshots and restores repriced option positions exactly without aliasing", () => {
    const optionPosition: SimulatedAccount["positions"][number] = {
      ...createAccount().positions[0],
      id: "position-call-1",
      ticker: "PETR4-C34-D30",
      name: "Call PETR4 K34 D30",
      assetClass: "call",
      quantity: -3,
      averagePrice: 2.75,
      lastPrice: 3.42,
      volatilityAnnual: 0.41,
      updatedAtDay: 7,
      optionContractId: "option-call-1",
      underlyingTicker: "PETR4",
      strike: 34,
      expirationDay: 30,
    };
    const account = {
      ...createAccount(),
      currentDay: 7,
      positions: [optionPosition],
    };

    const snapshot = createDailyAccountSnapshot({
      account,
      day: 7,
      segmentId: "segment-1",
      closingPrices: { PETR4: 35 },
      createdAt: "2026-06-15T12:07:00.000Z",
    });
    const restored = restoreAccountFromSnapshot(account, snapshot);

    expect(snapshot.positions[0]).toEqual(optionPosition);
    expect(restored.positions[0]).toEqual(optionPosition);
    expect(snapshot.positions[0]).not.toBe(optionPosition);
    expect(restored.positions[0]).not.toBe(snapshot.positions[0]);

    snapshot.positions[0].lastPrice = 99;
    restored.positions[0].volatilityAnnual = 0.99;
    expect(account.positions[0]).toEqual(optionPosition);
  });

  it.each(["stock", "etf"] as const)(
    "normalizes legacy %s option metadata from undefined to null",
    (assetClass) => {
      const legacyPosition = {
        ...createAccount().positions[0],
        assetClass,
        optionContractId: undefined,
        underlyingTicker: undefined,
        strike: undefined,
        expirationDay: undefined,
      } as unknown as SimulatedAccount["positions"][number];
      const account = {
        ...createAccount(),
        positions: [legacyPosition],
      };

      const snapshot = createDailyAccountSnapshot({
        account,
        day: 1,
        segmentId: "segment-1",
        closingPrices: { PETR4: 33.5 },
        createdAt: "2026-06-15T12:01:00.000Z",
      });
      const restored = restoreAccountFromSnapshot(account, snapshot);

      expect(snapshot.positions[0]).toMatchObject({
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      });
      expect(restored.positions[0]).toMatchObject({
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      });
      expect(legacyPosition.optionContractId).toBeUndefined();
    },
  );

  it("creates a daily valuation snapshot with cloned prices and positions", () => {
    const account = createAccount();
    const closingPrices = { PETR4: 33.5 };

    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "segment-1",
      closingPrices,
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    expect(snapshot).toEqual({
      id: "account-1:1",
      segmentId: "segment-1",
      simulationId: "simulation-1",
      accountId: "account-1",
      day: 1,
      cashBalance: 46800,
      positionsValue: 3350,
      equity: 50150,
      absoluteResult: 150,
      returnPercent: 0.003,
      positionCount: 1,
      closingPrices: { PETR4: 33.5 },
      positions: [
        {
          ...account.positions[0],
          lastPrice: 33.5,
          updatedAtDay: 1,
        },
      ],
      pendingOrders: [],
      createdAt: "2026-06-15T12:01:00.000Z",
    });
    expect(snapshot.closingPrices).not.toBe(closingPrices);
    expect(snapshot.positions).not.toBe(account.positions);
    expect(snapshot.positions[0]).not.toBe(account.positions[0]);
  });

  it("stores cloned pending orders for historical restoration", () => {
    const account = createAccount();
    const order = createPendingLimitOrder({
      id: "pending-1",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 100,
      limitPrice: 31,
      currentDay: account.currentDay,
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "segment-1",
      closingPrices: { PETR4: 33 },
      pendingOrders: [order],
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    expect(snapshot.pendingOrders).toEqual([order]);
    expect(snapshot.pendingOrders[0]).not.toBe(order);
  });

  it("calculates return percent from unrounded result before final ratio rounding", () => {
    const account: SimulatedAccount = {
      ...createAccount(),
      initialCapital: 300.005,
      cashBalance: 0,
      positions: [
        {
          ...createAccount().positions[0],
          quantity: 1,
          averagePrice: 300.005,
          lastPrice: 300.005,
        },
      ],
    };

    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "segment-1",
      closingPrices: { PETR4: 301.005 },
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    expect(snapshot.equity).toBe(301.01);
    expect(snapshot.absoluteResult).toBe(1);
    expect(snapshot.returnPercent).toBe(0.00335);
  });

  it.each([
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["negative", -1],
    ["zero", 0],
  ])("rejects a provided %s closing price before snapshotting", (_, price) => {
    const account = createAccount();

    expect(() =>
      createDailyAccountSnapshot({
        account,
        day: 1,
        segmentId: "segment-1",
        closingPrices: { PETR4: price },
        createdAt: "2026-06-15T12:01:00.000Z",
      }),
    ).toThrow("Closing price for PETR4 must be a finite number greater than zero.");
    expect(account.positions[0].lastPrice).toBe(32);
    expect(account.currentDay).toBe(0);
  });

  it("keeps the previous price when a position has no provided closing price", () => {
    const account = createAccount();

    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "segment-1",
      closingPrices: {},
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    expect(snapshot.positions[0].lastPrice).toBe(32);
    expect(snapshot.equity).toBe(50000);
  });

  it("restores cash, day, positions and update time from a cloned snapshot", () => {
    const account = createAccount();
    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "segment-1",
      closingPrices: { PETR4: 33.5 },
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    const restored = restoreAccountFromSnapshot(account, snapshot);

    expect(restored).toMatchObject({
      id: "account-1",
      currentDay: 1,
      cashBalance: 46800,
      positions: [{ ticker: "PETR4", lastPrice: 33.5, updatedAtDay: 1 }],
      updatedAt: "2026-06-15T12:01:00.000Z",
    });
    expect(restored).not.toBe(account);
    expect(restored.positions).not.toBe(snapshot.positions);
    expect(restored.positions[0]).not.toBe(snapshot.positions[0]);
  });

  it("does not let snapshot or restored account mutations affect the original account", () => {
    const account = createAccount();
    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "segment-1",
      closingPrices: { PETR4: 33.5 },
      createdAt: "2026-06-15T12:01:00.000Z",
    });
    const restored = restoreAccountFromSnapshot(account, snapshot);

    snapshot.positions[0].lastPrice = 99;
    restored.positions[0].lastPrice = 88;

    expect(account.currentDay).toBe(0);
    expect(account.positions[0].lastPrice).toBe(32);
  });

  it("does not let snapshot mutations after restore affect the restored account", () => {
    const account = createAccount();
    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: "segment-1",
      closingPrices: { PETR4: 33.5 },
      createdAt: "2026-06-15T12:01:00.000Z",
    });
    const restored = restoreAccountFromSnapshot(account, snapshot);

    snapshot.positions[0].lastPrice = 99;

    expect(restored.positions[0].lastPrice).toBe(33.5);
  });

  it("rejects a snapshot that belongs to another account", () => {
    const account = createAccount();
    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: null,
      closingPrices: { PETR4: 33.5 },
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    expect(() =>
      restoreAccountFromSnapshot(
        { ...account, id: "account-2" },
        snapshot,
      ),
    ).toThrow("Snapshot does not belong to the selected account.");
  });

  it("rejects a snapshot that belongs to another simulation", () => {
    const account = createAccount();
    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: null,
      closingPrices: { PETR4: 33.5 },
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    expect(() =>
      restoreAccountFromSnapshot(
        { ...account, simulationId: "simulation-2" },
        snapshot,
      ),
    ).toThrow("Snapshot does not belong to the selected simulation.");
  });

  it("rejects a snapshot position that belongs to another account", () => {
    const account = createAccount();
    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: null,
      closingPrices: { PETR4: 33.5 },
      createdAt: "2026-06-15T12:01:00.000Z",
    });

    expect(() =>
      restoreAccountFromSnapshot(account, {
        ...snapshot,
        positions: [{ ...snapshot.positions[0], accountId: "account-2" }],
      }),
    ).toThrow("Snapshot position position-1 does not belong to the selected account.");
  });

  it.each([
    ["blank contract id", { optionContractId: " " }],
    ["blank underlying", { underlyingTicker: " " }],
    ["non-finite strike", { strike: Number.NaN }],
    ["non-positive strike", { strike: 0 }],
    ["negative expiration", { expirationDay: -1 }],
    ["unsafe expiration", { expirationDay: Number.MAX_SAFE_INTEGER + 1 }],
  ])("rejects option positions with %s", (_, invalidFields) => {
    const account = createAccount();
    const snapshot = createDailyAccountSnapshot({
      account,
      day: 1,
      segmentId: null,
      closingPrices: { PETR4: 33.5 },
      createdAt: "2026-06-15T12:01:00.000Z",
    });
    const optionPosition = {
      ...snapshot.positions[0],
      assetClass: "call" as const,
      optionContractId: "option-call-1",
      underlyingTicker: "PETR4",
      strike: 34,
      expirationDay: 30,
      ...invalidFields,
    };

    expect(() =>
      restoreAccountFromSnapshot(account, {
        ...snapshot,
        positions: [optionPosition],
      }),
    ).toThrow(/option metadata/i);
  });

  it.each(["stock", "etf"] as const)(
    "rejects %s positions carrying option metadata",
    (assetClass) => {
      const account = createAccount();
      const snapshot = createDailyAccountSnapshot({
        account,
        day: 1,
        segmentId: null,
        closingPrices: { PETR4: 33.5 },
        createdAt: "2026-06-15T12:01:00.000Z",
      });

      expect(() =>
        restoreAccountFromSnapshot(account, {
          ...snapshot,
          positions: [
            {
              ...snapshot.positions[0],
              assetClass,
              optionContractId: "option-call-1",
            },
          ],
        }),
      ).toThrow(/must not carry option metadata/i);
    },
  );
});
