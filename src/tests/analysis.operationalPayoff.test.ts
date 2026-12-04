import { describe, expect, it } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import {
  buildOperationalPayoffAnalysis,
  calculateOperationalPositionPayoff,
} from "../analysis/operationalPayoff";

function account(positions: SimulatedPosition[]): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta",
    initialCapital: 100000,
    cashBalance: 90000,
    currentDay: 10,
    positions,
    createdAt: "2026-08-27T12:00:00.000Z",
    updatedAt: "2026-08-27T12:00:00.000Z",
  };
}

function spot(overrides: Partial<SimulatedPosition> = {}): SimulatedPosition {
  return {
    id: "spot-1",
    accountId: "account-1",
    ticker: "PETR4",
    name: "PETR4 sintetica",
    assetClass: "stock",
    sector: "Energia",
    quantity: 100,
    averagePrice: 42.7,
    lastPrice: 44,
    volatilityAnnual: 0.32,
    driftAnnual: 0.06,
    openedAtDay: 0,
    updatedAtDay: 10,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
    ...overrides,
  };
}

function option(overrides: Partial<SimulatedPosition> = {}): SimulatedPosition {
  return {
    id: "option-1",
    accountId: "account-1",
    ticker: "PETR4-C-30-4500",
    name: "PETR4-C-30-4500",
    assetClass: "call",
    sector: "Opções",
    quantity: -100,
    averagePrice: 2,
    lastPrice: 2.5,
    volatilityAnnual: 0.32,
    driftAnnual: 0.06,
    openedAtDay: 1,
    updatedAtDay: 10,
    optionContractId: "contract-1",
    underlyingTicker: "PETR4",
    strike: 45,
    expirationDay: 30,
    ...overrides,
  };
}

describe("operational payoff", () => {
  it("calculates signed payoff for spot, calls and puts", () => {
    expect(calculateOperationalPositionPayoff(spot(), 50)).toBe(730);
    expect(calculateOperationalPositionPayoff(option(), 50)).toBe(-300);
    expect(
      calculateOperationalPositionPayoff(
        option({ assetClass: "put", quantity: 100, averagePrice: 1.5, strike: 40 }),
        35,
      ),
    ).toBe(350);
  });

  it("builds a stock curve with exact zero-domain loss and unlimited gain", () => {
    const analysis = buildOperationalPayoffAnalysis({
      account: account([spot()]),
      selectedTicker: "PETR4",
      referencePrice: 44,
    });

    expect(analysis.positionCount).toBe(1);
    expect(analysis.payoffAtReference).toBe(130);
    expect(analysis.points[0]).toEqual({ price: 0, payoff: -4270 });
    expect(analysis.breakevens).toEqual([42.7]);
    expect(analysis.maxGain).toEqual({ kind: "unlimited", value: null });
    expect(analysis.maxLoss).toEqual({ kind: "finite", value: -4270 });
  });

  it("caps a covered call and finds the net-premium breakeven", () => {
    const analysis = buildOperationalPayoffAnalysis({
      account: account([spot(), option()]),
      selectedTicker: "PETR4",
      referencePrice: 44,
    });
    const payoffAt60 = analysis.points.find((point) => point.price === 60)?.payoff;

    expect(analysis.positionCount).toBe(2);
    expect(analysis.breakevens).toContain(40.7);
    expect(payoffAt60).toBe(430);
    expect(analysis.maxGain).toEqual({ kind: "finite", value: 430 });
    expect(analysis.maxLoss).toEqual({ kind: "finite", value: -4070 });
  });

  it("filters unrelated underlyings and reports mixed expirations", () => {
    const analysis = buildOperationalPayoffAnalysis({
      account: account([
        spot(),
        spot({ id: "vale", ticker: "VALE3", averagePrice: 79, lastPrice: 80 }),
        option(),
        option({ id: "option-2", expirationDay: 60, optionContractId: "contract-2" }),
      ]),
      selectedTicker: "PETR4",
      referencePrice: 44,
    });

    expect(analysis.positionCount).toBe(3);
    expect(analysis.expirationDays).toEqual([30, 60]);
    expect(analysis.hasMixedExpirations).toBe(true);
  });

  it("returns an explicit empty analysis for a ticker without positions", () => {
    const analysis = buildOperationalPayoffAnalysis({
      account: account([spot()]),
      selectedTicker: "VALE3",
      referencePrice: 79.11,
    });

    expect(analysis.positionCount).toBe(0);
    expect(analysis.points).toEqual([]);
    expect(analysis.breakevens).toEqual([]);
  });
});
