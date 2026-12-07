import type { TickerRibbonItemViewModel } from "../tradingWidgetsViewModel";

export interface TickerRibbonProps {
  items: readonly TickerRibbonItemViewModel[];
}

export function TickerRibbon({ items }: TickerRibbonProps) {
  return (
    <div className="ticker-ribbon" role="list" aria-label="Fita de cotações sintéticas">
      {items.map((item) => (
        <div className="ticker-ribbon-item" role="listitem" key={item.ticker}>
          <strong>{item.ticker}</strong>
          <span className="ticker-ribbon-price">{item.price}</span>
          <span
            className={
              item.positive
                ? "ticker-ribbon-change is-positive"
                : "ticker-ribbon-change is-negative"
            }
          >
            {item.changePercent}
          </span>
        </div>
      ))}
    </div>
  );
}
