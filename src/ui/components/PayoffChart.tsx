import { useEffect, useRef } from "react";
import { LineChart } from "echarts/charts";
import type { LineSeriesOption } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import type { GridComponentOption, TooltipComponentOption } from "echarts/components";
import * as echarts from "echarts/core";
import type { ComposeOption } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import type { PayoffPoint } from "../../pricing/portfolio";
import {
  CHART_ACCENT,
  CHART_AXIS_DEFAULTS,
  CHART_VALUE_AXIS_DEFAULTS,
  CHART_TOOLTIP_DEFAULTS,
} from "../chartTheme";

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

type PayoffChartOption = ComposeOption<
  LineSeriesOption | GridComponentOption | TooltipComponentOption
>;

interface PayoffChartProps {
  data: PayoffPoint[];
}

export function PayoffChart({ data }: PayoffChartProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!chartRef.current) {
      return;
    }

    const chart = echarts.init(chartRef.current);
    const option: PayoffChartOption = {
      color: [CHART_ACCENT],
      grid: { left: 64, right: 24, top: 28, bottom: 48 },
      tooltip: {
        trigger: "axis",
        ...CHART_TOOLTIP_DEFAULTS,
      },
      xAxis: {
        type: "category",
        data: data.map((point) => point.price.toFixed(2)),
        name: "Preço no vencimento",
        ...CHART_AXIS_DEFAULTS,
      },
      yAxis: {
        type: "value",
        name: "Payoff",
        ...CHART_VALUE_AXIS_DEFAULTS,
      },
      series: [
        {
          type: "line",
          smooth: false,
          showSymbol: false,
          data: data.map((point) => Number(point.payoff.toFixed(2))),
        },
      ],
    };

    chart.setOption(option);

    const resizeChart = () => chart.resize();
    window.addEventListener("resize", resizeChart);

    return () => {
      window.removeEventListener("resize", resizeChart);
      chart.dispose();
    };
  }, [data]);

  return <div className="payoff-chart" ref={chartRef} />;
}
