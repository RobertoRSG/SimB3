import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { OperationalMarketViewModel } from "../operationalMarketViewModel";
import {
  buildOperationalMarketChartOption,
  getOperationalMarketClickedDay,
  OperationalMarketChart,
} from "./OperationalMarketChart";

function getSingleCssRule(source: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = [...source.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "gs"))];
  expect(matches).toHaveLength(1);
  return matches[0]![1]!;
}

const viewModel: OperationalMarketViewModel = {
  selectedTicker: "PETR4",
  selectedDay: 2,
  currentDay: 3,
  isHistorical: true,
  availableTickers: ["PETR4", "VALE3"],
  candles: [
    { day: 1, ohlc: [31, 32, 30.5, 32.5], volatilityAnnual: 0.24, tradingDate: "2026-08-28" },
    { day: 2, ohlc: [32, 33, 31.5, 33.5], volatilityAnnual: 0.25, tradingDate: "2026-08-31" },
  ],
  equity: [
    { day: 1, value: 10000 },
    { day: 2, value: 10150 },
  ],
  result: [
    { day: 1, value: 0 },
    { day: 2, value: 150 },
  ],
  markers: [],
  selectedCandle: {
    id: "segment-1:PETR4:2",
    segmentId: "segment-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    ticker: "PETR4",
    day: 2,
    open: 32,
    close: 33,
    low: 31.5,
    high: 33.5,
    effectiveVolatilityAnnual: 0.25,
  },
  selectedTradingDate: "2026-08-31",
  optionOverlays: { strikes: [], expirations: [] },
};

function getSeries(option: ReturnType<typeof buildOperationalMarketChartOption>) {
  return Array.isArray(option.series) ? option.series : [option.series];
}

