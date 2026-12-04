import { describe, expect, it } from "vitest";
import { buildMonteCarloHistogramOption } from "./MonteCarloHistogram";

describe("buildMonteCarloHistogramOption", () => {
  it("builds a bar chart with marker lines for zero, median and percentiles", () => {
    const option = buildMonteCarloHistogramOption({
      bins: [
        { min: -500, max: 0, count: 3, probability: 0.3 },
        { min: 0, max: 500, count: 5, probability: 0.5 },
        { min: 500, max: 1000, count: 2, probability: 0.2 },
      ],
      markers: {
        zero: 0,
        median: 120,
        percentile5: -420,
        percentile95: 680,
      },
    });

    expect(option.xAxis).toMatchObject({
      type: "value",
    });
    expect(Array.isArray(option.xAxis)).toBe(false);
    const xAxis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis;
    const formatter = (xAxis?.axisLabel as { formatter?: (value: number) => string } | undefined)
      ?.formatter;
    expect(typeof formatter).toBe("function");
    expect(formatter?.(500)).toBe("R$ 500,00");
    expect(Array.isArray(option.series)).toBe(true);
    const [series] = Array.isArray(option.series) ? option.series : [];

    expect(series).toMatchObject({
      name: "Simulacoes",
      type: "bar",
      data: [
        [-250, 3],
        [250, 5],
        [750, 2],
      ],
    });
    expect(series?.markLine?.data).toEqual([
      { name: "Zero", xAxis: 0 },
      { name: "Mediana", xAxis: 120 },
      { name: "P5", xAxis: -420 },
      { name: "P95", xAxis: 680 },
    ]);
  });

  it("handles empty bins", () => {
    const option = buildMonteCarloHistogramOption({
      bins: [],
      markers: { zero: 0, median: 0, percentile5: 0, percentile95: 0 },
    });

    expect(Array.isArray(option.series)).toBe(true);
    const [series] = Array.isArray(option.series) ? option.series : [];

    expect(series).toMatchObject({ data: [] });
  });
});
