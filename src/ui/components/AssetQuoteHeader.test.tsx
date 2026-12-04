import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AssetQuoteHeader } from "./AssetQuoteHeader";

const baseProps = {
  ticker: "PETR4",
  name: "PETR4 sintetica",
  exchange: "B3 sintetica",
  price: "R$ 32,10",
  changePercent: "+0,71%",
  positive: true,
  dayLow: "31,40",
  dayHigh: "32,40",
  bestBid: "32,09",
  bestAsk: "32,11",
};

describe("AssetQuoteHeader", () => {
  it("links grouped quote and book values to the exact guide topic", () => {
    const markup = renderToStaticMarkup(
      <AssetQuoteHeader {...baseProps} onOpenGuideTopic={vi.fn()} />,
    );

    expect(markup).toContain("synthetic-book-volume");
  });

  it("renders identity, big mono price and signed change", () => {
    const markup = renderToStaticMarkup(<AssetQuoteHeader {...baseProps} />);

    expect(markup).toContain('class="asset-quote-header"');
    expect(markup).toContain("PETR4 sintetica");
    expect(markup).toContain("B3 sintetica");
    expect(markup).toContain("R$ 32,10");
    expect(markup).toContain("+0,71%");
  });

  it("shows the ticker initials avatar circle", () => {
    const markup = renderToStaticMarkup(<AssetQuoteHeader {...baseProps} />);

    expect(markup).toContain("asset-quote-avatar");
    expect(markup).toContain(">PE<");
  });

  it("renders the four day stats with labels", () => {
    const markup = renderToStaticMarkup(<AssetQuoteHeader {...baseProps} />);

    expect(markup).toContain("Minimo");
    expect(markup).toContain("Maximo");
    expect(markup).toContain("Melhor compra");
    expect(markup).toContain("Melhor venda");
    expect(markup).toContain("31,40");
    expect(markup).toContain("32,11");
  });

  it("marks the change tone", () => {
    const positiveMarkup = renderToStaticMarkup(<AssetQuoteHeader {...baseProps} />);
    const negativeMarkup = renderToStaticMarkup(
      <AssetQuoteHeader {...baseProps} positive={false} changePercent="-0,71%" />,
    );

    expect(positiveMarkup).toContain("asset-quote-change is-positive");
    expect(negativeMarkup).toContain("asset-quote-change is-negative");
  });
});
