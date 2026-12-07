import { useEffect, useRef } from "react";
import { CandlestickChart, LineChart } from "echarts/charts";
import type { CandlestickSeriesOption, LineSeriesOption } from "echarts/charts";
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
} from "echarts/components";
import type {
  AxisPointerComponentOption,
  DataZoomComponentOption,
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
  CHART_VALUE_AXIS_DEFAULTS,
  CHART_EXPIRATION_LINE,
  CHART_LEGEND_DEFAULTS,
  CHART_NEGATIVE,
  CHART_POSITIVE,
  CHART_PUT_ORANGE,
  CHART_TEXT,
  CHART_TOOLTIP_DEFAULTS,
} from "../chartTheme";
import { formatCurrency, formatPercent } from "../formatters";
import type { MarkerShape, OperationalMarketViewModel } from "../operationalMarketViewModel";
import { formatSyntheticTradingDate } from "../../simulation/syntheticTradingCalendar";
import { ChartMarkerLegend } from "./ChartMarkerLegend";
import { isChartReady } from "./TemporalChart";

echarts.use([
  CandlestickChart,
  LineChart,
  GridComponent,
  LegendComponent,
  DataZoomComponent,
  MarkPointComponent,
  MarkLineComponent,
  TooltipComponent,
  CanvasRenderer,
]);

type OperationalMarketChartOption = ComposeOption<
  | CandlestickSeriesOption
  | AxisPointerComponentOption
  | DataZoomComponentOption
  | GridComponentOption
  | LegendComponentOption
  | LineSeriesOption
  | MarkLineComponentOption
  | TooltipComponentOption
>;

type OperationalCandlestickPoint = [number, number, number, number];

const CANDLE_UP_COLOR = CHART_POSITIVE;
const CANDLE_DOWN_COLOR = CHART_NEGATIVE;

// O nome fica acima do eixo e cresce para a direita, fora da coluna dos ticks.
const VALUE_AXIS_NAME_LAYOUT = {
  nameLocation: "end",
  nameGap: 8,
  nameTextStyle: { color: CHART_TEXT, align: "left", verticalAlign: "bottom" },
} as const;

export interface OperationalMarketChartProps {
  viewModel: OperationalMarketViewModel;
  followsOrderTicket: boolean;
  isTickerSelectionDisabled?: boolean;
  onTickerChange: (ticker: string) => void;
  onDaySelect: (day: number) => void;
  onSyncWithOrderTicket: () => void;
  onResumeFromDay: (day: number) => void;
}

export interface OperationalMarketChartClickParams {
  componentType?: string;
  dataIndex?: number;
  axisValue?: string | number;
  seriesType?: string;
  value?: unknown;
}

export function getOperationalMarketClickedDay(
  params: OperationalMarketChartClickParams,
  viewModel: OperationalMarketViewModel,
): number | undefined {
  if (params.componentType !== "series" || typeof params.dataIndex !== "number") {
    return undefined;
  }

  const days = getOperationalMarketDays(viewModel);
  const explicitDay = parseDay(params.axisValue) ?? getDayFromClickValue(params.value, days);
  if (explicitDay !== undefined) {
    return explicitDay;
  }

  return days[params.dataIndex];
}

