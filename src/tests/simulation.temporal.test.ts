import { describe, expect, it } from "vitest";
import type { Portfolio } from "../domain/types";
import { simulatePortfolioOverPath } from "../simulation/temporalSimulation";
import { summarizeTemporalRun } from "../simulation/runSummary";
import type { PricePoint } from "../simulation/scenarioTypes";

const stockOnlyPortfolio: Portfolio = {
  id: "portfolio-stock",
  simulationId: "simulation-1",
  name: "Stock only",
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
  ],
  createdAt: "2026-05-08T00:00:00.000Z",
  updatedAt: "2026-05-08T00:00:00.000Z",
};

const stockPath: PricePoint[] = [
  { day: 0, underlyingPrice: 32, volatilityAnnual: 0.25 },
  { day: 1, underlyingPrice: 35, volatilityAnnual: 0.25 },
  { day: 2, underlyingPrice: 30, volatilityAnnual: 0.25 },
];

describe("simulatePortfolioOverPath", () => {
  it("values a stock-only portfolio over a temporal path", () => {
    expect(simulatePortfolioOverPath(stockOnlyPortfolio, stockPath, 0.105)).toEqual([
      { portfolioId: "portfolio-stock", day: 0, value: 3200, pnl: 0 },
      { portfolioId: "portfolio-stock", day: 1, value: 3500, pnl: 300 },
      { portfolioId: "portfolio-stock", day: 2, value: 3000, pnl: -200 },
    ]);
  });

  it("marks an option portfolio over time and preserves portfolio id and day", () => {
    const optionPortfolio: Portfolio = {
      ...stockOnlyPortfolio,
      id: "portfolio-option",
      name: "Option only",
      legs: [
        {
          id: "call-1",
          assetClass: "call",
          side: "buy",
          quantity: 100,
          entryPrice: 1.5,
          theoreticalPrice: null,
          manualPriceOverride: null,
          strike: 34,
          expirationDays: 30,
          volatility: 0.28,
        },
      ],
    };

    const points = simulatePortfolioOverPath(
      optionPortfolio,
      [
        { day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 },
        { day: 10, underlyingPrice: 36, volatilityAnnual: 0.32 },
        { day: 30, underlyingPrice: 40, volatilityAnnual: 0.22 },
      ],
      0.105,
    );

    expect(points.map(({ portfolioId, day }) => ({ portfolioId, day }))).toEqual([
      { portfolioId: "portfolio-option", day: 0 },
      { portfolioId: "portfolio-option", day: 10 },
      { portfolioId: "portfolio-option", day: 30 },
    ]);
    expect(points[0].value).toBeGreaterThan(0);
    expect(points[1].value).not.toBe(points[0].value);
    expect(points[2]).toMatchObject({ value: 600, pnl: expect.any(Number) });
    expect(points[2].pnl).not.toBe(0);
  });

  it("uses day-0 mark-to-market value as pnl baseline instead of entry cost", () => {
    const optionPortfolio: Portfolio = {
      ...stockOnlyPortfolio,
      id: "portfolio-option-baseline",
      name: "Option baseline",
      legs: [
        {
          id: "call-baseline",
          assetClass: "call",
          side: "buy",
          quantity: 100,
          entryPrice: 9.99,
          theoreticalPrice: null,
          manualPriceOverride: null,
          strike: 34,
          expirationDays: 30,
          volatility: 0.28,
        },
      ],
    };

    const points = simulatePortfolioOverPath(
      optionPortfolio,
      [
        { day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 },
        { day: 10, underlyingPrice: 36, volatilityAnnual: 0.32 },
      ],
      0.105,
    );
    const entryCost = optionPortfolio.legs[0].entryPrice * optionPortfolio.legs[0].quantity;
    const day0Value = points[0].value;
    const laterValue = points[1].value;

    expect(day0Value).not.toBe(entryCost);
    expect(points[0].pnl).toBe(0);
    expect(points[1].pnl).toBe(roundCurrency(laterValue - day0Value));
    expect(points[1].pnl).not.toBe(roundCurrency(laterValue - entryCost));
  });

  it("returns an empty array for an empty path", () => {
    expect(simulatePortfolioOverPath(stockOnlyPortfolio, [], 0.105)).toEqual([]);
  });

  it("returns zero value and pnl for an empty portfolio", () => {
    expect(
      simulatePortfolioOverPath({ ...stockOnlyPortfolio, id: "empty", legs: [] }, stockPath, 0.105),
    ).toEqual([
      { portfolioId: "empty", day: 0, value: 0, pnl: 0 },
      { portfolioId: "empty", day: 1, value: 0, pnl: 0 },
      { portfolioId: "empty", day: 2, value: 0, pnl: 0 },
    ]);
  });

  it("propagates errors from invalid legs and points", () => {
    const invalidPortfolio: Portfolio = {
      ...stockOnlyPortfolio,
      legs: [{ ...stockOnlyPortfolio.legs[0], quantity: 0 }],
    };

    expect(() => simulatePortfolioOverPath(invalidPortfolio, stockPath, 0.105)).toThrow(
      "Leg quantity must be greater than zero.",
    );
    expect(() =>
      simulatePortfolioOverPath(
        stockOnlyPortfolio,
        [{ day: -1, underlyingPrice: 32, volatilityAnnual: 0.25 }],
        0.105,
      ),
    ).toThrow("Price point day must be greater than or equal to zero.");
  });
});

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

describe("summarizeTemporalRun", () => {
  it("returns final, min, and max pnl values", () => {
    expect(
      summarizeTemporalRun([
        { portfolioId: "portfolio-stock", day: 0, value: 3200, pnl: 0 },
        { portfolioId: "portfolio-stock", day: 1, value: 3500, pnl: 300.123 },
        { portfolioId: "portfolio-stock", day: 2, value: 3000, pnl: -200.126 },
      ]),
    ).toEqual({ finalPnl: -200.13, minPnl: -200.13, maxPnl: 300.12 });
  });

  it("returns zeros for an empty run", () => {
    expect(summarizeTemporalRun([])).toEqual({ finalPnl: 0, minPnl: 0, maxPnl: 0 });
  });
});
