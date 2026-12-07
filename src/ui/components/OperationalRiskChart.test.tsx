import { describe, expect, it } from "vitest";
import {
  CHART_RISK_ATTENTION,
  CHART_RISK_CRITICAL,
  CHART_RISK_MEDIAN,
  CHART_RISK_SEVERE,
} from "../chartTheme";
import type { OperationalRiskViewModel } from "../operationalRiskViewModel";
import { buildOperationalRiskChartOption } from "./OperationalRiskChart";

const viewModel: OperationalRiskViewModel = {
  status: "ready",
  statusLabel: "Pronto",
  baseDayLabel: "Dia-base 12",
  initialCapital: 100,
  progress: null,
  bands: [],
  tailCards: [],
  chartPoints: [
    { dayOffset: 0, p5: 100, p25: 100, p50: 100, p75: 100, p95: 100 },
    { dayOffset: 30, p5: 82, p25: 94, p50: 103, p75: 112, p95: 129 },
  ],
  thresholds: [
    { id: "loss5", label: "Perda de 5%", value: 95 },
    { id: "loss10", label: "Perda de 10%", value: 90 },
    { id: "loss20", label: "Perda de 20%", value: 80 },
  ],
  histogramBins: [],
  pendingOrdersNotice: null,
  message: null,
};

describe("buildOperationalRiskChartOption", () => {
  it("builds the five percentile lines and emphasizes the median", () => {
    const option = buildOperationalRiskChartOption(viewModel);
    const series = Array.isArray(option.series) ? option.series : [option.series];
    const percentileSeries = series.filter((item) =>
      ["P5", "P25", "P50", "P75", "P95"].includes(String(item?.name)),
    );

    expect(percentileSeries.map((item) => item?.name)).toEqual(["P5", "P25", "P50", "P75", "P95"]);
    expect(percentileSeries.every((item) => item?.type === "line")).toBe(true);
    expect(percentileSeries.find((item) => item?.name === "P50")).toMatchObject({
      lineStyle: { color: CHART_RISK_MEDIAN, width: 3 },
    });
  });

  it("adds two stacked translucent corridor bands and three labeled loss guides", () => {
    const option = buildOperationalRiskChartOption(viewModel);
    const series = Array.isArray(option.series) ? option.series : [option.series];
    const corridorSeries = series.filter((item) => String(item?.stack).startsWith("risk-corridor"));
    const median = series.find((item) => item?.name === "P50") as {
      markLine?: { data?: Array<{ name?: string; yAxis?: number; lineStyle?: { color?: string } }> };
    };

    expect(corridorSeries).toHaveLength(4);
    expect(corridorSeries.filter((item) => item?.areaStyle)).toHaveLength(2);
    expect(median.markLine?.data).toEqual([
      expect.objectContaining({ name: "Perda de 5%", yAxis: 95, lineStyle: expect.objectContaining({ color: CHART_RISK_ATTENTION }) }),
      expect.objectContaining({ name: "Perda de 10%", yAxis: 90, lineStyle: expect.objectContaining({ color: CHART_RISK_SEVERE }) }),
      expect.objectContaining({ name: "Perda de 20%", yAxis: 80, lineStyle: expect.objectContaining({ color: CHART_RISK_CRITICAL }) }),
    ]);
  });

  it("stacks negative equity corridors from their lower percentile without exposing helpers", () => {
    const option = buildOperationalRiskChartOption({
      ...viewModel,
      chartPoints: [
        { dayOffset: 0, p5: -120, p25: -80, p50: -30, p75: 20, p95: 60 },
        { dayOffset: 30, p5: -150, p25: -90, p50: -20, p75: 40, p95: 100 },
      ],
    });
    const series = (Array.isArray(option.series) ? option.series : [option.series]) as Array<{
      name?: string;
      data?: number[];
      stack?: string;
      stackStrategy?: string;
      silent?: boolean;
      tooltip?: { show?: boolean };
    }>;
    const helpers = series.filter((item) => String(item.name).startsWith("risk-corridor"));
    const legend = Array.isArray(option.legend) ? option.legend[0] : option.legend;

    expect(helpers).toHaveLength(4);
    expect(helpers.every((item) => item.stackStrategy === "all")).toBe(true);
    expect(helpers.every((item) => item.silent === true)).toBe(true);
    expect(helpers.every((item) => item.tooltip?.show === false)).toBe(true);
    expect(helpers.find((item) => item.name === "risk-corridor-outer-base")?.data).toEqual([
      -120,
      -150,
    ]);
    expect(helpers.find((item) => item.name === "risk-corridor-outer-range")?.data).toEqual([
      180,
      250,
    ]);
    expect(helpers.find((item) => item.name === "risk-corridor-inner-base")?.data).toEqual([
      -80,
      -90,
    ]);
    expect(helpers.find((item) => item.name === "risk-corridor-inner-range")?.data).toEqual([
      100,
      130,
    ]);
    expect(legend?.data).toEqual(["P5", "P25", "P50", "P75", "P95"]);
  });

  it("uses day offset and currency axes for operational reading", () => {
    const option = buildOperationalRiskChartOption(viewModel);
    const xAxis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis;
    const yAxis = Array.isArray(option.yAxis) ? option.yAxis[0] : option.yAxis;
    const formatter = (yAxis?.axisLabel as { formatter?: (value: number) => string })?.formatter;

    expect(xAxis).toMatchObject({ name: "Dias projetados", data: ["0", "30"] });
    expect(yAxis).toMatchObject({ name: "Patrimônio projetado" });
    expect(formatter?.(100_000)).toBe("R$ 100.000,00");
  });
});
