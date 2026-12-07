import type { Portfolio } from "../../domain/types";
import { calculateInitialCost, calculatePortfolioPayoff } from "../../pricing/portfolio";
import { formatCurrency } from "../formatters";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface SummaryPanelProps {
  portfolio: Portfolio;
  currentPrice: number;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function SummaryPanel({ portfolio, currentPrice, onOpenGuideTopic }: SummaryPanelProps) {
  const initialCost = calculateInitialCost(portfolio);
  const currentPayoff = calculatePortfolioPayoff(portfolio, currentPrice);

  return (
    <aside className="summary-panel">
      <p className="eyebrow">Resumo</p>
      <h2>Resultado</h2>
      <dl>
        <div>
          <dt>Custo inicial</dt>
          <dd>{formatCurrency(initialCost)}</dd>
        </div>
        <div>
          <dt>Payoff no preço atual</dt>
          <dd>{formatCurrency(currentPayoff)}</dd>
        </div>
        <div>
          <dt>Pernas</dt>
          <dd>{portfolio.legs.length}</dd>
        </div>
      </dl>
      {onOpenGuideTopic ? (
        <GuideTopicLink topicId="portfolio-initial-cost-payoff" onOpen={onOpenGuideTopic}>
          Entenda custo e payoff da carteira
        </GuideTopicLink>
      ) : null}
      <p className="model-note">
        Os preços teóricos e payoffs são sintéticos para estudo local na V1 Beta. Isto não é
        recomendação de operação.
      </p>
    </aside>
  );
}
