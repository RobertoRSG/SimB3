import { useEffect, useRef } from "react";
import { LineChart } from "echarts/charts";
import type { LineSeriesOption } from "echarts/charts";
import {
  DataZoomComponent,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
} from "echarts/components";
import type {
  DataZoomComponentOption,
  GridComponentOption,
  MarkLineComponentOption,
  TooltipComponentOption,
} from "echarts/components";
import * as echarts from "echarts/core";
import type { ComposeOption } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import type { OperationalPayoffAnalysis } from "../../analysis/operationalPayoff";
import {
  CHART_ACCENT,
  CHART_AXIS_DEFAULTS,
  CHART_NEGATIVE,
  CHART_POSITIVE,
  CHART_TEXT,
  CHART_TOOLTIP_DEFAULTS,
} from "../chartTheme";
import { formatCurrency } from "../formatters";
import { isChartReady } from "./TemporalChart";

echarts.use([
  LineChart,
  GridComponent,
  DataZoomComponent,
  MarkLineComponent,
  TooltipComponent,
  CanvasRenderer,
]);

type OperationalPayoffChartOption = ComposeOption<
  | DataZoomComponentOption
  | GridComponentOption
  | LineSeriesOption
  | MarkLineComponentOption
  | TooltipComponentOption
>;

interface OperationalPayoffChartProps {
  analysis: OperationalPayoffAnalysis;
}

export function buildOperationalPayoffChartOption(
  analysis: OperationalPayoffAnalysis,
): OperationalPayoffChartOption {
  const points = analysis.points.map((point) => [point.price, point.payoff]);
  const profit = analysis.points.map((point) => [
    point.price,
    point.payoff >= 0 ? point.payoff : null,
  ]);
  const loss = analysis.points.map((point) => [
    point.price,
    point.payoff <= 0 ? point.payoff : null,
  ]);

  return {
    animationDuration: 250,
    grid: { left: 74, right: 34, top: 30, bottom: 64, containLabel: false },
    tooltip: {
      trigger: "axis",
      confine: true,
      axisPointer: { type: "cross" },
      formatter: (params) => formatPayoffTooltip(params, analysis.selectedTicker),
      ...CHART_TOOLTIP_DEFAULTS,
    },
    dataZoom: [
      { type: "inside", xAxisIndex: 0, filterMode: "none" },
      { type: "slider", xAxisIndex: 0, bottom: 12, height: 20, filterMode: "none" },
    ],
    xAxis: {
      type: "value",
      ...CHART_AXIS_DEFAULTS,
      name: `Preço de ${analysis.selectedTicker}`,
      nameLocation: "middle",
      nameGap: 34,
      min: 0,
      axisLabel: {
        color: CHART_TEXT,
        formatter: (value: number) => formatCurrency(value).replace("R$ ", ""),
      },
    },
    yAxis: {
      type: "value",
      ...CHART_AXIS_DEFAULTS,
      name: "Resultado",
      axisLabel: {
        color: CHART_TEXT,
        formatter: (value: number) => formatCurrency(value).replace("R$ ", ""),
      },
    },
    series: [
      {
        name: "Resultado",
        type: "line",
        data: points,
        showSymbol: false,
        smooth: false,
        lineStyle: { color: CHART_ACCENT, width: 3 },
        itemStyle: { color: CHART_ACCENT },
        z: 4,
        markLine: {
          symbol: "none",
          silent: true,
          data: [
            {
              name: "Resultado zero",
              yAxis: 0,
              lineStyle: { color: CHART_TEXT, type: "solid", width: 1.5 },
              label: { show: false },
            },
            {
              name: "Preço atual",
              xAxis: analysis.referencePrice,
              lineStyle: { color: CHART_ACCENT, type: "dashed", width: 1.5 },
              label: { formatter: "Preço atual", color: CHART_ACCENT },
            },
            ...analysis.breakevens.map((breakeven, index) => ({
              name: "Equilíbrio",
              xAxis: breakeven,
              lineStyle: { color: CHART_POSITIVE, type: "dotted" as const, width: 1.5 },
              label: {
                formatter: analysis.breakevens.length > 1 ? `Equilíbrio ${index + 1}` : "Equilíbrio",
                color: CHART_POSITIVE,
              },
            })),
          ],
        },
      },
      {
        name: "Lucro",
        type: "line",
        data: profit,
        connectNulls: false,
        showSymbol: false,
        lineStyle: { opacity: 0 },
        areaStyle: { color: CHART_POSITIVE, opacity: 0.16 },
        tooltip: { show: false },
        z: 2,
      },
      {
        name: "Prejuízo",
        type: "line",
        data: loss,
        connectNulls: false,
        showSymbol: false,
        lineStyle: { opacity: 0 },
        areaStyle: { color: CHART_NEGATIVE, opacity: 0.16 },
        tooltip: { show: false },
        z: 2,
      },
    ],
  };
}

export function OperationalPayoffChart({ analysis }: OperationalPayoffChartProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<echarts.EChartsType | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    const chart = echarts.init(chartRef.current);
    chartInstanceRef.current = chart;
    const resizeChart = () => {
      if (isChartReady(chart)) chart.resize();
    };
    window.addEventListener("resize", resizeChart);

    return () => {
      window.removeEventListener("resize", resizeChart);
      if (isChartReady(chart)) chart.dispose();
      if (chartInstanceRef.current === chart) chartInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (isChartReady(chart)) {
      chart.setOption(buildOperationalPayoffChartOption(analysis), { notMerge: true });
    }
  }, [analysis]);

  return (
    <div
      className="operational-payoff-chart"
      data-testid="operational-payoff-chart"
      role="img"
      aria-label={`Gráfico de payoff de ${analysis.selectedTicker}: resultado estimado no vencimento para diferentes preços do ativo.`}
      ref={chartRef}
    />
  );
}

function formatPayoffTooltip(params: unknown, ticker: string): string {
  const items = Array.isArray(params) ? params : [params];
  const main = items.find(
    (item): item is { seriesName: string; value: [number, number] } =>
      typeof item === "object" &&
      item !== null &&
      "seriesName" in item &&
      (item as { seriesName?: unknown }).seriesName === "Resultado" &&
      "value" in item &&
      Array.isArray((item as { value?: unknown }).value),
  );
  const price = main?.value[0];
  const payoff = main?.value[1];

  if (typeof price !== "number" || typeof payoff !== "number") return "";

  return [
    `<strong>${ticker}</strong>`,
    `Preço do cenário: ${formatCurrency(price)}`,
    `Resultado: ${formatCurrency(payoff)}`,
  ].join("<br />");
}
