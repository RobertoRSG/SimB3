import { describe, expect, it } from "vitest";
import type { SimulatedAccount } from "../account/accountTypes";
import { updateAccountPricesForDay } from "../account/accountSimulation";

const account: SimulatedAccount = {
  id: "account-1",
  simulationId: "sim-1",
  name: "Carteira simulada",
  initialCapital: 50000,
  cashBalance: 10000,
  currentDay: 0,
  createdAt: "2026-06-08T12:00:00.000Z",
  updatedAt: "2026-06-08T12:00:00.000Z",
  positions: [
    {
      id: "pos-1",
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
};

describe("updateAccountPricesForDay", () => {
  it("updates account position prices from a synthetic price map", () => {
    const next = updateAccountPricesForDay({
      account,
      day: 30,
      pricesByTicker: { PETR4: 35.125 },
      updatedAt: "2026-06-08T12:01:00.000Z",
    });

    expect(next.currentDay).toBe(30);
    expect(next.positions[0].lastPrice).toBe(35.13);
    expect(next.positions[0].updatedAtDay).toBe(30);
    expect(next.updatedAt).toBe("2026-06-08T12:01:00.000Z");
  });

  it("keeps the previous price when ticker is not present", () => {
    const next = updateAccountPricesForDay({
      account,
      day: 30,
      pricesByTicker: {},
      updatedAt: "2026-06-08T12:01:00.000Z",
    });

    expect(next.positions[0].lastPrice).toBe(32);
  });

  it("does not mutate the input account", () => {
    const next = updateAccountPricesForDay({
      account,
      day: 30,
      pricesByTicker: { PETR4: 35.125 },
      updatedAt: "2026-06-08T12:01:00.000Z",
    });

    expect(next).not.toBe(account);
    expect(next.positions[0]).not.toBe(account.positions[0]);
    expect(account.currentDay).toBe(0);
    expect(account.positions[0].lastPrice).toBe(32);
  });

  it("rejects negative or fractional days", () => {
    expect(() =>
      updateAccountPricesForDay({ account, day: -1, pricesByTicker: {} }),
    ).toThrow("Simulation day must be zero or greater.");
    expect(() =>
      updateAccountPricesForDay({ account, day: 1.5, pricesByTicker: {} }),
    ).toThrow("Simulation day must be zero or greater.");
  });
});
