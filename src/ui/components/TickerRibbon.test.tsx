import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TickerRibbon } from "./TickerRibbon";

const items = [
  { ticker: "PETR4", price: "32,10", changePercent: "+0,71%", positive: true },
  { ticker: "VALE3", price: "74,11", changePercent: "-1,31%", positive: false },
];

describe("TickerRibbon", () => {
  it("renders one dense mono item per ticker with signed change", () => {
    const markup = renderToStaticMarkup(<TickerRibbon items={items} />);

    expect(markup).toContain('class="ticker-ribbon"');
    expect(markup).toContain("PETR4");
    expect(markup).toContain("32,10");
    expect(markup).toContain("+0,71%");
    expect(markup).toContain("VALE3");
  });

  it("marks positive and negative variations with tone classes", () => {
    const markup = renderToStaticMarkup(<TickerRibbon items={items} />);

    expect(markup).toContain("ticker-ribbon-change is-positive");
    expect(markup).toContain("ticker-ribbon-change is-negative");
  });

  it("labels the strip as synthetic quotes for accessibility", () => {
    const markup = renderToStaticMarkup(<TickerRibbon items={items} />);

    expect(markup).toContain('aria-label="Fita de cotações sintéticas"');
  });
});
