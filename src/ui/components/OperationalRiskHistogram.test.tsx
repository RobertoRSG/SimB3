import { describe, expect, it } from "vitest";
import { buildOperationalRiskHistogramOption } from "./OperationalRiskHistogram";

describe("buildOperationalRiskHistogramOption", () => {
  it("plots final equity with capital, P5 and median markers", () => {
    const option = buildOperationalRiskHistogramOption({
      bins: [
        { min: 70_000, max: 90_000, count: 11, probability: 0.11 },
        { min: 90_000, max: 110_000, count: 51, probability: 0.51 },
      ],
      markers: { initialCapital: 100_000, percentile5: 78_000, median: 106_500 },
    });
    const xAxis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis;
    const yAxis = Array.isArray(option.yAxis) ? option.yAxis[0] : option.yAxis;
    const series = Array.isArray(option.series) ? option.series[0] : option.series;

    expect(xAxis).toMatchObject({ type: "value", name: "Patrimonio final" });
    expect(yAxis).toMatchObject({ type: "value", name: "Trajetorias" });
    expect(series).toMatchObject({
      name: "Distribuicao final",
      type: "bar",
      data: [
        [80_000, 11],
        [100_000, 51],
      ],
    });
    expect(series?.markLine?.data).toEqual([
      { name: "Capital inicial", xAxis: 100_000 },
      { name: "P5", xAxis: 78_000 },
      { name: "Mediana", xAxis: 106_500 },
    ]);
    expect(JSON.stringify(series?.markLine?.data)).not.toContain("P95");
    expect(JSON.stringify(series?.markLine?.data)).not.toContain("Zero");
  });

  it("keeps an empty distribution explicit", () => {
    const option = buildOperationalRiskHistogramOption({
      bins: [],
      markers: { initialCapital: 100_000, percentile5: 0, median: 0 },
    });
    const series = Array.isArray(option.series) ? option.series[0] : option.series;

    expect(series?.data).toEqual([]);
  });
});
