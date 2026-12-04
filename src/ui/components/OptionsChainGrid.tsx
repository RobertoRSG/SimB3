import type { SimulatedOrderSide } from "../../account/accountTypes";
import type {
  OptionChainRowViewModel,
  OptionContractViewModel,
} from "../optionsMarketViewModel";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export interface OptionsChainGridProps {
  rows: OptionChainRowViewModel[];
  mobileSide: "call" | "put";
  onTrade: (contractId: string, side: SimulatedOrderSide) => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function OptionsChainGrid({
  rows,
  mobileSide,
  onTrade,
  onOpenGuideTopic,
}: OptionsChainGridProps) {
  return (
    <section className="options-chain-panel" aria-label="Cadeia de opções">
      <div className="options-chain-heading" aria-hidden="true">
        <strong>CALLS</strong>
        <strong>STRIKE</strong>
        <strong>PUTS</strong>
      </div>
      {onOpenGuideTopic ? (
        <div>
          <GuideTopicLink topicId="option-chain" onOpen={onOpenGuideTopic}>
            Entenda a cadeia de opcoes
          </GuideTopicLink>
          <GuideTopicLink topicId="option-theoretical-market-price" onOpen={onOpenGuideTopic}>
            Entenda mercado, teorico e diferenca
          </GuideTopicLink>
        </div>
      ) : null}
      <div className="options-strike-ladder">
        {rows.map((row) => (
          <article
            className="options-chain-row"
            key={row.strikeValue}
            aria-label={`Opções com strike ${row.strike}`}
          >
            <OptionChainSide
              contract={row.call}
              side="call"
              isMobileHidden={mobileSide !== "call"}
              onTrade={onTrade}
            />
            <div className="options-strike-cell">
              <span>Strike</span>
              <strong>{row.strike}</strong>
            </div>
            <OptionChainSide
              contract={row.put}
              side="put"
              isMobileHidden={mobileSide !== "put"}
              onTrade={onTrade}
            />
          </article>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="options-chain-empty">Nenhum contrato corresponde aos filtros atuais.</p>
      ) : null}
    </section>
  );
}

interface OptionChainSideProps {
  contract: OptionContractViewModel | null;
  side: "call" | "put";
  isMobileHidden: boolean;
  onTrade: (contractId: string, side: SimulatedOrderSide) => void;
}

function OptionChainSide({ contract, side, isMobileHidden, onTrade }: OptionChainSideProps) {
  const className = [
    "options-chain-side",
    `is-${side}`,
    isMobileHidden ? "is-mobile-hidden" : "",
  ].filter(Boolean).join(" ");

  if (!contract) {
    return <div className={className}><span className="options-chain-missing">—</span></div>;
  }

  return (
    <div className={className}>
      <div className="options-contract-identity">
        <strong className="option-contract-code">{contract.code}</strong>
        <div className="option-contract-status">
          <span
            className="option-position-chip"
            aria-label={`Posição ${contract.position}`}
          >
            Pos. {contract.position}
          </span>
          <CoverageBadge contract={contract} />
        </div>
      </div>
      <dl className="options-quote-grid">
        <div className="options-quote-primary is-market">
          <dt>Mercado</dt>
          <dd>{contract.marketPrice}</dd>
        </div>
        <div className="options-quote-primary is-delta">
          <dt>Delta</dt>
          <dd>{contract.delta}</dd>
        </div>
        <div className="options-quote-secondary is-theoretical">
          <dt>Teórico</dt>
          <dd>{contract.theoreticalPrice}</dd>
        </div>
        <div className="options-quote-secondary is-difference">
          <dt title="Diferença entre o preço de mercado e o preço teórico">Dif. p/ teórico</dt>
          <dd>{contract.premiumDifference}</dd>
        </div>
      </dl>
      <div className="options-trade-actions">
        <button
          type="button"
          className="option-buy-action"
          aria-label={`Comprar ${contract.code}`}
          disabled={contract.quoteId === null}
          onClick={() => onTrade(contract.contractId, "buy")}
        >
          Comprar
        </button>
        <button
          type="button"
          className="option-sell-action"
          aria-label={`Vender ${contract.code}`}
          disabled={contract.quoteId === null}
          onClick={() => onTrade(contract.contractId, "sell")}
        >
          Vender
        </button>
      </div>
    </div>
  );
}

function CoverageBadge({ contract }: { contract: OptionContractViewModel }) {
  const coverage = contract.coverage;
  if (!coverage) {
    return null;
  }
  const labels = {
    underlying: "Coberta por ativo",
    cash: "Coberta por caixa",
    option: "Coberta por opção",
    mixed: "Cobertura mista",
    partial: "Parcial",
    uncovered: "Descoberta",
  } as const;
  return (
    <span className={`option-coverage-badge is-${coverage.kind}`} title={coverage.detail}>
      {labels[coverage.kind]}
    </span>
  );
}
