import type { TemporalRunViewModel } from "../runViewModel";
import { formatCurrency } from "../formatters";
import { TemporalChart } from "./TemporalChart";

export function ReplayPanel({ temporalRun }: { temporalRun: TemporalRunViewModel }) {
  return (
    <section className="panel replay-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Replay</p>
          <h2>{temporalRun.scenarioName}</h2>
          <p className="muted">Evolucao sintetica do ativo e da estrategia ao longo do periodo.</p>
        </div>
      </div>

      <div className="metric-grid">
        <div className="metric-card">
          <span>Resultado final</span>
          <strong>{formatCurrency(temporalRun.summary.finalPnl)}</strong>
        </div>
        <div className="metric-card">
          <span>Pior trecho</span>
          <strong>{formatCurrency(temporalRun.summary.minPnl)}</strong>
        </div>
        <div className="metric-card">
          <span>Melhor trecho</span>
          <strong>{formatCurrency(temporalRun.summary.maxPnl)}</strong>
        </div>
      </div>

      <TemporalChart
        pricePath={temporalRun.pricePath}
        portfolioValuations={temporalRun.portfolioValuations}
      />
    </section>
  );
}
