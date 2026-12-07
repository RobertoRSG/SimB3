import { useEffect, useMemo, useRef } from "react";
import { LineChart } from "echarts/charts";
import type { LineSeriesOption } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from "echarts/components";
import type {
  GridComponentOption,
  LegendComponentOption,
  TooltipComponentOption,
} from "echarts/components";
import * as echarts from "echarts/core";
import type { ComposeOption } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import type { PortfolioComparisonRow } from "../../pricing/comparison";
import type { PayoffPoint } from "../../pricing/portfolio";
import {
  CHART_AXIS_DEFAULTS,
  CHART_VALUE_AXIS_DEFAULTS,
  CHART_LEGEND_DEFAULTS,
  CHART_SERIES_PALETTE,
  CHART_TOOLTIP_DEFAULTS,
} from "../chartTheme";
import { formatCurrency } from "../formatters";

echarts.use([LineChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

type PortfolioComparisonChartOption = ComposeOption<
  | GridComponentOption
  | LegendComponentOption
  | LineSeriesOption
  | TooltipComponentOption
>;

interface PortfolioComparisonProps {
  rows: PortfolioComparisonRow[];
  payoffSeriesByPortfolio?: Map<string, PayoffPoint[]>;
  priceRange?: number[];
}

export function buildComparisonChartSeries(
  rows: PortfolioComparisonRow[],
  payoffSeriesByPortfolio: Map<string, PayoffPoint[]>,
): LineSeriesOption[] {
  return rows.map((row) => ({
    name: row.portfolioName,
    type: "line",
    smooth: false,
    showSymbol: false,
    data: (payoffSeriesByPortfolio.get(row.portfolioId) ?? []).map((point) =>
      Number(point.payoff.toFixed(2)),
    ),
  }));
}

export function PortfolioComparison({
  rows,
  payoffSeriesByPortfolio = new Map(),
  priceRange = [],
}: PortfolioComparisonProps) {
  const hasChartData = rows.length > 0 && priceRange.length > 0;
  const chartSeries = useMemo(
    () => buildComparisonChartSeries(rows, payoffSeriesByPortfolio),
    [payoffSeriesByPortfolio, rows],
  );

  return (
    <section className="panel comparison-panel" aria-labelledby="portfolio-comparison-title">
      <div>
        <p className="eyebrow">Comparação</p>
        <h2 id="portfolio-comparison-title">Carteiras da simulação</h2>
        <p className="muted">
          Compara as carteiras sob as mesmas premissas de preço, cenário e volatilidade.
        </p>
      </div>

      {rows.length > 0 ? (
        <>
          {hasChartData ? (
            <PortfolioComparisonChart
              priceRange={priceRange}
              series={chartSeries}
            />
          ) : null}

          <div className="comparison-table-wrap">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th scope="col">Carteira</th>
                  <th scope="col">Custo inicial</th>
                  <th scope="col">Payoff no preço atual</th>
                  <th scope="col">Min. no intervalo</th>
                  <th scope="col">Max. no intervalo</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.portfolioId}>
                    <th scope="row">{row.portfolioName}</th>
                    <td>{formatCurrency(row.initialCost)}</td>
                    <td>{formatCurrency(row.payoffAtCurrentPrice)}</td>
                    <td>{formatCurrency(row.minPayoffInRange)}</td>
                    <td>{formatCurrency(row.maxPayoffInRange)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="muted">
          Nenhuma carteira válida para comparar nesta simulação. Crie ou selecione uma carteira com
          pelo menos uma perna.
        </p>
      )}
    </section>
  );
}

interface PortfolioComparisonChartProps {
  priceRange: number[];
  series: LineSeriesOption[];
}

function PortfolioComparisonChart({ priceRange, series }: PortfolioComparisonChartProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!chartRef.current) {
      return;
    }

    const chart = echarts.init(chartRef.current);
    const option: PortfolioComparisonChartOption = {
      color: [...CHART_SERIES_PALETTE],
      grid: { left: 64, right: 24, top: 56, bottom: 48 },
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
        data: priceRange.map((price) => price.toFixed(2)),
        name: "Preço no vencimento",
        ...CHART_AXIS_DEFAULTS,
      },
      yAxis: {
        type: "value",
        name: "Payoff",
        ...CHART_VALUE_AXIS_DEFAULTS,
      },
      series,
    };

    chart.setOption(option);

    const resizeChart = () => chart.resize();
    window.addEventListener("resize", resizeChart);

    return () => {
      window.removeEventListener("resize", resizeChart);
      chart.dispose();
    };
  }, [priceRange, series]);

  return <div className="comparison-chart" ref={chartRef} />;
}
