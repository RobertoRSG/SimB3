import { useEffect, useRef } from "react";
import { LineChart } from "echarts/charts";
import type { LineSeriesOption } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from "echarts/components";
import type {
  GridComponentOption,
  LegendComponentOption,
  MarkLineComponentOption,
  TooltipComponentOption,
} from "echarts/components";
import * as echarts from "echarts/core";
import type { ComposeOption } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import {
  CHART_ACCENT,
  CHART_AXIS_DEFAULTS,
  CHART_LEGEND_DEFAULTS,
  CHART_RISK_ATTENTION,
  CHART_RISK_CRITICAL,
  CHART_RISK_MEDIAN,
  CHART_RISK_SEVERE,
  CHART_TEXT,
  CHART_TOOLTIP_DEFAULTS,
} from "../chartTheme";
import { formatCurrency } from "../formatters";
import type { OperationalRiskViewModel } from "../operationalRiskViewModel";
import { isChartReady } from "./TemporalChart";

echarts.use([
  LineChart,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  CanvasRenderer,
]);

export type OperationalRiskChartOption = ComposeOption<
  | GridComponentOption
  | LegendComponentOption
  | LineSeriesOption
  | MarkLineComponentOption
  | TooltipComponentOption
>;

export function buildOperationalRiskChartOption(
  viewModel: OperationalRiskViewModel,
): OperationalRiskChartOption {
  const points = viewModel.chartPoints;
  const visibleSeries: LineSeriesOption[] = [
    percentileLine("P5", points.map((point) => point.p5), CHART_TEXT),
    percentileLine("P25", points.map((point) => point.p25), CHART_ACCENT),
    {
      ...percentileLine("P50", points.map((point) => point.p50), CHART_RISK_MEDIAN),
      z: 8,
      lineStyle: { color: CHART_RISK_MEDIAN, width: 3 },
      markLine: {
        symbol: "none",
        silent: true,
        label: { formatter: "{b}", position: "insideEndTop" },
        data: viewModel.thresholds.map((threshold) => ({
          name: threshold.label,
          yAxis: threshold.value,
          lineStyle: {
            color: thresholdColor(threshold.id),
            type: "dashed",
            width: 1,
          },
        })),
      },
    },
    percentileLine("P75", points.map((point) => point.p75), CHART_ACCENT),
    percentileLine("P95", points.map((point) => point.p95), CHART_TEXT),
  ];

  return {
    color: [CHART_TEXT, CHART_ACCENT, CHART_RISK_MEDIAN],
    grid: { left: 72, right: 28, top: 48, bottom: 54 },
    legend: {
      data: ["P5", "P25", "P50", "P75", "P95"],
      top: 0,
      ...CHART_LEGEND_DEFAULTS,
    },
    tooltip: {
      trigger: "axis",
      valueFormatter: (value) =>
        typeof value === "number" ? formatCurrency(value) : String(value),
      ...CHART_TOOLTIP_DEFAULTS,
    },
    xAxis: {
      type: "category",
      name: "Dias projetados",
      data: points.map((point) => String(point.dayOffset)),
      boundaryGap: false,
      ...CHART_AXIS_DEFAULTS,
    },
    yAxis: {
      type: "value",
      name: "Patrimonio projetado",
      scale: true,
      ...CHART_AXIS_DEFAULTS,
      axisLabel: {
        ...CHART_AXIS_DEFAULTS.axisLabel,
        formatter: (value: number) => formatCurrency(value),
      },
    },
    series: [
      ...visibleSeries,
      ...corridorBand({
        stack: "risk-corridor-outer",
        lower: points.map((point) => point.p5),
        upper: points.map((point) => point.p95),
        color: CHART_RISK_ATTENTION,
        opacity: 0.08,
      }),
      ...corridorBand({
        stack: "risk-corridor-inner",
        lower: points.map((point) => point.p25),
        upper: points.map((point) => point.p75),
        color: CHART_RISK_MEDIAN,
        opacity: 0.14,
      }),
    ],
  };
}

export function OperationalRiskChart({
  viewModel,
}: {
  viewModel: OperationalRiskViewModel;
}) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<echarts.EChartsType | null>(null);

  useEffect(() => {
    if (chartRef.current === null) return;
    const chart = echarts.init(chartRef.current);
    chartInstanceRef.current = chart;
    const resize = () => {
      if (isChartReady(chart)) chart.resize();
    };
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      if (isChartReady(chart)) chart.dispose();
      if (chartInstanceRef.current === chart) chartInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (isChartReady(chart)) {
      chart.setOption(buildOperationalRiskChartOption(viewModel), {
        notMerge: true,
      });
    }
  }, [viewModel]);

  return (
    <div
      className="operational-risk-chart"
      data-testid="operational-risk-chart"
      role="img"
      aria-label="Corredor de sobrevivencia do patrimonio projetado"
      ref={chartRef}
    />
  );
}

function percentileLine(
  name: string,
  data: number[],
  color: string,
): LineSeriesOption {
  return {
    name,
    type: "line",
    data,
    showSymbol: false,
    symbol: "none",
    smooth: false,
    lineStyle: { color, width: name === "P25" || name === "P75" ? 1.5 : 1 },
    emphasis: { focus: "series" },
    z: 6,
  };
}

function corridorBand(input: {
  stack: string;
  lower: number[];
  upper: number[];
  color: string;
  opacity: number;
}): LineSeriesOption[] {
  const hiddenLine = {
    type: "line" as const,
    stack: input.stack,
    stackStrategy: "all" as const,
    showSymbol: false,
    symbol: "none" as const,
    silent: true,
    tooltip: { show: false },
    lineStyle: { opacity: 0 },
    emphasis: { disabled: true },
    z: 1,
  };
  return [
    {
      ...hiddenLine,
      name: `${input.stack}-base`,
      data: input.lower,
    },
    {
      ...hiddenLine,
      name: `${input.stack}-range`,
      data: input.upper.map((value, index) => value - input.lower[index]),
      areaStyle: { color: input.color, opacity: input.opacity },
    },
  ];
}

function thresholdColor(id: OperationalRiskViewModel["thresholds"][number]["id"]): string {
  if (id === "loss5") return CHART_RISK_ATTENTION;
  if (id === "loss10") return CHART_RISK_SEVERE;
  return CHART_RISK_CRITICAL;
}
