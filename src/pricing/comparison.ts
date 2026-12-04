import type { Portfolio } from "../domain/types";
import { calculateInitialCost, calculatePortfolioPayoff } from "./portfolio";

export interface PortfolioComparisonRow {
  portfolioId: string;
  portfolioName: string;
  initialCost: number;
  payoffAtCurrentPrice: number;
  maxPayoffInRange: number;
  minPayoffInRange: number;
}

export function comparePortfolios(
  portfolios: Portfolio[],
  currentUnderlyingPrice: number,
  priceRange: number[],
): PortfolioComparisonRow[] {
  return portfolios.map((portfolio) => {
    const payoffAtCurrentPrice = calculatePortfolioPayoff(portfolio, currentUnderlyingPrice);
    const rangePayoffs = priceRange.map((price) => calculatePortfolioPayoff(portfolio, price));

    return {
      portfolioId: portfolio.id,
      portfolioName: portfolio.name,
      initialCost: calculateInitialCost(portfolio),
      payoffAtCurrentPrice,
      maxPayoffInRange:
        rangePayoffs.length > 0 ? Math.max(...rangePayoffs) : payoffAtCurrentPrice,
      minPayoffInRange:
        rangePayoffs.length > 0 ? Math.min(...rangePayoffs) : payoffAtCurrentPrice,
    };
  });
}
