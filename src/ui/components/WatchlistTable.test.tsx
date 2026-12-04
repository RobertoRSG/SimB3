import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { WatchlistTable } from "./WatchlistTable";

const rows = [
  { ticker: "PETR4", price: "32,10", changePercent: "+0,71%", positive: true, volume: "674,2K" },
  { ticker: "VALE3", price: "74,11", changePercent: "-1,31%", positive: false, volume: "510,8K" },
];

describe("WatchlistTable", () => {
  it("renders the dense header and one row per asset", () => {
    const markup = renderToStaticMarkup(
      <WatchlistTable rows={rows} selectedTicker="PETR4" onSelect={vi.fn()} />,
    );

    expect(markup).toContain('class="watchlist-table"');
    expect(markup).toContain("Ticker");
    expect(markup).toContain("Variacao");
    expect(markup).toContain("Volume");
    expect(markup).toContain("PETR4");
    expect(markup).toContain("VALE3");
    expect(markup).toContain("674,2K");
  });

  it("renders rows as buttons with the chevron affordance", () => {
    const markup = renderToStaticMarkup(
      <WatchlistTable rows={rows} selectedTicker="PETR4" onSelect={vi.fn()} />,
    );

    expect(markup).toContain("watchlist-row");
    expect(markup).toContain("›");
    expect(markup).toContain('aria-label="Selecionar VALE3"');
  });

  it("marks the selected ticker row", () => {
    const markup = renderToStaticMarkup(
      <WatchlistTable rows={rows} selectedTicker="VALE3" onSelect={vi.fn()} />,
    );

    expect(markup).toContain("watchlist-row is-selected");
  });

  it("colors positive and negative variations", () => {
    const markup = renderToStaticMarkup(
      <WatchlistTable rows={rows} selectedTicker="PETR4" onSelect={vi.fn()} />,
    );

    expect(markup).toContain("watchlist-change is-positive");
    expect(markup).toContain("watchlist-change is-negative");
  });
});
