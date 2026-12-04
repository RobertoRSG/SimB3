import type { WatchlistRowViewModel } from "../tradingWidgetsViewModel";

export interface WatchlistTableProps {
  rows: readonly WatchlistRowViewModel[];
  selectedTicker: string;
  onSelect: (ticker: string) => void;
}

export function WatchlistTable({ rows, selectedTicker, onSelect }: WatchlistTableProps) {
  return (
    <section className="watchlist-table" aria-label="Grade de ativos sinteticos">
      <div className="watchlist-heading" aria-hidden="true">
        <span>Ticker</span>
        <span>Preco</span>
        <span>Variacao</span>
        <span>Volume</span>
        <span />
      </div>
      {rows.map((row) => (
        <button
          type="button"
          key={row.ticker}
          className={
            row.ticker === selectedTicker ? "watchlist-row is-selected" : "watchlist-row"
          }
          aria-label={`Selecionar ${row.ticker}`}
          aria-pressed={row.ticker === selectedTicker}
          onClick={() => onSelect(row.ticker)}
        >
          <strong>{row.ticker}</strong>
          <span className="watchlist-price">{row.price}</span>
          <span
            className={
              row.positive ? "watchlist-change is-positive" : "watchlist-change is-negative"
            }
          >
            {row.changePercent}
          </span>
          <span className="watchlist-volume">{row.volume}</span>
          <span className="watchlist-chevron" aria-hidden="true">
            ›
          </span>
        </button>
      ))}
    </section>
  );
}
