import type { Portfolio, PortfolioValuationPoint } from "../domain/types";
import { valueLegAtDay } from "../pricing/markToMarket";
import type { PricePoint } from "./scenarioTypes";

export function simulatePortfolioOverPath(
  portfolio: Portfolio,
  path: PricePoint[],
  riskFreeRate: number,
): PortfolioValuationPoint[] {
  if (path.length === 0) {
    return [];
  }

  const values = path.map((point) => ({
    day: point.day,
    value: roundCurrency(
      portfolio.legs.reduce(
        (total, leg) => total + valueLegAtDay(leg, point, riskFreeRate),
        0,
      ),
    ),
  }));
  const baselineValue = values[0].value;

  return values.map(({ day, value }) => ({
    portfolioId: portfolio.id,
    day,
    value,
    pnl: roundCurrency(value - baselineValue),
  }));
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