describe("buildOperationalMarketChartOption", () => {
  it("builds two axes and three operational chart series", () => {
    const option = buildOperationalMarketChartOption(viewModel);
    const series = getSeries(option);

    expect(Array.isArray(option.xAxis) ? option.xAxis : [option.xAxis]).toHaveLength(2);
    expect(Array.isArray(option.yAxis) ? option.yAxis : [option.yAxis]).toHaveLength(2);
    expect(series).toHaveLength(3);
    expect(series.map((item) => item?.name)).toEqual(["PETR4", "Patrimônio", "Resultado"]);
    expect(series.map((item) => item?.type)).toEqual(["candlestick", "line", "line"]);
    expect(series[0]?.data).toEqual([
      [31, 32, 30.5, 32.5],
      [32, 33, 31.5, 33.5],
    ]);
  });

  it("uses one shared day domain and aligns account lines with gaps", () => {
    const option = buildOperationalMarketChartOption({
      ...viewModel,
      candles: [
        { day: 1, ohlc: [31, 32, 30.5, 32.5], volatilityAnnual: 0.24 },
        { day: 3, ohlc: [33, 34, 32.5, 34.5], volatilityAnnual: 0.26 },
      ],
      equity: [
        { day: 1, value: 10000 },
        { day: 3, value: 10200 },
      ],
      result: [
        { day: 2, value: -25 },
        { day: 3, value: 200 },
      ],
    });
    const axes = (Array.isArray(option.xAxis) ? option.xAxis : [option.xAxis]) as Array<{
      data?: string[];
    }>;
    const series = getSeries(option);

    expect(axes[0]?.data).toEqual(["1", "2", "3"]);
    expect(axes[1]?.data).toEqual(["1", "2", "3"]);
    expect(series[1]?.data).toEqual([10000, null, 10200]);
    expect(series[2]?.data).toEqual([null, -25, 200]);
  });

  it("keeps candlestick data numeric when account series has a day without OHLC", () => {
    const option = buildOperationalMarketChartOption({
      ...viewModel,
      candles: [
        { day: 1, ohlc: [31, 32, 30.5, 32.5], volatilityAnnual: 0.24 },
        { day: 3, ohlc: [33, 34, 32.5, 34.5], volatilityAnnual: 0.26 },
      ],
      equity: [
        { day: 1, value: 10000 },
        { day: 2, value: 10075 },
        { day: 3, value: 10200 },
      ],
      result: [
        { day: 1, value: 0 },
        { day: 2, value: 75 },
        { day: 3, value: 200 },
      ],
    });
    const series = getSeries(option);
    const candlestickData = series[0]?.data as Array<unknown>;

    expect(candlestickData).not.toContain(null);
    expect(candlestickData).toEqual([
      [31, 32, 30.5, 32.5],
      [32, 32, 32, 32],
      [33, 34, 32.5, 34.5],
    ]);
    candlestickData.forEach((point) => {
      expect(Array.isArray(point)).toBe(true);
      expect((point as unknown[]).every((value) => typeof value === "number" && Number.isFinite(value))).toBe(
        true,
      );
    });
  });

  it("uses Brazilian market colors for candlestick direction", () => {
    const option = buildOperationalMarketChartOption(viewModel);
    const series = getSeries(option);
    const candlestick = series[0] as {
      itemStyle?: {
        color?: string;
        borderColor?: string;
        color0?: string;
        borderColor0?: string;
      };
    };

    expect(candlestick.itemStyle).toEqual({
      color: "#22c55e",
      borderColor: "#22c55e",
      color0: "#ef4444",
      borderColor0: "#ef4444",
    });
  });

  it("maps operational markers by day and anchors a day-zero purchase to the first candle", () => {
    const option = buildOperationalMarketChartOption({
      ...viewModel,
      markers: [
        {
          id: "day-zero-order",
          day: 0,
          shape: "triangle",
          fill: "#22c55e",
          ring: null,
          anchor: "low",
          label: "Compra no dia zero",
          tooltip: "Dia 0 — Compra executada antes do primeiro candle.",
          kind: "order_executed",
        },
        {
          id: "order",
          day: 1,
          shape: "triangle",
          fill: "#22c55e",
          ring: null,
          anchor: "low",
          label: "Ordem executada",
          tooltip: "Dia 1 — Ordem executada.",
          kind: "order_executed",
        },
        {
          id: "scenario",
          day: 2,
          shape: "pin",
          fill: "rgba(139, 147, 248, 0.14)",
          ring: "#8b93f8",
          anchor: "high",
          label: "Cenário alterado",
          tooltip: "Dia 2 — Cenário alterado.",
          kind: "scenario_changed",
        },
        {
          id: "limit-fill",
          day: 2,
          shape: "triangle",
          fill: "#22c55e",
          ring: null,
          anchor: "low",
          label: "Compra limitada executada",
          tooltip: "Dia 2 — Compra limitada executada.",
          kind: "limit_order_filled",
        },
        {
          id: "outside-domain",
          day: 9,
          shape: "pin",
          fill: "rgba(139, 147, 248, 0.14)",
          ring: "#8b93f8",
          anchor: "high",
          label: "Ignorar fora do dominio",
          tooltip: "Dia 9 — Ignorar fora do dominio.",
          kind: "checkpoint_created",
        },
      ],
    });
    const series = getSeries(option);
    const candlestick = series[0] as {
      markPoint?: { data?: Array<{ name?: string; xAxis?: string; yAxis?: number | string }> };
    };

    expect(candlestick.markPoint?.data).toEqual([
      expect.objectContaining({ name: "Compra no dia zero", xAxis: "1" }),
      expect.objectContaining({ name: "Ordem executada", xAxis: "1" }),
      expect.objectContaining({ name: "Cenário alterado", xAxis: "2" }),
      expect.objectContaining({ name: "Compra limitada executada", xAxis: "2" }),
    ]);
    expect(candlestick.markPoint?.data).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: "Ignorar fora do dominio" })]),
    );
  });

  it("enables crosshair, linked zoom and an exact date/OHLC tooltip", () => {
    const option = buildOperationalMarketChartOption(viewModel);

    expect(option.dataZoom).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ xAxisIndex: [0, 1] }),
      ]),
    );
    expect(option.axisPointer).toEqual(expect.objectContaining({ link: [{ xAxisIndex: "all" }] }));
    const tooltip = Array.isArray(option.tooltip) ? option.tooltip[0] : option.tooltip;

    expect(typeof tooltip?.formatter).toBe("function");

    const formatter = tooltip?.formatter as (params: unknown) => string;

    const text = formatter([
      { seriesName: "PETR4", value: [32, 33, 31.5, 33.5], axisValue: "2" },
      { seriesName: "Patrimônio", value: 10000, axisValue: "2" },
      { seriesName: "Resultado", value: 150, axisValue: "2" },
    ]);

    expect(tooltip).toEqual(
      expect.objectContaining({
        triggerOn: "mousemove|click",
        confine: true,
        axisPointer: expect.objectContaining({ type: "cross" }),
      }),
    );
    expect(text).toContain("Dia 2 · 31/08/2026");
    expect(text).toContain("data sintética");
    expect(text.indexOf("Abertura")).toBeLessThan(text.indexOf("Máxima"));
    expect(text.indexOf("Máxima")).toBeLessThan(text.indexOf("Mínima"));
    expect(text.indexOf("Mínima")).toBeLessThan(text.indexOf("Fechamento"));
    expect(text).toContain("Abertura: R$ 32,00");
    expect(text).toContain("Máxima: R$ 33,50");
    expect(text).toContain("Mínima: R$ 31,50");
    expect(text).toContain("Fechamento: R$ 33,00");
    expect(text).toContain("Patrimônio: R$ 10.000,00");
  });

  it("uses a larger market grid and subtler account grid for cockpit readability", () => {
    const option = buildOperationalMarketChartOption(viewModel);
    const grids = Array.isArray(option.grid) ? option.grid : [option.grid];
    const axes = Array.isArray(option.yAxis) ? option.yAxis : [option.yAxis];

    expect(grids[0]).toEqual(expect.objectContaining({ left: 56, right: 42, top: 48, bottom: "42%" }));
    expect(grids[1]).toEqual(expect.objectContaining({ left: 56, right: 42, top: "65%", bottom: 70 }));
    expect(axes[0]).toEqual(expect.objectContaining({ name: "Ativo" }));
    expect(axes[1]).toEqual(expect.objectContaining({ name: "Conta" }));
  });

  // issue #4
  it("keeps the axis names and tick labels of both panels from colliding", () => {
    const option = buildOperationalMarketChartOption(viewModel);
    const xAxes = option.xAxis as Array<Record<string, unknown>>;
    const yAxes = option.yAxis as Array<Record<string, unknown>>;

    // Os nomes ficam acima do eixo e crescem para a direita; os ticks ficam à esquerda dele.
    for (const axis of yAxes) {
      expect(axis).toEqual(
        expect.objectContaining({
          nameLocation: "end",
          nameGap: 8,
          nameTextStyle: expect.objectContaining({ align: "left", verticalAlign: "bottom" }),
        }),
      );
    }
    expect(yAxes[1]).toEqual(expect.objectContaining({ splitNumber: 2 }));

    // Só o eixo inferior escreve os dias, para nada invadir o espaço entre os painéis.
    expect(xAxes[0]?.name).toBeUndefined();
    expect(xAxes[0]?.axisLabel).toEqual({ show: false });
    expect(xAxes[1]?.name).toBe("Dia");
    // Resultado negativo não pode levar os dias para o meio do painel da conta.
    expect(xAxes[1]?.axisLine).toEqual(expect.objectContaining({ onZero: false }));
  });
});

