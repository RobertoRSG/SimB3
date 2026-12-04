import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CHART_RANGE_OPTIONS, ChartPanelChrome } from "./ChartPanelChrome";

describe("ChartPanelChrome", () => {
  it("renders the ticker, the range pills and the chart body", () => {
    const markup = renderToStaticMarkup(
      <ChartPanelChrome
        ticker="PETR4"
        selectedRange="all"
        onRangeChange={vi.fn()}
      >
        <div data-testid="chart-body">corpo</div>
      </ChartPanelChrome>,
    );

    expect(markup).toContain('class="chart-panel-chrome"');
    expect(markup).toContain("PETR4");
    expect(markup).toContain("30d");
    expect(markup).toContain("90d");
    expect(markup).toContain("180d");
    expect(markup).toContain("Tudo");
    expect(markup).toContain("corpo");
  });

  it("marks the active range pill", () => {
    const markup = renderToStaticMarkup(
      <ChartPanelChrome ticker="PETR4" selectedRange={30} onRangeChange={vi.fn()}>
        <div />
      </ChartPanelChrome>,
    );

    expect(markup).toMatch(/chart-range-pill is-active[^>]*>30d/);
  });

  it("exposes the approved day ranges", () => {
    expect(CHART_RANGE_OPTIONS.map((option) => option.value)).toEqual([30, 90, 180, "all"]);
  });

  it("renders the fullscreen toggle when a handler is provided", () => {
    const collapsed = renderToStaticMarkup(
      <ChartPanelChrome
        ticker="PETR4"
        selectedRange="all"
        onRangeChange={vi.fn()}
        isFullscreen={false}
        onToggleFullscreen={vi.fn()}
      >
        <div />
      </ChartPanelChrome>,
    );
    const expanded = renderToStaticMarkup(
      <ChartPanelChrome
        ticker="PETR4"
        selectedRange="all"
        onRangeChange={vi.fn()}
        isFullscreen
        onToggleFullscreen={vi.fn()}
      >
        <div />
      </ChartPanelChrome>,
    );
    const without = renderToStaticMarkup(
      <ChartPanelChrome ticker="PETR4" selectedRange="all" onRangeChange={vi.fn()}>
        <div />
      </ChartPanelChrome>,
    );

    expect(collapsed).toContain("chart-fullscreen-toggle");
    expect(collapsed).toContain("Tela cheia");
    expect(expanded).toContain("Sair da tela cheia");
    expect(without).not.toContain("chart-fullscreen-toggle");
  });
});
