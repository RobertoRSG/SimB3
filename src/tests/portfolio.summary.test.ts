import { describe, expect, it } from "vitest";
import {
  buildPayoffPriceRange,
  calculateInitialCost,
  calculatePortfolioPayoff,
  calculatePortfolioPayoffSeries,
} from "../pricing/portfolio";
import type { Portfolio } from "../domain/types";

const portfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: "sim-1",
  name: "Venda coberta",
  createdAt: "2026-05-06T12:00:00.000Z",
  updatedAt: "2026-05-06T12:00:00.000Z",
  legs: [
    {
      id: "stock-1",
      assetClass: "stock",
      side: "buy",
      quantity: 100,
      entryPrice: 32,
      theoreticalPrice: null,
      manualPriceOverride: null,
      strike: null,
      expirationDays: null,
      volatility: null,
    },
    {
      id: "call-1",
      assetClass: "call",
      side: "sell",
      quantity: 100,
      entryPrice: 1.2,
      theoreticalPrice: 1.2,
      manualPriceOverride: null,
      strike: 34,
      expirationDays: 30,
      volatility: 0.28,
    },
  ],
};

describe("portfolio calculations", () => {
  it("calculates initial cash cost", () => {
    expect(calculateInitialCost(portfolio)).toBe(3080);
  });

  it("uses manual overrides when calculating initial cash cost", () => {
    expect(
      calculateInitialCost({
        ...portfolio,
        legs: [{ ...portfolio.legs[1], side: "buy", manualPriceOverride: 2 }],
      }),
    ).toBe(200);
  });

  it("uses theoretical option price when manual override is absent", () => {
    expect(
      calculateInitialCost({
        ...portfolio,
        legs: [
          {
            ...portfolio.legs[1],
            side: "buy",
            entryPrice: 0,
            theoreticalPrice: 2,
            manualPriceOverride: null,
          },
        ],
      }),
    ).toBe(200);
  });

  it("uses entry price for stock and ETF initial cost even when price overrides exist", () => {
    expect(
      calculateInitialCost({
        ...portfolio,
        legs: [
          {
            ...portfolio.legs[0],
            assetClass: "stock",
            entryPrice: 32,
            theoreticalPrice: 40,
            manualPriceOverride: 50,
          },
          {
            ...portfolio.legs[0],
            id: "etf-1",
            assetClass: "etf",
            side: "sell",
            entryPrice: 20,
            theoreticalPrice: 25,
            manualPriceOverride: 30,
          },
        ],
      }),
    ).toBe(1200);
  });

  it("calculates portfolio payoff at a single final price", () => {
    expect(calculatePortfolioPayoff(portfolio, 40)).toBe(320);
  });

  it("calculates payoff series across prices", () => {
    expect(calculatePortfolioPayoffSeries(portfolio, [30, 34, 40])).toEqual([
      { price: 30, payoff: -80 },
      { price: 34, payoff: 320 },
      { price: 40, payoff: 320 },
    ]);
  });

  it("builds a 50% to 150% payoff price range with 41 points", () => {
    const prices = buildPayoffPriceRange(32);

    expect(prices).toHaveLength(41);
    expect(prices[0]).toBe(16);
    expect(prices[20]).toBe(32);
    expect(prices[40]).toBe(48);
  });

  it("rounds payoff price range values to two decimals", () => {
    const prices = buildPayoffPriceRange(31);

    expect(prices).toHaveLength(41);
    expect(prices.slice(0, 4)).toEqual([15.5, 16.27, 17.05, 17.82]);
    expect(prices[40]).toBe(46.5);
    expect(prices.every((price) => Number(price.toFixed(2)) === price)).toBe(true);
  });

  it("keeps the payoff price range above zero", () => {
    const prices = buildPayoffPriceRange(0);

    expect(prices).toHaveLength(41);
    expect(prices[0]).toBe(0.01);
    expect(prices.every((price) => price >= 0.01)).toBe(true);
  });
});