describe("marcadores e overlays de opção", () => {
  const overlayViewModel: OperationalMarketViewModel = {
    ...viewModel,
    candles: [
      { day: 1, ohlc: [30, 31, 29, 32], volatilityAnnual: 0.24 },
      { day: 2, ohlc: [31, 33, 30, 34], volatilityAnnual: 0.25 },
    ],
    equity: [
      { day: 1, value: 10000 },
      { day: 2, value: 10150 },
    ],
    result: [
      { day: 1, value: 0 },
      { day: 2, value: 150 },
    ],
    markers: [
      {
        id: "stock-buy",
        day: 1,
        shape: "triangle",
        fill: "#22c55e",
        ring: null,
        anchor: "low",
        label: "Compra de ação",
        tooltip: "Dia 1 — Compra de 100 PETR4 a R$ 30,00.",
        kind: "order_executed",
      },
      {
        id: "call-sell",
        day: 2,
        shape: "diamond",
        fill: "#ef4444",
        ring: "#38bdf8",
        anchor: "high",
        label: "Venda de call",
        tooltip: "Dia 2 — Venda de 1 PETR4-C-33 a R$ 2,00.",
        kind: "order_executed",
      },
    ],
    optionOverlays: {
      strikes: [{ id: "pos", value: 33, label: "PETR4-C-33 · R$ 33,00", color: "#38bdf8" }],
      expirations: [{ day: 2, label: "Venc. dia 2" }],
    },
  };

  type MarkPointDatum = {
    symbol?: string;
    symbolRotate?: number;
    xAxis?: string;
    yAxis?: number | string;
    itemStyle?: { color?: string; borderColor?: string; borderWidth?: number };
  };
  type MarkLineDatum = {
    xAxis?: string;
    yAxis?: number;
    lineStyle?: { color?: string };
  };
  type CandlestickSeriesLike = {
    markPoint?: { symbolSize?: number; label?: { show?: boolean }; data?: MarkPointDatum[] };
    markLine?: { data?: MarkLineDatum[] };
  };

  it("renders each marker as its own typed symbol with tooltip payload and no inline label", () => {
    const option = buildOperationalMarketChartOption(overlayViewModel);
    const series = getSeries(option);
    const candlestick = series[0] as CandlestickSeriesLike;

    expect(candlestick.markPoint?.symbolSize).toBe(16);
    expect(candlestick.markPoint?.label?.show).toBe(false);
    expect(candlestick.markPoint?.data).toHaveLength(2);
    expect(candlestick.markPoint?.data?.[0]).toEqual(
      expect.objectContaining({
        symbol: "triangle",
        symbolRotate: 0,
        xAxis: "1",
        yAxis: 29,
        itemStyle: expect.objectContaining({ color: "#22c55e" }),
      }),
    );
    expect(candlestick.markPoint?.data?.[1]).toEqual(
      expect.objectContaining({
        symbol: "diamond",
        xAxis: "2",
        yAxis: 34,
        itemStyle: expect.objectContaining({ color: "#ef4444", borderColor: "#38bdf8" }),
      }),
    );
  });

  it("draws strike and expiration mark lines from the option overlay view model", () => {
    const option = buildOperationalMarketChartOption(overlayViewModel);
    const series = getSeries(option);
    const candlestick = series[0] as CandlestickSeriesLike;

    expect(candlestick.markLine?.data).toHaveLength(2);
    expect(candlestick.markLine?.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ yAxis: 33, lineStyle: expect.objectContaining({ color: "#38bdf8" }) }),
        expect.objectContaining({ xAxis: "2", lineStyle: expect.objectContaining({ color: "#eab308" }) }),
      ]),
    );
  });

  it("omits markLine entirely when there are no strikes or expirations", () => {
    const option = buildOperationalMarketChartOption({
      ...overlayViewModel,
      optionOverlays: { strikes: [], expirations: [] },
    });
    const series = getSeries(option);
    const candlestick = series[0] as CandlestickSeriesLike;

    expect(candlestick.markLine).toBeUndefined();
  });

  it("does not draw an expiration line for a day outside the revealed candle domain", () => {
    const option = buildOperationalMarketChartOption({
      ...overlayViewModel,
      optionOverlays: {
        strikes: overlayViewModel.optionOverlays.strikes,
        expirations: [{ day: 99, label: "Venc. dia 99" }],
      },
    });
    const series = getSeries(option);
    const candlestick = series[0] as CandlestickSeriesLike;

    expect(candlestick.markLine?.data).toHaveLength(1);
    expect(candlestick.markLine?.data).toEqual([expect.objectContaining({ yAxis: 33 })]);
  });
});

