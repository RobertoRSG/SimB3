import type { OperationalReplayViewModel } from "../../analysis/operationalReplay";
import { formatCurrency, formatNumber, formatPercent } from "../formatters";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface OperationalReplayPanelProps {
  replay: OperationalReplayViewModel;
  onSelectedDayChange: (day: number) => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function OperationalReplayPanel({
  replay,
  onSelectedDayChange,
  onOpenGuideTopic,
}: OperationalReplayPanelProps) {
  return (
    <section className="operational-replay-panel" aria-labelledby="operational-replay-title">
      <div className="panel-header">
        <div className="replay-heading-group">
          <p className="eyebrow">Replay operacional</p>
          <h2 id="operational-replay-title" className="replay-title">
            Replay do dia {replay.selectedDay}
          </h2>
          <p className="muted">{replay.reading}</p>
        </div>
        {onOpenGuideTopic ? (
          <GuideTopicLink topicId="temporal-simulation" onOpen={onOpenGuideTopic}>
            Entenda o replay
          </GuideTopicLink>
        ) : null}
      </div>

      <div className="replay-control-row">
        <label className="replay-day-slider">
          <span>Navegar no tempo</span>
          <input
            aria-label="Selecionar dia do replay"
            max={replay.maxDay}
            min={0}
            type="range"
            value={replay.selectedDay}
            onChange={(event) => onSelectedDayChange(Number(event.currentTarget.value))}
          />
        </label>
        <div className="replay-marker-row" aria-label="Marcadores do replay">
          {replay.markers.map((marker) => (
            <button
              aria-pressed={marker.day === replay.selectedDay}
              className={marker.day === replay.selectedDay ? "is-selected" : undefined}
              key={marker.id}
              type="button"
              onClick={() => onSelectedDayChange(marker.day)}
            >
              {marker.label}
              <small>Dia {marker.day}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="replay-summary-grid" aria-label="Resumo do dia selecionado">
        <ReplayMetric label="Ativo no dia" value={formatCurrency(replay.selectedPrice)} />
        <ReplayMetric
          label="Carteira no dia"
          value={formatCurrency(replay.selectedPortfolioValue)}
        />
        <ReplayMetric label="Resultado até o dia" value={formatCurrency(replay.selectedPnl)} />
        <ReplayMetric
          label="Rentabilidade"
          value={
            replay.selectedReturnPercent === null
              ? "-"
              : formatPercent(replay.selectedReturnPercent)
          }
        />
        <ReplayMetric
          label="Vencimento relevante"
          value={
            replay.nearestExpirationDaysRemaining === null
              ? "-"
              : `${replay.nearestExpirationDaysRemaining} dias`
          }
        />
        <ReplayMetric
          label="Strike relevante"
          value={
            replay.relevantStrike === null
              ? "-"
              : `${formatCurrency(replay.relevantStrike.strike)} - ${replay.relevantStrike.label}`
          }
        />
      </div>

      <details className="replay-details">
        <summary>Ver detalhes da posição</summary>
        <div className="replay-leg-table" role="table" aria-label="Detalhe das pernas no replay">
          <div className="replay-leg-row replay-leg-header" role="row">
            <span role="columnheader">Ativo</span>
            <span role="columnheader">Operação</span>
            <span role="columnheader">Qtd.</span>
            <span role="columnheader">Valor no dia</span>
            <span role="columnheader">PnL da perna</span>
            <span role="columnheader">Strike</span>
            <span role="columnheader">Dias restantes</span>
          </div>
          {replay.legRows.map((row) => (
            <div className="replay-leg-row" role="row" key={row.legId}>
              <span role="cell">{row.assetLabel}</span>
              <span role="cell">{row.operationLabel}</span>
              <span role="cell">{formatNumber(row.quantity)}</span>
              <span role="cell">{formatCurrency(row.selectedValue)}</span>
              <span role="cell">{formatCurrency(row.pnlContribution)}</span>
              <span role="cell">{row.strike === null ? "-" : formatCurrency(row.strike)}</span>
              <span role="cell">
                {row.daysRemaining === null ? "-" : `${row.daysRemaining} dias`}
              </span>
            </div>
          ))}
        </div>
      </details>

      <details className="replay-details">
        <summary>Leitura de vencimento</summary>
        <p className="muted">{replay.exerciseSummary.label}</p>
        {replay.exerciseSummary.status === "has-options" ? (
          <div className="replay-exercise-grid">
            <ReplayMetric
              label="Exercício teórico"
              value={formatCurrency(replay.exerciseSummary.exerciseValue)}
            />
            <ReplayMetric
              label="Encerramento teórico"
              value={formatCurrency(replay.exerciseSummary.closeValue)}
            />
            <ReplayMetric
              label="Diferença"
              value={formatCurrency(replay.exerciseSummary.difference)}
            />
          </div>
        ) : null}
      </details>
    </section>
  );
}

function ReplayMetric({ label, value }: { label: string; value: string }) {
  return (
    <article className="replay-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}
