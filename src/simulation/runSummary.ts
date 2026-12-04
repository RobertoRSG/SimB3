import type { PortfolioValuationPoint } from "../domain/types";

export function summarizeTemporalRun(points: PortfolioValuationPoint[]): {
  finalPnl: number;
  minPnl: number;
  maxPnl: number;
} {
  if (points.length === 0) {
    return { finalPnl: 0, minPnl: 0, maxPnl: 0 };
  }

  const pnlValues = points.map((point) => point.pnl);

  return {
    finalPnl: roundCurrency(points[points.length - 1].pnl),
    minPnl: roundCurrency(Math.min(...pnlValues)),
    maxPnl: roundCurrency(Math.max(...pnlValues)),
  };
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