describe("getOperationalMarketClickedDay", () => {
  it("returns the candle day for a valid series click", () => {
    expect(getOperationalMarketClickedDay({ componentType: "series", dataIndex: 1 }, viewModel)).toBe(
      2,
    );
  });

  it("ignores non-series clicks and invalid indexes", () => {
    expect(getOperationalMarketClickedDay({ componentType: "grid", dataIndex: 1 }, viewModel)).toBeUndefined();
    expect(getOperationalMarketClickedDay({ componentType: "series", dataIndex: 9 }, viewModel)).toBeUndefined();
  });

  it("returns the clicked day for line series even when candles have gaps", () => {
    const sparseViewModel: OperationalMarketViewModel = {
      ...viewModel,
      candles: [
        { day: 1, ohlc: [31, 32, 30.5, 32.5], volatilityAnnual: 0.24 },
        { day: 3, ohlc: [33, 34, 32.5, 34.5], volatilityAnnual: 0.26 },
      ],
      equity: [
        { day: 1, value: 10000 },
        { day: 3, value: 10200 },
      ],
      result: [
        { day: 2, value: -25 },
        { day: 3, value: 200 },
      ],
    };

    expect(
      getOperationalMarketClickedDay(
        { componentType: "series", seriesType: "line", dataIndex: 1 },
        sparseViewModel,
      ),
    ).toBe(2);
    expect(
      getOperationalMarketClickedDay(
        { componentType: "series", seriesType: "line", dataIndex: 0, value: ["3", 10200] },
        sparseViewModel,
      ),
    ).toBe(3);
  });
});

