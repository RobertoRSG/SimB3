import type { SimulatedOrderSide } from "../../account/accountTypes";
import type {
  OptionContractViewModel,
  OptionCoverageViewModel,
} from "../optionsMarketViewModel";
import { formatCurrency } from "../formatters";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export interface OptionOrderTicketProps {
  contract: OptionContractViewModel;
  daysToExpiration: number;
  side: SimulatedOrderSide;
  quantity: string;
  projectedOrderCoverage: OptionCoverageViewModel | null;
  onSideChange: (side: SimulatedOrderSide) => void;
  onQuantityChange: (value: string) => void;
  onSubmit: () => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function OptionOrderTicket({
  contract,
  daysToExpiration,
  side,
  quantity,
  projectedOrderCoverage,
  onSideChange,
  onQuantityChange,
  onSubmit,
  onOpenGuideTopic,
}: OptionOrderTicketProps) {
  const parsedQuantity = parsePositiveInteger(quantity);
  const total = contract.marketPriceValue === null || parsedQuantity === null
    ? "—"
    : formatCurrency(contract.marketPriceValue * parsedQuantity);
  const projectedPositionQuantity = parsedQuantity === null
    ? null
    : contract.positionQuantity + (side === "buy" ? parsedQuantity : -parsedQuantity);
  const projectedPosition = projectedPositionQuantity === null
    ? "—"
    : formatSignedPosition(projectedPositionQuantity);
  const riskySale = side === "sell" &&
    projectedPositionQuantity !== null &&
    projectedPositionQuantity < 0 &&
    (projectedOrderCoverage?.kind === "partial" || projectedOrderCoverage?.kind === "uncovered");

  return (
    <aside className="option-order-drawer" aria-labelledby="option-order-title">
      <div className="option-detail-band">
        <div className="option-ticket-heading">
          <div>
            <p className="eyebrow">Contrato selecionado</p>
            <h2 id="option-order-title">{contract.code}</h2>
          </div>
          <span className={`option-type-chip is-${contract.type}`}>{contract.type.toUpperCase()}</span>
        </div>
        <dl className="option-greeks-grid">
          <div><dt>Valor intrínseco</dt><dd>{contract.intrinsicValue}</dd></div>
          <div><dt>Valor temporal</dt><dd>{contract.timeValue}</dd></div>
          <div><dt>Moneyness</dt><dd>{contract.moneyness ?? "—"}</dd></div>
          <div><dt>Delta</dt><dd>{contract.delta}</dd></div>
          <div><dt>Theta</dt><dd>{contract.theta}</dd></div>
          <div><dt>Volatilidade</dt><dd>{contract.volatility}</dd></div>
          <div><dt>Dias restantes</dt><dd>{daysToExpiration}</dd></div>
          <div><dt>Cobertura atual</dt><dd>{coverageDetail(contract)}</dd></div>
        </dl>
        {onOpenGuideTopic ? (
          <div>
            <GuideTopicLink topicId="option-intrinsic-time-value" onOpen={onOpenGuideTopic}>
              Entenda valor intrinseco e temporal
            </GuideTopicLink>
          </div>
        ) : null}
      </div>

      <form
        className="option-order-ticket"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="option-ticket-fields">
          <label>
            Lado
            <select
              aria-label="Lado da ordem"
              value={side}
              onChange={(event) => onSideChange(event.currentTarget.value as SimulatedOrderSide)}
            >
              <option value="buy">Comprar</option>
              <option value="sell">Vender</option>
            </select>
          </label>
          <label>
            Quantidade
            <input
              aria-label="Quantidade de opções"
              inputMode="numeric"
              min="1"
              step="1"
              type="number"
              value={quantity}
              onChange={(event) => onQuantityChange(event.currentTarget.value)}
            />
          </label>
        </div>
        <dl className="option-order-preview">
          <div><dt>Cotação</dt><dd>{contract.marketPrice}</dd></div>
          <div><dt>Total estimado</dt><dd>{total}</dd></div>
          <div><dt>Efeito na posição</dt><dd>{contract.position} → {projectedPosition}</dd></div>
        </dl>
        {riskySale ? (
          <p className="option-risk-warning" role="alert">
            Se confirmar esta nova venda, a posição resultante terá exposição {projectedOrderCoverage?.kind === "uncovered"
              ? "descoberta"
              : "parcialmente coberta"}. O simulador permite a operação sem margem ou garantia.
          </p>
        ) : null}
        <button
          type="submit"
          className={`option-submit-order is-${side}`}
          disabled={parsedQuantity === null || contract.quoteId === null}
        >
          Confirmar {side === "buy" ? "compra" : "venda"}
        </button>
      </form>
    </aside>
  );
}

function parsePositiveInteger(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function formatSignedPosition(quantity: number): string {
  if (quantity === 0) return "0";
  return `${quantity > 0 ? "+" : "-"}${Math.abs(quantity).toLocaleString("pt-BR")}`;
}

function coverageDetail(contract: OptionContractViewModel): string {
  if (!contract.coverage) return "Sem posição vendida";
  if (contract.coverage.kind === "uncovered") return "Descoberta";
  if (contract.coverage.kind === "partial") return "Parcial";
  return "Coberta";
}
