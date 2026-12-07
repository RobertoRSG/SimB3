import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OrderBookLadder } from "./OrderBookLadder";

const baseProps = {
  bids: [
    { orders: 13, quantity: "2,8K", price: "74,11" },
    { orders: 3, quantity: "2,2K", price: "74,10" },
  ],
  asks: [
    { orders: 8, quantity: "4,1K", price: "74,12" },
    { orders: 8, quantity: "4,8K", price: "74,13" },
  ],
  bidDepthPercent: 57,
  askDepthPercent: 43,
};

describe("OrderBookLadder", () => {
  it("renders the depth bar with both percentages", () => {
    const markup = renderToStaticMarkup(<OrderBookLadder {...baseProps} />);

    expect(markup).toContain('class="order-book-ladder"');
    expect(markup).toContain("57%");
    expect(markup).toContain("43%");
    expect(markup).toContain("order-book-depth-bid");
    expect(markup).toContain("order-book-depth-ask");
  });

  it("renders the mirrored header and rows in book order", () => {
    const markup = renderToStaticMarkup(<OrderBookLadder {...baseProps} />);

    expect(markup).toContain("Ofertas");
    expect(markup).toContain("Compra");
    expect(markup).toContain("Venda");
    expect(markup).toContain("74,11");
    expect(markup).toContain("74,12");
    expect(markup.indexOf("74,11")).toBeLessThan(markup.indexOf("74,12"));
  });

  it("fills missing ask levels with a placeholder dash", () => {
    const markup = renderToStaticMarkup(
      <OrderBookLadder {...baseProps} asks={[baseProps.asks[0]]} />,
    );

    expect(markup).toContain("—");
  });

  it("labels the ladder as a synthetic book", () => {
    const markup = renderToStaticMarkup(<OrderBookLadder {...baseProps} />);

    expect(markup).toContain('aria-label="Livro de ofertas sintético"');
  });
});
