import type { ReactNode } from "react";

export type ChartRangeValue = 30 | 90 | 180 | "all";

export const CHART_RANGE_OPTIONS: ReadonlyArray<{ value: ChartRangeValue; label: string }> = [
  { value: 30, label: "30d" },
  { value: 90, label: "90d" },
  { value: 180, label: "180d" },
  { value: "all", label: "Tudo" },
];

export interface ChartPanelChromeProps {
  ticker: string;
  selectedRange: ChartRangeValue;
  onRangeChange: (range: ChartRangeValue) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  children: ReactNode;
}

export function ChartPanelChrome({
  ticker,
  selectedRange,
  onRangeChange,
  isFullscreen = false,
  onToggleFullscreen,
  children,
}: ChartPanelChromeProps) {
  return (
    <div className="chart-panel-chrome">
      <div className="chart-panel-chrome-header">
        <strong className="chart-panel-ticker">{ticker}</strong>
        <div className="chart-range-pills" role="group" aria-label="Janela de dias do gráfico">
          {CHART_RANGE_OPTIONS.map((option) => (
            <button
              type="button"
              key={option.label}
              className={
                option.value === selectedRange
                  ? "chart-range-pill is-active"
                  : "chart-range-pill"
              }
              aria-pressed={option.value === selectedRange}
              onClick={() => onRangeChange(option.value)}
            >
              {option.label}
            </button>
          ))}
          {onToggleFullscreen ? (
            <button
              type="button"
              className="chart-fullscreen-toggle"
              aria-pressed={isFullscreen}
              onClick={onToggleFullscreen}
            >
              {isFullscreen ? "Sair da tela cheia" : "Tela cheia"}
            </button>
          ) : null}
        </div>
      </div>
      <div className="chart-panel-chrome-body">{children}</div>
    </div>
  );
}
