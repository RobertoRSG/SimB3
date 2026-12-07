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
import type { PortfolioValuationPoint } from "../../domain/types";
import type { PricePoint } from "../../simulation/scenarioTypes";
import {
  CHART_ACCENT,
  CHART_AXIS_DEFAULTS,
  CHART_VALUE_AXIS_DEFAULTS,
  CHART_LEGEND_DEFAULTS,
  CHART_POSITIVE,
  CHART_PUT_ORANGE,
  CHART_TEXT_STRONG,
  CHART_TOOLTIP_DEFAULTS,
} from "../chartTheme";

echarts.use([
  LineChart,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  CanvasRenderer,
]);

type TemporalChartOption = ComposeOption<
  | GridComponentOption
  | LegendComponentOption
  | LineSeriesOption
  | MarkLineComponentOption
  | TooltipComponentOption
>;

interface TemporalChartProps {
  pricePath: PricePoint[];
  portfolioValuations: PortfolioValuationPoint[];
  selectedDay?: number;
  onDaySelect?: (day: number) => void;
}

export interface TemporalChartClickParams {
  componentType?: string;
  dataIndex?: number;
}

interface ChartLifecycleState {
  isDisposed: () => boolean;
}

export function isChartReady(chart: ChartLifecycleState | null): chart is ChartLifecycleState {
  return chart !== null && !chart.isDisposed();
}

export function getClickedDay(
  params: TemporalChartClickParams,
  pricePath: PricePoint[],
): number | undefined {
  if (params.componentType !== "series" || typeof params.dataIndex !== "number") {
    return undefined;
  }

  return pricePath[params.dataIndex]?.day;
}

export function buildTemporalChartOption(
  pricePath: PricePoint[],
  portfolioValuations: PortfolioValuationPoint[],
  selectedDay?: number,
): TemporalChartOption {
  return {
    color: [CHART_ACCENT, CHART_PUT_ORANGE, CHART_POSITIVE],
    grid: { left: 64, right: 72, top: 56, bottom: 48 },
    legend: {
      top: 0,
      type: "scroll",
      ...CHART_LEGEND_DEFAULTS,
    },
    tooltip: {
      trigger: "axis",
      ...CHART_TOOLTIP_DEFAULTS,
    },
    xAxis: {
      type: "category",
      data: pricePath.map((point) => String(point.day)),
      name: "Dia",
      ...CHART_AXIS_DEFAULTS,
    },
    yAxis: [
      {
        type: "value",
        name: "Ativo",
        ...CHART_VALUE_AXIS_DEFAULTS,
      },
      {
        type: "value",
        name: "Carteira",
        ...CHART_VALUE_AXIS_DEFAULTS,
      },
    ],
    series: [
      {
        name: "Preço do ativo",
        type: "line",
        smooth: false,
        showSymbol: false,
        yAxisIndex: 0,
        data: pricePath.map((point) => Number(point.underlyingPrice.toFixed(2))),
        markLine:
          selectedDay === undefined
            ? undefined
            : {
                symbol: "none",
                label: {
                  formatter: `Dia ${selectedDay}`,
                },
                lineStyle: {
                  color: CHART_TEXT_STRONG,
                  type: "dashed",
                  width: 1,
                },
                data: [{ xAxis: String(selectedDay) }],
              },
      },
      {
        name: "Valor da carteira",
        type: "line",
        smooth: false,
        showSymbol: false,
        yAxisIndex: 1,
        data: portfolioValuations.map((point) => Number(point.value.toFixed(2))),
      },
      {
        name: "PnL da carteira",
        type: "line",
        smooth: false,
        showSymbol: false,
        yAxisIndex: 1,
        data: portfolioValuations.map((point) => Number(point.pnl.toFixed(2))),
      },
    ],
  };
}

export function TemporalChart({
  pricePath,
  portfolioValuations,
  selectedDay,
  onDaySelect,
}: TemporalChartProps) {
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

    chart.setOption(buildTemporalChartOption(pricePath, portfolioValuations, selectedDay));
  }, [portfolioValuations, pricePath, selectedDay]);

  useEffect(() => {
    const chart = chartInstanceRef.current;

    if (!isChartReady(chart) || !onDaySelect) {
      return;
    }

    const handleClick = (params: TemporalChartClickParams) => {
      const day = getClickedDay(params, pricePath);

      if (day !== undefined) {
        onDaySelect(day);
      }
    };

    chart.on("click", handleClick);

    return () => {
      if (isChartReady(chart)) {
        chart.off("click", handleClick);
      }
    };
  }, [onDaySelect, pricePath]);

  return <div className="temporal-chart" ref={chartRef} />;
}