export function buildOperationalMarketChartOption(
  viewModel: OperationalMarketViewModel,
): OperationalMarketChartOption {
  const days = getOperationalMarketDays(viewModel);
  const dayLabels = days.map(String);
  const candlestickData = alignCandlesByDay(viewModel.candles, days);

  return {
    color: [CHART_ACCENT, CHART_POSITIVE, CHART_PUT_ORANGE],
    grid: [
      { left: 56, right: 42, top: 48, bottom: "42%" },
      // bottom reserva os rótulos de dia (duas linhas) acima do slider de zoom.
      { left: 56, right: 42, top: "65%", bottom: 70 },
    ],
    legend: {
      top: 0,
      type: "scroll",
      ...CHART_LEGEND_DEFAULTS,
    },
    tooltip: {
      trigger: "axis",
      triggerOn: "mousemove|click" as TooltipComponentOption["triggerOn"],
      confine: true,
      axisPointer: { type: "cross" },
      formatter: (params) => formatOperationalMarketTooltip(params, viewModel),
      ...CHART_TOOLTIP_DEFAULTS,
    },
    axisPointer: {
      link: [{ xAxisIndex: "all" }],
    },
    dataZoom: [
      {
        type: "inside",
        xAxisIndex: [0, 1],
      },
      {
        type: "slider",
        xAxisIndex: [0, 1],
        bottom: 8,
        height: 20,
      },
    ],
    xAxis: [
      {
        type: "category",
        ...CHART_AXIS_DEFAULTS,
        data: dayLabels,
        // Os dias são os mesmos do eixo inferior, que é o único a escrevê-los.
        axisLabel: { show: false },
      },
      {
        type: "category",
        ...CHART_AXIS_DEFAULTS,
        data: dayLabels,
        gridIndex: 1,
        name: "Dia",
        axisLine: { ...CHART_AXIS_DEFAULTS.axisLine, onZero: false },
        axisLabel: {
          color: CHART_AXIS_DEFAULTS.axisLabel.color,
          formatter: (value: string) => formatDayAxisLabel(value, viewModel),
        },
      },
    ],
    yAxis: [
      {
        type: "value",
        name: "Ativo",
        ...CHART_VALUE_AXIS_DEFAULTS,
        ...VALUE_AXIS_NAME_LAYOUT,
      },
      {
        type: "value",
        gridIndex: 1,
        name: "Conta",
        ...CHART_VALUE_AXIS_DEFAULTS,
        ...VALUE_AXIS_NAME_LAYOUT,
        // Painel baixo: poucos ticks para os valores não se encostarem.
        splitNumber: 2,
      },
    ],
    series: [
      {
        name: viewModel.selectedTicker,
        type: "candlestick",
        xAxisIndex: 0,
        yAxisIndex: 0,
        data: candlestickData as CandlestickSeriesOption["data"],
        itemStyle: {
          color: CANDLE_UP_COLOR,
          borderColor: CANDLE_UP_COLOR,
          color0: CANDLE_DOWN_COLOR,
          borderColor0: CANDLE_DOWN_COLOR,
        },
        markPoint: buildOperationalMarketMarkerPoints(viewModel, days, candlestickData),
        markLine: buildOptionOverlayMarkLines(viewModel, days),
      },
      {
        name: "Patrimônio",
        type: "line",
        smooth: false,
        showSymbol: false,
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: alignByDay(viewModel.equity, days),
      },
      {
        name: "Resultado",
        type: "line",
        smooth: false,
        showSymbol: false,
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: alignByDay(viewModel.result, days),
      },
    ],
  };
}

