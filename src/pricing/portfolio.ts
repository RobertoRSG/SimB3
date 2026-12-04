import type { Portfolio } from "../domain/types";
import { calculateLegPayoff, getLegPremium } from "./payoff";

export interface PayoffPoint {
  price: number;
  payoff: number;
}

export function calculateInitialCost(portfolio: Portfolio): number {
  return portfolio.legs.reduce((total, leg) => {
    const direction = leg.side === "buy" ? 1 : -1;
    const price =
      leg.assetClass === "stock" || leg.assetClass === "etf" ? leg.entryPrice : getLegPremium(leg);

    return total + price * leg.quantity * direction;
  }, 0);
}

export function calculatePortfolioPayoff(
  portfolio: Portfolio,
  finalUnderlyingPrice: number,
): number {
  return portfolio.legs.reduce(
    (total, leg) => total + calculateLegPayoff(leg, finalUnderlyingPrice),
    0,
  );
}

export function calculatePortfolioPayoffSeries(
  portfolio: Portfolio,
  prices: number[],
): PayoffPoint[] {
  return prices.map((price) => ({
    price,
    payoff: calculatePortfolioPayoff(portfolio, price),
  }));
}

export function buildPayoffPriceRange(initialPrice: number): number[] {
  const lowerBound = Math.max(initialPrice * 0.5, 0.01);
  const upperBound = Math.max(initialPrice * 1.5, 0.01);
  const steps = 40;
  const increment = (upperBound - lowerBound) / steps;

  return Array.from({ length: steps + 1 }, (_, index) =>
    Number(Math.max(lowerBound + increment * index, 0.01).toFixed(2)),
  );
}
