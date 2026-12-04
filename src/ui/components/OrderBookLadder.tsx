import type { OrderBookLevelViewModel } from "../tradingWidgetsViewModel";

export interface OrderBookLadderProps {
  bids: readonly OrderBookLevelViewModel[];
  asks: readonly OrderBookLevelViewModel[];
  bidDepthPercent: number;
  askDepthPercent: number;
}

export function OrderBookLadder({
  bids,
  asks,
  bidDepthPercent,
  askDepthPercent,
}: OrderBookLadderProps) {
  const levelCount = Math.max(bids.length, asks.length);
  const levels = Array.from({ length: levelCount }, (_, index) => ({
    bid: bids[index] ?? null,
    ask: asks[index] ?? null,
  }));

  return (
    <section className="order-book-ladder" aria-label="Livro de ofertas sintetico">
      <div className="order-book-depth" aria-hidden="true">
        <div className="order-book-depth-bid">{bidDepthPercent}%</div>
        <div className="order-book-depth-ask">{askDepthPercent}%</div>
      </div>
      <div className="order-book-heading" aria-hidden="true">
        <span>Ofertas</span>
        <span>Qtd.</span>
        <span>Compra</span>
        <span>Venda</span>
        <span className="order-book-align-end">Qtd.</span>
      </div>
      {levels.map((level, index) => (
        <div className="order-book-row" key={index}>
          <span className="order-book-orders">{level.bid ? level.bid.orders : "—"}</span>
          <span className="order-book-quantity">{level.bid ? level.bid.quantity : "—"}</span>
          <span className="order-book-bid-price">{level.bid ? level.bid.price : "—"}</span>
          <span className="order-book-ask-price">{level.ask ? level.ask.price : "—"}</span>
          <span className="order-book-quantity order-book-align-end">
            {level.ask ? level.ask.quantity : "—"}
          </span>
        </div>
      ))}
    </section>
  );
}
