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
import type { MonteCarloHistogramBin } from "../../analysis/monteCarloSummary";
import {
  CHART_ACCENT,
  CHART_AXIS_DEFAULTS,
  CHART_TOOLTIP_DEFAULTS,
  CHART_VALUE_AXIS_DEFAULTS,
} from "../chartTheme";
import { formatCurrency } from "../formatters";

echarts.use([BarChart, GridComponent, MarkLineComponent, TooltipComponent, CanvasRenderer]);

type MonteCarloHistogramOption = ComposeOption<
  GridComponentOption | MarkLineComponentOption | TooltipComponentOption | BarSeriesOption
>;

interface ChartLifecycleState {
  isDisposed: () => boolean;
}

export interface MonteCarloHistogramProps {
  bins: MonteCarloHistogramBin[];
  markers: {
    zero: number;
    median: number;
    percentile5: number;
    percentile95: number;
  };
}

export function buildMonteCarloHistogramOption({
  bins,
  markers,
}: MonteCarloHistogramProps): MonteCarloHistogramOption {
  return {
    color: [CHART_ACCENT],
    grid: { left: 48, right: 24, top: 24, bottom: 72 },
    tooltip: { trigger: "axis", ...CHART_TOOLTIP_DEFAULTS },
    xAxis: {
      type: "value",
      ...CHART_AXIS_DEFAULTS,
      axisLabel: {
        ...CHART_AXIS_DEFAULTS.axisLabel,
        formatter: (value: number) => formatCurrency(value),
      },
    },
    yAxis: {
      type: "value",
      name: "Simulações",
      ...CHART_VALUE_AXIS_DEFAULTS,
    },
    series: [
      {
        name: "Simulações",
        type: "bar",
        data: bins.map((bin) => [midpoint(bin.min, bin.max), bin.count]),
        markLine: {
          symbol: "none",
          label: { formatter: "{b}" },
          data: [
            { name: "Zero", xAxis: markers.zero },
            { name: "Mediana", xAxis: markers.median },
            { name: "P5", xAxis: markers.percentile5 },
            { name: "P95", xAxis: markers.percentile95 },
          ],
        },
      },
    ],
  };
}

export function MonteCarloHistogram({ bins, markers }: MonteCarloHistogramProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<echarts.EChartsType | null>(null);

  useEffect(() => {
    if (!chartRef.current) {
      return;
    }

    const chart = echarts.init(chartRef.current);
    chartInstanceRef.current = chart;

    const resizeChart = () => {
      if (isChartReady(chart)) {
        chart.resize();
      }
    };
    window.addEventListener("resize", resizeChart);

    return () => {
      window.removeEventListener("resize", resizeChart);
      if (isChartReady(chart)) {
        chart.dispose();
      }
      if (chartInstanceRef.current === chart) {
        chartInstanceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const chart = chartInstanceRef.current;

    if (!isChartReady(chart)) {
      return;
    }

    chart.setOption(buildMonteCarloHistogramOption({ bins, markers }));
  }, [bins, markers]);

  return <div className="monte-carlo-histogram" ref={chartRef} />;
}

function isChartReady(chart: ChartLifecycleState | null): chart is ChartLifecycleState {
  return chart !== null && !chart.isDisposed();
}

function midpoint(min: number, max: number): number {
  return (min + max) / 2;
}