describe("OperationalMarketChart", () => {
  it("renders ticker selector, OHLC summary, sync action and chart container", () => {
    const markup = renderToStaticMarkup(
      <OperationalMarketChart
        viewModel={viewModel}
        followsOrderTicket={false}
        onTickerChange={vi.fn()}
        onDaySelect={vi.fn()}
        onSyncWithOrderTicket={vi.fn()}
        onResumeFromDay={vi.fn()}
      />,
    );

    expect(markup).toContain("Gráfico operacional");
    expect(markup).toContain("aria-label=\"Ticker\"");
    expect(markup).toContain("<option value=\"PETR4\" selected=\"\">PETR4</option>");
    expect(markup).toContain("Sincronizar ticket");
    expect(markup).toContain("Abertura");
    expect(markup).toContain("Máxima");
    expect(markup).toContain("Mínima");
    expect(markup).toContain("Fechamento");
    expect(markup).toContain("Variação");
    expect(markup).toContain("Data sintética");
    expect(markup).toContain("31/08/2026");
    expect(markup).toContain("Passe o cursor ou toque em um candle");
    expect(markup).toContain("class=\"operational-market-instrument-bar\"");
    expect(markup).toContain("class=\"operational-market-toolbar\"");
    expect(markup).toContain("class=\"operational-market-chart\"");
    expect(markup).toContain("data-testid=\"operational-market-chart\"");
    expect(markup).toContain("role=\"img\"");
    expect(markup).toContain("aria-label=\"Gráfico operacional de PETR4 com candles e consulta de abertura, máxima, mínima, fechamento e data sintética.\"");
  });

  it("shows an empty chart state before confirmed candles exist", () => {
    const markup = renderToStaticMarkup(
      <OperationalMarketChart
        viewModel={{
          ...viewModel,
          selectedTicker: "VALE3",
          availableTickers: ["PETR4", "VALE3"],
          candles: [],
          equity: [],
          result: [],
          selectedCandle: null,
        }}
        followsOrderTicket={true}
        onTickerChange={vi.fn()}
        onDaySelect={vi.fn()}
        onSyncWithOrderTicket={vi.fn()}
        onResumeFromDay={vi.fn()}
      />,
    );

    expect(markup).toContain("data-testid=\"operational-market-empty-state\"");
    expect(markup).toContain("Gere e revele um segmento para preencher o mercado.");
    expect(markup).toContain("<option value=\"PETR4\">PETR4</option>");
    expect(markup).toContain("<option value=\"VALE3\" selected=\"\">VALE3</option>");
  });

  it("can disable ticker selection without changing the default consumer contract", () => {
    const restrictedMarkup = renderToStaticMarkup(
      <OperationalMarketChart
        viewModel={viewModel}
        followsOrderTicket
        isTickerSelectionDisabled
        onTickerChange={vi.fn()}
        onDaySelect={vi.fn()}
        onSyncWithOrderTicket={vi.fn()}
        onResumeFromDay={vi.fn()}
      />,
    );
    const defaultMarkup = renderToStaticMarkup(
      <OperationalMarketChart
        viewModel={viewModel}
        followsOrderTicket
        onTickerChange={vi.fn()}
        onDaySelect={vi.fn()}
        onSyncWithOrderTicket={vi.fn()}
        onResumeFromDay={vi.fn()}
      />,
    );

    expect(restrictedMarkup).toContain('<select aria-label="Ticker" disabled="">');
    expect(defaultMarkup).toContain('<select aria-label="Ticker">');
  });

  it("seeds the App market view model from the asset catalog", () => {
    const appSource = readFileSync(new URL("../../App.tsx", import.meta.url), "utf8");
    const viewModelStart = appSource.indexOf("const operationalMarketViewModel =");
    const nextMemoStart = appSource.indexOf("const checkpointSummaries =", viewModelStart);

    expect(viewModelStart).toBeGreaterThanOrEqual(0);
    expect(nextMemoStart).toBeGreaterThan(viewModelStart);
    expect(appSource.slice(viewModelStart, nextMemoStart)).toContain(
      "catalogTickers: ASSET_CATALOG.map((asset) => asset.ticker)",
    );
  });

  it("shows resume action only when the selected day is historical", () => {
    const historicalMarkup = renderToStaticMarkup(
      <OperationalMarketChart
        viewModel={viewModel}
        followsOrderTicket={false}
        onTickerChange={vi.fn()}
        onDaySelect={vi.fn()}
        onSyncWithOrderTicket={vi.fn()}
        onResumeFromDay={vi.fn()}
      />,
    );

    expect(historicalMarkup).toContain("Retomar deste dia");
    expect(historicalMarkup).toContain('class="operational-market-resume-action"');
    expect(historicalMarkup).toContain('class="operational-market-resume-button"');
    expect(historicalMarkup).toContain(
      'aria-label="Retomar deste dia — retomar simulação a partir do dia selecionado"',
    );

    const stylesSource = readFileSync(new URL("../../styles.css", import.meta.url), "utf8");
    const actionRule = getSingleCssRule(stylesSource, ".operational-market-resume-action");
    const buttonRule = getSingleCssRule(stylesSource, ".operational-market-resume-button");
    const helperRule = getSingleCssRule(stylesSource, ".operational-market-resume-action span");

    expect(actionRule).toContain("align-items: center;");
    expect(actionRule).toContain("display: flex;");
    expect(buttonRule).toContain("width: fit-content;");
    expect(helperRule).toContain("color: var(--v2-station-muted, var(--text-secondary));");

    const currentMarkup = renderToStaticMarkup(
      <OperationalMarketChart
        viewModel={{ ...viewModel, isHistorical: false }}
        followsOrderTicket={false}
        onTickerChange={vi.fn()}
        onDaySelect={vi.fn()}
        onSyncWithOrderTicket={vi.fn()}
        onResumeFromDay={vi.fn()}
      />,
    );

    expect(currentMarkup).not.toContain("Retomar deste dia");
  });

  it("writes both value axes in pt-BR number format", () => {
    const option = buildOperationalMarketChartOption(viewModel);
    const yAxes = option.yAxis as Array<{ axisLabel?: { formatter?: (value: number) => string } }>;

    for (const axis of yAxes) {
      expect(axis.axisLabel?.formatter?.(60000)).toBe("60.000");
      expect(axis.axisLabel?.formatter?.(37.5)).toBe("37,5");
    }
  });
});
