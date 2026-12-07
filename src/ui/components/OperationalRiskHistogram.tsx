import { useEffect, useRef } from "react";
import { BarChart } from "echarts/charts";
import type { BarSeriesOption } from "echarts/charts";
import { GridComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import type {
  GridComponentOption,
  MarkLineComponentOption,
  TooltipComponentOption,
} from "echarts/components";
import * as echarts from "echarts/core";
import type { ComposeOption } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import type { PortfolioRiskSummary } from "../../analysis/portfolioRiskSummary";
import {
  CHART_AXIS_DEFAULTS,
  CHART_VALUE_AXIS_DEFAULTS,
  CHART_RISK_MEDIAN,
  CHART_TEXT,
  CHART_TOOLTIP_DEFAULTS,
} from "../chartTheme";
import { formatCurrency } from "../formatters";
import { isChartReady } from "./TemporalChart";

echarts.use([
  BarChart,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
  CanvasRenderer,
]);

export type OperationalRiskHistogramOption = ComposeOption<
  | BarSeriesOption
  | GridComponentOption
  | MarkLineComponentOption
  | TooltipComponentOption
>;

export interface OperationalRiskHistogramProps {
  bins: PortfolioRiskSummary["histogramBins"];
  markers: {
    initialCapital: number;
    percentile5: number;
    median: number;
  };
}

export function buildOperationalRiskHistogramOption({
  bins,
  markers,
}: OperationalRiskHistogramProps): OperationalRiskHistogramOption {
  return {
    color: [CHART_RISK_MEDIAN],
    grid: { left: 72, right: 28, top: 28, bottom: 68 },
    tooltip: {
      trigger: "axis",
      ...CHART_TOOLTIP_DEFAULTS,
    },
    xAxis: {
      type: "value",
      name: "Patrimônio final",
      ...CHART_AXIS_DEFAULTS,
      axisLabel: {
        ...CHART_AXIS_DEFAULTS.axisLabel,
        formatter: (value: number) => formatCurrency(value),
      },
    },
    yAxis: {
      type: "value",
      name: "Trajetórias",
      ...CHART_VALUE_AXIS_DEFAULTS,
    },
    series: {
      name: "Distribuição final",
      type: "bar",
      data: bins.map((bin) => [(bin.min + bin.max) / 2, bin.count]),
      itemStyle: { color: CHART_RISK_MEDIAN, opacity: 0.72 },
      markLine: {
        symbol: "none",
        label: { formatter: "{b}" },
        lineStyle: { color: CHART_TEXT, type: "dashed" },
        data: [
          { name: "Capital inicial", xAxis: markers.initialCapital },
          { name: "P5", xAxis: markers.percentile5 },
          { name: "Mediana", xAxis: markers.median },
        ],
      },
    },
  };
}

export function OperationalRiskHistogram(
  props: OperationalRiskHistogramProps,
) {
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
      chart.setOption(buildOperationalRiskHistogramOption(props), {
        notMerge: true,
      });
    }
  }, [props]);

  return (
    <div
      className="operational-risk-histogram"
      data-testid="operational-risk-histogram"
      role="img"
      aria-label="Distribuição do patrimônio final projetado"
      ref={chartRef}
    />
  );
}