export function OperationalMarketChart({
  viewModel,
  followsOrderTicket,
  isTickerSelectionDisabled = false,
  onTickerChange,
  onDaySelect,
  onSyncWithOrderTicket,
  onResumeFromDay,
}: OperationalMarketChartProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<echarts.EChartsType | null>(null);
  const selectedCandle = viewModel.selectedCandle;
  const variation =
    selectedCandle && selectedCandle.open !== 0
      ? (selectedCandle.close - selectedCandle.open) / selectedCandle.open
      : null;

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

    chart.setOption(buildOperationalMarketChartOption(viewModel), { notMerge: true });
  }, [viewModel]);

  useEffect(() => {
    const chart = chartInstanceRef.current;

    if (!isChartReady(chart)) {
      return;
    }

    const handleClick = (params: OperationalMarketChartClickParams) => {
      const day = getOperationalMarketClickedDay(params, viewModel);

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
  }, [onDaySelect, viewModel]);

  return (
    <section className="operational-market-chart-panel" aria-labelledby="operational-market-title">
      <div className="section-heading">
        <p className="eyebrow">Gráfico operacional</p>
        <h2 id="operational-market-title">Mercado sintético</h2>
      </div>

      <div className="operational-market-toolbar">
        <label>
          <span>Ticker</span>
          <select
            aria-label="Ticker"
            value={viewModel.selectedTicker}
            disabled={isTickerSelectionDisabled}
            onChange={(event) => onTickerChange(event.currentTarget.value)}
          >
            {viewModel.availableTickers.map((ticker) => (
              <option key={ticker} value={ticker}>
                {ticker}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={onSyncWithOrderTicket} disabled={followsOrderTicket}>
          Sincronizar ticket
        </button>
      </div>

      <dl className="operational-market-instrument-bar">
        <SummaryMetric label="Abertura" value={formatCandlePrice(selectedCandle?.open)} />
        <SummaryMetric label="Máxima" value={formatCandlePrice(selectedCandle?.high)} />
        <SummaryMetric label="Mínima" value={formatCandlePrice(selectedCandle?.low)} />
        <SummaryMetric label="Fechamento" value={formatCandlePrice(selectedCandle?.close)} />
        <SummaryMetric label="Variação" value={variation === null ? "-" : formatPercent(variation)} />
        <SummaryMetric
          label="Data sintética"
          value={
            viewModel.selectedTradingDate
              ? formatSyntheticTradingDate(viewModel.selectedTradingDate)
              : "-"
          }
        />
      </dl>

      <p className="operational-market-chart-help">
        Passe o cursor ou toque em um candle para consultar dia, data, abertura, máxima,
        mínima e fechamento.
      </p>

      {viewModel.candles.length === 0 ? (
        <p className="operational-market-empty" data-testid="operational-market-empty-state">
          Gere e revele um segmento para preencher o mercado.
        </p>
      ) : null}

      <div
        className="operational-market-chart"
        data-testid="operational-market-chart"
        role="img"
        aria-label={`Gráfico operacional de ${viewModel.selectedTicker} com candles e consulta de abertura, máxima, mínima, fechamento e data sintética.`}
        ref={chartRef}
      />

      <ChartMarkerLegend markers={viewModel.markers} />

      {viewModel.isHistorical ? (
        <div className="operational-market-resume-action">
          <span>Dia {viewModel.selectedDay} selecionado</span>
          <button
            type="button"
            className="operational-market-resume-button"
            aria-label="Retomar deste dia — retomar simulação a partir do dia selecionado"
            onClick={() => onResumeFromDay(viewModel.selectedDay)}
          >
            Retomar deste dia
          </button>
        </div>
      ) : null}
    </section>
  );
}

const MARKER_SYMBOL_BY_SHAPE: Record<MarkerShape, { symbol: string; symbolRotate: number }> = {
  triangle: { symbol: "triangle", symbolRotate: 0 },
  "triangle-down": { symbol: "triangle", symbolRotate: 180 },
  diamond: { symbol: "diamond", symbolRotate: 0 },
  circle: { symbol: "circle", symbolRotate: 0 },
  pin: { symbol: "pin", symbolRotate: 0 },
};

function buildOperationalMarketMarkerPoints(
  viewModel: OperationalMarketViewModel,
  days: number[],
  candlestickData: OperationalCandlestickPoint[],
): CandlestickSeriesOption["markPoint"] | undefined {
  const dayIndex = new Map(days.map((day, index) => [day, index]));
  const firstVisibleDay = days[0];
  const data = viewModel.markers.flatMap((marker) => {
    const anchorsBeforeFirstCandle =
      marker.day === 0 && firstVisibleDay !== undefined && !dayIndex.has(0);
    const plottedDay = anchorsBeforeFirstCandle ? firstVisibleDay : marker.day;
    const index = dayIndex.get(plottedDay);
    if (index === undefined) {
      return [];
    }

    const { symbol, symbolRotate } = MARKER_SYMBOL_BY_SHAPE[marker.shape];
    const isLowAnchored = marker.anchor === "low";

    return [
      {
        name: marker.label,
        value: marker.tooltip,
        xAxis: String(plottedDay),
        yAxis: anchorsBeforeFirstCandle
          ? candlestickData[index][0]
          : isLowAnchored
            ? candlestickData[index][2]
            : candlestickData[index][3],
        symbol,
        symbolRotate,
        symbolOffset: isLowAnchored ? [0, 14] : [0, -14],
        itemStyle: {
          color: marker.fill,
          borderColor: marker.ring ?? marker.fill,
          borderWidth: marker.ring ? 2 : 0,
        },
      },
    ];
  });

  return data.length > 0
    ? {
        symbolSize: 16,
        label: {
          show: false,
        },
        tooltip: {
          formatter: (params) => {
            const value = (params as { value?: unknown }).value;
            return typeof value === "string" ? value : "";
          },
        },
        data,
      }
    : undefined;
}

function buildOptionOverlayMarkLines(
  viewModel: OperationalMarketViewModel,
  days: number[],
): CandlestickSeriesOption["markLine"] | undefined {
  const visibleDays = new Set(days);
  const strikeLines = viewModel.optionOverlays.strikes.map((strike) => ({
    name: strike.label,
    yAxis: strike.value,
    lineStyle: { color: strike.color, type: "dashed" as const, width: 1.5 },
    label: { formatter: strike.label, color: strike.color, position: "insideEndTop" as const },
  }));
  const expirationLines = viewModel.optionOverlays.expirations
    .filter((expiration) => visibleDays.has(expiration.day))
    .map((expiration) => ({
      name: expiration.label,
      xAxis: String(expiration.day),
      lineStyle: { color: CHART_EXPIRATION_LINE, type: "dashed" as const, width: 1.5 },
      label: { formatter: expiration.label, color: CHART_EXPIRATION_LINE, position: "insideEndTop" as const },
    }));

  const data = [...strikeLines, ...expirationLines];
  if (data.length === 0) {
    return undefined;
  }
  return { symbol: "none", data } as CandlestickSeriesOption["markLine"];
}

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function formatCandlePrice(value: number | undefined): string {
  return value === undefined ? "-" : formatCurrency(value);
}

function getOperationalMarketDays(viewModel: OperationalMarketViewModel): number[] {
  const days = new Set<number>();

  viewModel.candles.forEach((candle) => days.add(candle.day));
  viewModel.equity.forEach((point) => days.add(point.day));
  viewModel.result.forEach((point) => days.add(point.day));

  return [...days].sort((first, second) => first - second);
}

function alignByDay(series: Array<{ day: number; value: number }>, days: number[]): Array<number | null> {
  const valueByDay = new Map(series.map((point) => [point.day, Number(point.value.toFixed(2))]));

  return days.map((day) => valueByDay.get(day) ?? null);
}

function alignCandlesByDay(
  candles: OperationalMarketViewModel["candles"],
  days: number[],
): OperationalCandlestickPoint[] {
  const candleByDay = new Map(candles.map((candle) => [candle.day, candle.ohlc]));
  const nextCloseByDay = new Map<number, number>();
  let nextClose: number | undefined;

  for (let index = days.length - 1; index >= 0; index -= 1) {
    const candle = candleByDay.get(days[index]);

    if (candle) {
      nextClose = candle[1];
    }

    if (nextClose !== undefined) {
      nextCloseByDay.set(days[index], nextClose);
    }
  }

  let lastClose: number | undefined;

  return days.map((day) => {
    const candle = candleByDay.get(day);

    if (candle) {
      lastClose = candle[1];

      return candle;
    }

    const placeholder = lastClose ?? nextCloseByDay.get(day) ?? 0;

    return [placeholder, placeholder, placeholder, placeholder];
  });
}

function getDayFromClickValue(value: unknown, days: number[]): number | undefined {
  if (Array.isArray(value)) {
    const day = parseDay(value[0]);

    return day !== undefined && days.includes(day) ? day : undefined;
  }

  return undefined;
}

function parseDay(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }

  if (typeof value === "string" && value.trim() !== "") {
    const day = Number(value);

    return Number.isFinite(day) ? Math.trunc(day) : undefined;
  }

  return undefined;
}

function formatOperationalMarketTooltip(
  params: unknown,
  viewModel: OperationalMarketViewModel,
): string {
  const items = Array.isArray(params) ? params : [params];
  const day = items.reduce<number | undefined>((resolved, item) => {
    if (resolved !== undefined || typeof item !== "object" || item === null) return resolved;
    return "axisValue" in item ? parseDay((item as { axisValue?: unknown }).axisValue) : undefined;
  }, undefined);
  const candle = day === undefined ? undefined : viewModel.candles.find((item) => item.day === day);
  const header = day === undefined
    ? []
    : [
        `<strong>Dia ${day}${candle?.tradingDate ? ` · ${formatSyntheticTradingDate(candle.tradingDate)}` : ""}</strong>${candle?.tradingDate ? " <small>(data sintética)</small>" : ""}`,
      ];
  const details = items
    .flatMap((item) => {
      if (!isTooltipItem(item)) return [];

      if (item.seriesName === viewModel.selectedTicker) {
        if (!candle) return [];
        const [open, close, low, high] = candle.ohlc;
        return [
          `<strong>${viewModel.selectedTicker}</strong>`,
          `Abertura: ${formatCurrency(open)}`,
          `Máxima: ${formatCurrency(high)}`,
          `Mínima: ${formatCurrency(low)}`,
          `Fechamento: ${formatCurrency(close)}`,
        ];
      }

      const value = formatTooltipValue(item.value);
      return value === "" ? [] : [`${item.seriesName}: ${value}`];
    });

  return [...header, ...details].join("<br />");
}

function isTooltipItem(item: unknown): item is { seriesName: string; value: unknown } {
  return (
    typeof item === "object" &&
    item !== null &&
    "seriesName" in item &&
    typeof (item as { seriesName?: unknown }).seriesName === "string" &&
    "value" in item
  );
}

function formatTooltipValue(value: unknown): string {
  if (typeof value === "number") {
    return formatCurrency(value);
  }

  return "";
}

function formatDayAxisLabel(value: string, viewModel: OperationalMarketViewModel): string {
  const day = parseDay(value);
  const date = day === undefined
    ? undefined
    : viewModel.candles.find((candle) => candle.day === day)?.tradingDate;
  return date ? `${value}\n${formatSyntheticTradingDate(date).slice(0, 5)}` : value;
}
