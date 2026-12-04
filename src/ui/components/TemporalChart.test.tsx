import { describe, expect, it } from "vitest";
import type { PortfolioValuationPoint } from "../../domain/types";
import type { PricePoint } from "../../simulation/scenarioTypes";
import { buildTemporalChartOption, getClickedDay, isChartReady } from "./TemporalChart";

const pricePath: PricePoint[] = [
  { day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 },
  { day: 5, underlyingPrice: 34, volatilityAnnual: 0.3 },
];

const portfolioValuations: PortfolioValuationPoint[] = [
  { portfolioId: "portfolio-1", day: 0, value: 1200, pnl: 0 },
  { portfolioId: "portfolio-1", day: 5, value: 1280, pnl: 80 },
];

describe("getClickedDay", () => {
  it("returns the day for a series click with a valid data index", () => {
    expect(getClickedDay({ componentType: "series", dataIndex: 1 }, pricePath)).toBe(5);
  });

  it("ignores non-series clicks", () => {
    expect(getClickedDay({ componentType: "grid", dataIndex: 1 }, pricePath)).toBeUndefined();
  });

  it("ignores series clicks with an invalid data index", () => {
    expect(getClickedDay({ componentType: "series", dataIndex: 9 }, pricePath)).toBeUndefined();
    expect(getClickedDay({ componentType: "series" }, pricePath)).toBeUndefined();
  });
});

describe("buildTemporalChartOption", () => {
  it("adds a markLine indicator for a valid selected day", () => {
    const option = buildTemporalChartOption(pricePath, portfolioValuations, 5);

    const series = Array.isArray(option.series) ? option.series : [option.series];
    const assetSeries = series[0];

    expect(assetSeries?.markLine).toMatchObject({
      label: { formatter: "Dia 5" },
      data: [{ xAxis: "5" }],
    });
  });
});

describe("isChartReady", () => {
  it("rejects disposed charts before lifecycle calls", () => {
    expect(isChartReady(null)).toBe(false);
    expect(isChartReady({ isDisposed: () => true })).toBe(false);
    expect(isChartReady({ isDisposed: () => false })).toBe(true);
  });
});
