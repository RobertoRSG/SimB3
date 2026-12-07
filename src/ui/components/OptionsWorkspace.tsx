import type { SimulatedOrderSide } from "../../account/accountTypes";
import type { OptionMoneyness } from "../../options/optionTypes";
import type {
  OptionCoverageViewModel,
  OptionsMarketViewModel,
} from "../optionsMarketViewModel";
import type { AssetQuoteBoardViewModel } from "../tradingWidgetsViewModel";
import { useState } from "react";
import { AssetQuoteHeader } from "./AssetQuoteHeader";
import { OptionOrderTicket } from "./OptionOrderTicket";
import { OptionsChainGrid } from "./OptionsChainGrid";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export type OptionsMoneynessFilter = "all" | OptionMoneyness;
export type OptionsStrikeFilter = "all" | number;

export interface OptionsWorkspaceProps {
  viewModel: OptionsMarketViewModel;
  underlyingQuoteBoard?: AssetQuoteBoardViewModel | null;
  availableUnderlyings: readonly string[];
  availableExpirations: readonly number[];
  selectedMoneyness: OptionsMoneynessFilter;
  selectedStrike: OptionsStrikeFilter;
  selectedContractId: string | null;
  orderSide: SimulatedOrderSide;
  orderQuantity: string;
  projectedOrderCoverage: OptionCoverageViewModel | null;
  onBackToMarket: () => void;
  onUnderlyingChange: (ticker: string) => void;
  onExpirationChange: (day: number) => void;
  onMoneynessChange: (filter: OptionsMoneynessFilter) => void;
  onStrikeChange: (filter: OptionsStrikeFilter) => void;
  onSelectContract: (contractId: string) => void;
  onOrderSideChange: (side: SimulatedOrderSide) => void;
  onOrderQuantityChange: (value: string) => void;
  onSubmitOrder: () => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function OptionsWorkspace({
  viewModel,
  underlyingQuoteBoard = null,
  availableUnderlyings,
  availableExpirations,
  selectedMoneyness,
  selectedStrike,
  selectedContractId,
  orderSide,
  orderQuantity,
  projectedOrderCoverage,
  onBackToMarket,
  onUnderlyingChange,
  onExpirationChange,
  onMoneynessChange,
  onStrikeChange,
  onSelectContract,
  onOrderSideChange,
  onOrderQuantityChange,
  onSubmitOrder,
  onOpenGuideTopic,
}: OptionsWorkspaceProps) {
  const [mobileSide, setMobileSide] = useState<"call" | "put">("call");
  const strikeOptions = viewModel.rows.map((row) => ({ value: row.strikeValue, label: row.strike }));
  const filteredRows = viewModel.rows
    .filter((row) => selectedStrike === "all" || row.strikeValue === selectedStrike)
    .map((row) => ({
      ...row,
      call: selectedMoneyness === "all" || row.call?.moneyness === selectedMoneyness
        ? row.call
        : null,
      put: selectedMoneyness === "all" || row.put?.moneyness === selectedMoneyness
        ? row.put
        : null,
    }))
    .filter((row) => row.call !== null || row.put !== null);
  const contracts = viewModel.rows.flatMap((row) => [row.call, row.put]);
  const selectedContract = contracts.find((contract) =>
    contract?.contractId === selectedContractId,
  ) ?? null;

  return (
    <main className="options-workspace">
      <header className="options-header">
        <div className="options-header-actions">
          <button type="button" className="options-back-button" onClick={onBackToMarket}>
            ← Voltar ao mercado
          </button>
          {onOpenGuideTopic ? (
            <GuideTopicLink topicId="option-chain" onOpen={onOpenGuideTopic}>
              Guia e configurações
            </GuideTopicLink>
          ) : null}
        </div>
        <div className="options-title-block">
          <p className="eyebrow">Home broker sintético</p>
          <h1>Mercado de opções</h1>
          <p><strong>{viewModel.underlyingTicker}</strong> · {viewModel.underlyingPrice}</p>
        </div>
      </header>

      <section className="options-command-strip" aria-label="Filtros e resumo da cadeia de opções">
        <div className="options-filters">
          <label>
            Ativo-base
            <select
              aria-label="Ativo-base"
              value={viewModel.underlyingTicker}
              onChange={(event) => onUnderlyingChange(event.currentTarget.value)}
            >
              {availableUnderlyings.map((ticker) => <option key={ticker} value={ticker}>{ticker}</option>)}
            </select>
          </label>
          <label>
            Vencimento
            <select
              aria-label="Vencimento"
              value={viewModel.expirationDay}
              onChange={(event) => onExpirationChange(Number(event.currentTarget.value))}
            >
              {availableExpirations.map((day) => <option key={day} value={day}>Dia {day}</option>)}
            </select>
          </label>
          <label>
            Strike
            <select
              aria-label="Strike"
              value={selectedStrike}
              onChange={(event) => onStrikeChange(event.currentTarget.value === "all" ? "all" : Number(event.currentTarget.value))}
            >
              <option value="all">Todos os strikes</option>
              {strikeOptions.map((strike) => (
                <option key={strike.value} value={strike.value}>{strike.label}</option>
              ))}
            </select>
          </label>
          <label>
            Moneyness
            <select
              aria-label="Moneyness"
              value={selectedMoneyness}
              onChange={(event) => onMoneynessChange(event.currentTarget.value as OptionsMoneynessFilter)}
            >
              <option value="all">Todos</option>
              <option value="ITM">ITM</option>
              <option value="ATM">ATM</option>
              <option value="OTM">OTM</option>
            </select>
          </label>
        </div>
        <p className="options-cash-hint">
          Saldo disponível: <strong>{viewModel.cashBalance}</strong>
        </p>
      </section>

      {underlyingQuoteBoard ? (
        <div className="panel options-quote-panel">
          <AssetQuoteHeader {...underlyingQuoteBoard} />
        </div>
      ) : null}

      <div className="options-metric-strip">
        <div className="metric-card">
          <span>Vencimento</span>
          <strong>{viewModel.daysToExpiration} dias</strong>
        </div>
        <div className="metric-card">
          <span>Volatilidade</span>
          <strong>{viewModel.volatility}</strong>
        </div>
        <div className={viewModel.uncoveredCount > 0 ? "metric-card is-negative" : "metric-card"}>
          <span>Descobertas</span>
          <strong>{viewModel.uncoveredCount}</strong>
        </div>
        <div className="metric-card">
          <span>Posição líquida</span>
          <strong>{viewModel.netPosition}</strong>
        </div>
        <div className="metric-card">
          <span>Delta médio</span>
          <strong>{viewModel.averageDelta}</strong>
        </div>
      </div>

      {onOpenGuideTopic ? (
        <div aria-label="Explicações das métricas de opções">
          <GuideTopicLink topicId="option-delta-theta" onOpen={onOpenGuideTopic}>
            Entenda Delta e Theta
          </GuideTopicLink>
          <GuideTopicLink topicId="option-coverage" onOpen={onOpenGuideTopic}>
            Entenda a cobertura
          </GuideTopicLink>
          <GuideTopicLink topicId="option-exercise-expiration" onOpen={onOpenGuideTopic}>
            Entenda vencimento e exercício
          </GuideTopicLink>
          <GuideTopicLink topicId="option-moneyness" onOpen={onOpenGuideTopic}>
            Entenda ITM, ATM e OTM
          </GuideTopicLink>
        </div>
      ) : null}

      <div className="options-mobile-side-toggle" role="group" aria-label="Alternar lado da cadeia">
        <button
          type="button"
          className={mobileSide === "call" ? "active" : ""}
          aria-pressed={mobileSide === "call"}
          onClick={() => setMobileSide("call")}
        >
          Calls
        </button>
        <button
          type="button"
          className={mobileSide === "put" ? "active" : ""}
          aria-pressed={mobileSide === "put"}
          onClick={() => setMobileSide("put")}
        >
          Puts
        </button>
      </div>

      <div className="options-market-body">
        <div className="options-chain-column">
          <OptionsChainGrid
            rows={filteredRows}
            mobileSide={mobileSide}
            onTrade={(contractId, side) => {
              onSelectContract(contractId);
              onOrderSideChange(side);
            }}
            onOpenGuideTopic={onOpenGuideTopic}
          />
        </div>

        <aside className="options-ticket-rail">
          {selectedContract ? (
            <OptionOrderTicket
              contract={selectedContract}
              daysToExpiration={viewModel.daysToExpiration}
              side={orderSide}
              quantity={orderQuantity}
              projectedOrderCoverage={projectedOrderCoverage}
              onSideChange={onOrderSideChange}
              onQuantityChange={onOrderQuantityChange}
              onSubmit={onSubmitOrder}
              onOpenGuideTopic={onOpenGuideTopic}
            />
          ) : (
            <p className="options-selection-hint">Selecione Comprar ou Vender em um contrato para abrir a boleta.</p>
          )}
        </aside>
      </div>
    </main>
  );
}
