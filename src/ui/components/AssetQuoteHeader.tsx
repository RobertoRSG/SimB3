import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export interface AssetQuoteHeaderProps {
  ticker: string;
  name: string;
  exchange: string;
  price: string;
  changePercent: string;
  positive: boolean;
  dayLow: string;
  dayHigh: string;
  bestBid: string;
  bestAsk: string;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function AssetQuoteHeader({
  ticker,
  name,
  exchange,
  price,
  changePercent,
  positive,
  dayLow,
  dayHigh,
  bestBid,
  bestAsk,
  onOpenGuideTopic,
}: AssetQuoteHeaderProps) {
  return (
    <div className="asset-quote-header">
      <div className="asset-quote-identity">
        <div className="asset-quote-avatar" aria-hidden="true">
          {ticker.slice(0, 2)}
        </div>
        <div className="asset-quote-names">
          <strong>{ticker}</strong>
          <span>
            {name} · {exchange}
          </span>
        </div>
        <div className="asset-quote-pricing">
          <span className="asset-quote-price">{price}</span>
          <span
            className={
              positive ? "asset-quote-change is-positive" : "asset-quote-change is-negative"
            }
          >
            {changePercent}
          </span>
        </div>
      </div>
      <dl className="asset-quote-stats">
        <div>
          <dt>Minimo</dt>
          <dd>{dayLow}</dd>
        </div>
        <div>
          <dt>Maximo</dt>
          <dd>{dayHigh}</dd>
        </div>
        <div>
          <dt>Melhor compra</dt>
          <dd className="is-positive">{bestBid}</dd>
        </div>
        <div>
          <dt>Melhor venda</dt>
          <dd className="is-negative">{bestAsk}</dd>
        </div>
      </dl>
      {onOpenGuideTopic ? (
        <GuideTopicLink topicId="synthetic-book-volume" onOpen={onOpenGuideTopic}>
          Entenda cotacao e livro sinteticos
        </GuideTopicLink>
      ) : null}
    </div>
  );
}
