import type { StudyDiagnostic } from "../../analysis/studyDiagnostic";
import { formatCurrency, formatNumber, formatPercent } from "../formatters";

interface VisualDiagnosticPanelProps {
  diagnostic: StudyDiagnostic;
}

export function VisualDiagnosticPanel({ diagnostic }: VisualDiagnosticPanelProps) {
  return (
    <section className="panel visual-diagnostic-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Diagnóstico</p>
          <h2>Desempenho da estratégia</h2>
          <p className="muted">
            Projeções calculadas por dias corridos. Elas mostram equivalência matemática, não
            previsão de retorno.
          </p>
        </div>
        <strong className={`diagnostic-status ${diagnostic.conclusion.status}`}>
          {diagnostic.conclusion.title}
        </strong>
      </div>

      <div className="metric-grid diagnostic-scoreboard">
        <MetricCard label="Resultado total" value={formatCurrency(diagnostic.totalResult)} />
        <MetricCard label="Rentabilidade" value={formatNullablePercent(diagnostic.returnPercent)} />
        <MetricCard
          label="Retorno mensal projetado"
          value={formatNullablePercent(diagnostic.monthlyProjectedReturn)}
        />
        <MetricCard
          label="Retorno anual projetado"
          value={formatNullablePercent(diagnostic.annualProjectedReturn)}
        />
        <MetricCard
          label="Drawdown máximo"
          value={formatCurrency(diagnostic.maxDrawdown.amount)}
          detail={
            diagnostic.maxDrawdown.percent === null
              ? "-"
              : formatPercent(diagnostic.maxDrawdown.percent)
          }
        />
        <MetricCard
          label="Ativos acumuláveis"
          value={`+${formatNumber(diagnostic.reinvestment.additionalQuantity)}`}
          detail={`Posição: ${formatNumber(diagnostic.reinvestment.initialQuantity)} -> ${formatNumber(
            diagnostic.reinvestment.finalQuantity,
          )}`}
        />
      </div>

      <div className="analysis-grid">
        <section className="analysis-section">
          <h3>Retorno financeiro</h3>
          <p>{diagnostic.conclusion.interpretation}</p>
          <p>
            Melhor ponto: {diagnostic.bestPoint ? formatCurrency(diagnostic.bestPoint.pnl) : "-"}.
            Pior ponto: {diagnostic.worstPoint ? formatCurrency(diagnostic.worstPoint.pnl) : "-"}.
          </p>
        </section>
        <section className="analysis-section">
          <h3>Capacidade de reinvestimento</h3>
          <p>
            Lucro reinvestível: {formatCurrency(diagnostic.reinvestment.reinvestableProfit)}.
            Preço de referência: {formatCurrency(diagnostic.reinvestment.referencePrice)}.
          </p>
          <p>
            Caixa restante após reinvestimento:{" "}
            {formatCurrency(diagnostic.reinvestment.remainingCash)}.
          </p>
        </section>
      </div>
    </section>
  );
}

function MetricCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="metric-card diagnostic-metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  );
}

function formatNullablePercent(value: number | null): string {
  return value === null ? "-" : formatPercent(value);
}
