/**
 * Tema escuro compartilhado dos graficos ECharts (terminal de home broker).
 * Os valores espelham os design tokens de `src/styles.css`; o canvas do ECharts
 * nao le CSS custom properties, entao os hex ficam centralizados aqui.
 */

import { formatAxisNumber } from "./formatters";

export const CHART_ACCENT = "#8b93f8";
export const CHART_POSITIVE = "#22c55e";
export const CHART_NEGATIVE = "#ef4444";
export const CHART_CALL_BLUE = "#38bdf8";
export const CHART_PUT_ORANGE = "#fb923c";
export const CHART_WARN = "#eab308";
export const CHART_TEXT = "#8b96a8";
export const CHART_TEXT_STRONG = "#eef1f6";
export const CHART_GRID_LINE = "#232933";
export const CHART_AXIS_LINE = "#303947";
export const CHART_TOOLTIP_BG = "#1c2129";
export const CHART_TOOLTIP_BORDER = "#303947";

/** Cores semanticas da leitura de risco no canvas. */
export const CHART_RISK_ATTENTION = CHART_WARN;
export const CHART_RISK_SEVERE = CHART_PUT_ORANGE;
export const CHART_RISK_CRITICAL = CHART_NEGATIVE;
export const CHART_RISK_MEDIAN = CHART_ACCENT;

/** Paleta padrao de series em fundo escuro. */
export const CHART_SERIES_PALETTE = [
  CHART_ACCENT,
  CHART_POSITIVE,
  CHART_PUT_ORANGE,
  CHART_CALL_BLUE,
  CHART_WARN,
  CHART_TEXT,
];

/** Estilos base de eixo para fundo escuro; espalhar em cada xAxis/yAxis. */
export const CHART_AXIS_DEFAULTS = {
  axisLabel: { color: CHART_TEXT },
  nameTextStyle: { color: CHART_TEXT },
  axisLine: { lineStyle: { color: CHART_AXIS_LINE } },
  splitLine: { lineStyle: { color: CHART_GRID_LINE } },
} as const;

/**
 * Eixo numérico (type "value") sem formatter próprio: números em pt-BR
 * ("60.000" em vez de "60,000"). Não usar em eixos de categoria.
 */
export const CHART_VALUE_AXIS_DEFAULTS = {
  ...CHART_AXIS_DEFAULTS,
  axisLabel: { color: CHART_TEXT, formatter: (value: number) => formatAxisNumber(value) },
} as const;

/** Estilo base de tooltip para fundo escuro; espalhar no tooltip da option. */
export const CHART_TOOLTIP_DEFAULTS = {
  backgroundColor: CHART_TOOLTIP_BG,
  borderColor: CHART_TOOLTIP_BORDER,
  textStyle: { color: CHART_TEXT_STRONG },
} as const;

/** Estilo base de legenda para fundo escuro; espalhar na legend da option. */
export const CHART_LEGEND_DEFAULTS = {
  textStyle: { color: CHART_TEXT },
} as const;

/** Cores dos marcadores e linhas de opcao no grafico operacional. */
export const CHART_MARKER_BUY = CHART_POSITIVE;
export const CHART_MARKER_SELL = CHART_NEGATIVE;
export const CHART_MARKER_EXERCISE_FILL = "rgba(234, 179, 8, 0.12)";
export const CHART_MARKER_EXERCISE_RING = CHART_WARN;
export const CHART_MARKER_EXPIRED_RING = "#4a5563";
export const CHART_MARKER_NEUTRAL_FILL = "rgba(139, 147, 248, 0.14)";
export const CHART_MARKER_NEUTRAL_RING = CHART_ACCENT;
export const CHART_EXPIRATION_LINE = CHART_WARN;
