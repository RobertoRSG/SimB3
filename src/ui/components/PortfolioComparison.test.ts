import { describe, expect, it } from "vitest";
import type { PayoffPoint } from "../../pricing/portfolio";
import { buildComparisonChartSeries } from "./PortfolioComparison";

describe("buildComparisonChartSeries", () => {
  it("builds one named line series per portfolio", () => {
    const payoffSeriesByPortfolio = new Map<string, PayoffPoint[]>([
      [
        "portfolio-1",
        [
          { price: 30, payoff: -200.123 },
          { price: 32, payoff: 0 },
        ],
      ],
      [
        "portfolio-2",
        [
          { price: 30, payoff: -80 },
          { price: 32, payoff: 120.456 },
        ],
      ],
    ]);

    expect(
      buildComparisonChartSeries(
        [
          {
            portfolioId: "portfolio-1",
            portfolioName: "Carteira base",
            initialCost: 3200,
            payoffAtCurrentPrice: 0,
            minPayoffInRange: -200,
            maxPayoffInRange: 0,
          },
          {
            portfolioId: "portfolio-2",
            portfolioName: "Trava coberta",
            initialCost: 3080,
            payoffAtCurrentPrice: 120,
            minPayoffInRange: -80,
            maxPayoffInRange: 120,
          },
        ],
        payoffSeriesByPortfolio,
      ),
    ).toEqual([
      {
        name: "Carteira base",
        type: "line",
        smooth: false,
        showSymbol: false,
        data: [-200.12, 0],
      },
      {
        name: "Trava coberta",
        type: "line",
        smooth: false,
        showSymbol: false,
        data: [-80, 120.46],
      },
    ]);
  });
});
