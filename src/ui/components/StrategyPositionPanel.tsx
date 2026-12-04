import type { Portfolio } from "../../domain/types";
import { formatCurrency, formatNumber, formatPercent } from "../formatters";
import type { PositionExposureViewModel } from "../positionExposureViewModel";
import type { SimplifiedWorkspaceViewModel } from "../simplifiedWorkspaceViewModel";
import { LegEditor } from "./LegEditor";

interface StrategyPositionPanelProps {
  portfolio: Portfolio;
  positions: SimplifiedWorkspaceViewModel["positions"];
  positionExposure: PositionExposureViewModel;
  onPortfolioChange: (portfolio: Portfolio) => void;
}

export function StrategyPositionPanel({
  portfolio,
  positions,
  positionExposure,
  onPortfolioChange,
}: StrategyPositionPanelProps) {
  return (
    <section className="strategy-position-panel" aria-labelledby="strategy-position-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Boleta-carteira simulada</p>
          <h2 id="strategy-position-title">Posicao simulada</h2>
          <p className="muted">
            Estrategia definida pelo usuario para estudo local. Nao envia ordens reais.
          </p>
        </div>
        <strong>{portfolio.name}</strong>
      </div>

      <div className="position-exposure-strip" aria-label="Resumo operacional da posicao">
        <ExposureItem
          label="Exposicao em ativo"
          value={formatCurrency(positionExposure.stockExposure)}
        />
        <ExposureItem
          label="Premios pagos"
          value={formatCurrency(positionExposure.premiumsPaid)}
        />
        <ExposureItem
          label="Premios recebidos"
          value={formatCurrency(positionExposure.premiumsReceived)}
        />
        <ExposureItem
          label="Premio liquido"
          value={formatCurrency(positionExposure.netPremium)}
        />
        <ExposureItem
          label="Impacto inicial"
          value={formatCurrency(positionExposure.netInitialCashImpact)}
        />
        <ExposureItem
          label="Vencimento mais proximo"
          value={formatExpiration(positionExposure.nearestExpirationDays)}
        />
      </div>

      <div className="position-summary-table" role="table" aria-label="Resumo das pernas">
        <div className="position-summary-row position-summary-header" role="row">
          <span role="columnheader">Ativo</span>
          <span role="columnheader">Operacao</span>
          <span role="columnheader">Quantidade</span>
          <span role="columnheader">Preco usado</span>
          <span role="columnheader">Strike</span>
          <span role="columnheader">Vencimento</span>
          <span role="columnheader">Vol.</span>
          <span role="columnheader">Preco teorico</span>
        </div>

        {positions.map((position) => (
          <div className="position-summary-row" role="row" key={position.id}>
            <span role="cell">{position.assetLabel}</span>
            <span role="cell">{position.operationLabel}</span>
            <span role="cell">{formatNumber(position.quantity)}</span>
            <span role="cell">
              <strong>{formatCurrency(position.usedPrice)}</strong>
              <small>{position.usedPriceLabel}</small>
            </span>
            <span role="cell">{formatOptionalNumber(position.strike)}</span>
            <span role="cell">{formatExpiration(position.expirationDays)}</span>
            <span role="cell">{formatOptionalPercent(position.volatility)}</span>
            <span role="cell">{formatOptionalCurrency(position.theoreticalPrice)}</span>
          </div>
        ))}
      </div>

      <div className="position-editor-main" aria-label="Editor operacional da posicao">
        <LegEditor portfolio={portfolio} onChange={onPortfolioChange} />
      </div>
    </section>
  );
}

function ExposureItem({ label, value }: { label: string; value: string }) {
  return (
    <article className="position-exposure-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function formatOptionalCurrency(value: number | null): string {
  return value === null ? "-" : formatCurrency(value);
}

function formatOptionalNumber(value: number | null): string {
  return value === null ? "-" : formatNumber(value);
}

function formatOptionalPercent(value: number | null): string {
  return value === null ? "-" : formatPercent(value);
}

function formatExpiration(expirationDays: number | null): string {
  return expirationDays === null ? "-" : `${expirationDays} dias`;
}
