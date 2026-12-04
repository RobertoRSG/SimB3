import { describe, expect, it } from "vitest";
import type { Leg, Portfolio } from "../domain/types";
import { comparePortfolios } from "../pricing/comparison";

const stockLeg: Leg = {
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
};

const shortCallLeg: Leg = {
  id: "call-1",
  assetClass: "call",
  side: "sell",
  quantity: 100,
  entryPrice: 1.2,
  theoreticalPrice: null,
  manualPriceOverride: null,
  strike: 34,
  expirationDays: 30,
  volatility: 0.28,
};

function portfolio(overrides: Partial<Portfolio> = {}): Portfolio {
  return {
    id: "portfolio-1",
    simulationId: "sim-1",
    name: "Stock only",
    legs: [stockLeg],
    createdAt: "2026-05-07T00:00:00.000Z",
    updatedAt: "2026-05-07T00:00:00.000Z",
    ...overrides,
  };
}

describe("comparePortfolios", () => {
  it("compares stock-only and covered-call portfolios", () => {
    const stockOnly = portfolio();
    const coveredCall = portfolio({
      id: "portfolio-2",
      name: "Covered call",
      legs: [stockLeg, shortCallLeg],
    });

    expect(comparePortfolios([stockOnly, coveredCall], 32, [30, 32, 34, 40])).toEqual([
      {
        portfolioId: "portfolio-1",
        portfolioName: "Stock only",
        initialCost: 3200,
        payoffAtCurrentPrice: 0,
        minPayoffInRange: -200,
        maxPayoffInRange: 800,
      },
      {
        portfolioId: "portfolio-2",
        portfolioName: "Covered call",
        initialCost: 3080,
        payoffAtCurrentPrice: 120,
        minPayoffInRange: -80,
        maxPayoffInRange: 320,
      },
    ]);
  });

  it("preserves input order and names", () => {
    const first = portfolio({ id: "portfolio-b", name: "Second screen" });
    const second = portfolio({ id: "portfolio-a", name: "First screen" });

    const rows = comparePortfolios([first, second], 32, [32]);

    expect(rows.map((row) => row.portfolioId)).toEqual(["portfolio-b", "portfolio-a"]);
    expect(rows.map((row) => row.portfolioName)).toEqual(["Second screen", "First screen"]);
  });

  it("uses current-price payoff for min and max when price range is empty", () => {
    const rows = comparePortfolios([portfolio()], 35, []);

    expect(rows[0]).toMatchObject({
      payoffAtCurrentPrice: 300,
      minPayoffInRange: 300,
      maxPayoffInRange: 300,
    });
  });

  it("propagates invalid option errors from payoff calculation", () => {
    const invalidOption = portfolio({
      legs: [{ ...shortCallLeg, strike: null }],
    });

    expect(() => comparePortfolios([invalidOption], 32, [30, 32])).toThrow(
      "Option legs require strike to calculate payoff.",
    );
  });
});
