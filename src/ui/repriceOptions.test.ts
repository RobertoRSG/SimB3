import { describe, expect, it } from "vitest";
import type { Leg, Simulation } from "../domain/types";
import { calculatePortfolioPayoffSeries } from "../pricing/portfolio";
import {
  buildPayoffPortfolio,
  countInvalidOptionLegs,
  repriceOptionLeg,
  repriceOptionLegs,
} from "./repriceOptions";

const simulation: Simulation = {
  id: "sim-1",
  name: "Zero input study",
  createdAt: "2026-05-07T12:00:00.000Z",
  updatedAt: "2026-05-07T12:00:00.000Z",
  baseAsset: {
    ticker: "PETR4",
    name: "PETR4",
    initialPrice: 40,
  },
  durationDays: 30,
  riskFreeRate: 0,
  defaultVolatility: 0,
  scenarioId: null,
  portfolioIds: ["portfolio-1"],
  runIds: [],
  journalEntryIds: [],
};

const call: Leg = {
  id: "call-1",
  assetClass: "call",
  side: "buy",
  quantity: 100,
  entryPrice: 0,
  theoreticalPrice: null,
  manualPriceOverride: null,
  strike: 34,
  expirationDays: 0,
  volatility: 0,
};

describe("repriceOptionLeg", () => {
  it("reprices option legs when expiration, volatility, and risk-free rate are zero", () => {
    const repriced = repriceOptionLeg(call, simulation);

    expect(repriced.theoreticalPrice).toBe(6);
    expect(repriced.entryPrice).toBe(6);
  });

  it("preserves manual option price override while refreshing theoretical price", () => {
    const repriced = repriceOptionLeg({ ...call, manualPriceOverride: 2 }, simulation);

    expect(repriced.theoreticalPrice).toBe(6);
    expect(repriced.entryPrice).toBe(2);
  });

  it("clears theoretical price and stale premium for invalid option inputs without overrides", () => {
    const repriced = repriceOptionLeg({ ...call, strike: 0, entryPrice: 1 }, simulation);

    expect(repriced.theoreticalPrice).toBeNull();
    expect(repriced.entryPrice).toBe(0);
  });

  it("keeps manual option price override for invalid option inputs", () => {
    const repriced = repriceOptionLeg(
      { ...call, strike: null, entryPrice: 1, manualPriceOverride: 2 },
      simulation,
    );

    expect(repriced.theoreticalPrice).toBeNull();
    expect(repriced.entryPrice).toBe(2);
  });
});

describe("repriceOptionLegs", () => {
  it("preserves stock and ETF entry prices", () => {
    const stock: Leg = {
      ...call,
      id: "stock-1",
      assetClass: "stock",
      entryPrice: 40,
      theoreticalPrice: 50,
      manualPriceOverride: 60,
      strike: null,
      expirationDays: null,
      volatility: null,
    };

    const portfolio = repriceOptionLegs(
      {
        id: "portfolio-1",
        simulationId: "sim-1",
        name: "Portfolio",
        createdAt: "2026-05-07T12:00:00.000Z",
        updatedAt: "2026-05-07T12:00:00.000Z",
        legs: [stock],
      },
      simulation,
    );

    expect(portfolio.legs[0].entryPrice).toBe(40);
  });
});

describe("buildPayoffPortfolio", () => {
  it("filters invalid option legs out of payoff calculations", () => {
    const portfolio = buildPayoffPortfolio({
      id: "portfolio-1",
      simulationId: "sim-1",
      name: "Portfolio",
      createdAt: "2026-05-07T12:00:00.000Z",
      updatedAt: "2026-05-07T12:00:00.000Z",
      legs: [
        {
          ...call,
          id: "invalid-call-1",
          entryPrice: 3,
          theoreticalPrice: null,
          strike: null,
        },
        {
          ...call,
          id: "valid-call-1",
          strike: 34,
          entryPrice: 6,
          theoreticalPrice: 6,
        },
      ],
    });

    expect(portfolio.legs).toHaveLength(1);
    expect(portfolio.legs[0].id).toBe("valid-call-1");
    expect(() => calculatePortfolioPayoffSeries(portfolio, [40])).not.toThrow();
  });

  it("counts invalid option legs for visible editing status", () => {
    const portfolio = {
      id: "portfolio-1",
      simulationId: "sim-1",
      name: "Portfolio",
      createdAt: "2026-05-07T12:00:00.000Z",
      updatedAt: "2026-05-07T12:00:00.000Z",
      legs: [{ ...call, strike: null }],
    };

    expect(countInvalidOptionLegs(portfolio)).toBe(1);
  });
});
