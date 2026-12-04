import { useMemo, useState } from "react";
import type { SimulationRun } from "../../domain/types";
import { formatCurrency, formatNumber, formatPercent } from "../formatters";
import {
  buildRunHistoryItems,
  findSelectedRunForSimulation,
  getRunPreview,
  type RunHistorySummary,
} from "../runHistoryViewModel";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export interface RunHistoryProps {
  runs: SimulationRun[];
  simulationId: string;
  canSaveRun: boolean;
  onSaveRun: () => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function RunHistory({
  runs,
  simulationId,
  canSaveRun,
  onSaveRun,
  onOpenGuideTopic,
}: RunHistoryProps) {
  const items = useMemo(() => buildRunHistoryItems(runs, simulationId), [runs, simulationId]);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(items[0]?.id ?? null);
  const selectedRun = findSelectedRunForSimulation(runs, simulationId, selectedRunId);
  const preview = getRunPreview(selectedRun);

  return (
    <section className="panel run-history-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Historico</p>
          <h2>Historico de execucoes</h2>
          <p className="muted">
            Salve execuções temporais para consultar premissas e resultados depois.
          </p>
        </div>
        <div>
          {onOpenGuideTopic ? (
            <GuideTopicLink topicId="run-history-provenance" onOpen={onOpenGuideTopic}>
              Entenda a origem dos resultados salvos
            </GuideTopicLink>
          ) : null}
          <button type="button" onClick={onSaveRun} disabled={!canSaveRun}>
            Salvar execucao
          </button>
        </div>
      </div>

      <div className="run-history-grid">
        <div className="run-history-list" aria-label="Execucoes salvas">
          {items.length > 0 ? (
            items.map((item) => (
              <button
                className={`run-history-item${item.id === previewRunId(selectedRun) ? " active" : ""}`}
                key={item.id}
                type="button"
                onClick={() => setSelectedRunId(item.id)}
              >
                <strong>{item.title}</strong>
                <span>{item.subtitle}</span>
                <small>{formatRunDate(item.createdAt)}</small>
                {item.summary ? <RunSummaryLine summary={item.summary} /> : null}
              </button>
            ))
          ) : (
            <p className="muted">
              Nenhuma execução salva para esta simulação. Use Salvar execução após revisar o
              cenário temporal.
            </p>
          )}
        </div>

        <div className="run-history-preview">
          {preview ? (
            <>
              <div>
                <p className="eyebrow">Preview</p>
                <h3>{preview.scenarioName}</h3>
                <p className="muted">
                  {preview.simulationName} - {preview.portfolioNames.join(", ") || "Carteira"}
                </p>
              </div>
              <dl className="run-preview-grid">
                <PreviewMetric label="Ativo" value={preview.baseAsset || "Nao informado"} />
                <PreviewMetric
                  label="Preco inicial"
                  value={
                    preview.initialPrice === null
                      ? "Nao informado"
                      : formatCurrency(preview.initialPrice)
                  }
                />
                <PreviewMetric
                  label="Juros livre de risco"
                  value={
                    preview.riskFreeRate === null
                      ? "Nao informado"
                      : formatPercent(preview.riskFreeRate)
                  }
                />
                <PreviewMetric label="Pontos temporais" value={formatNumber(preview.pointCount)} />
              </dl>
              {preview.summary ? (
                <div className="metric-grid">
                  <RunMetric label="Resultado final" value={preview.summary.finalPnl} />
                  <RunMetric label="Resultado minimo" value={preview.summary.minPnl} />
                  <RunMetric label="Resultado maximo" value={preview.summary.maxPnl} />
                </div>
              ) : (
                <p className="muted">Resumo indisponivel para esta execucao.</p>
              )}
            </>
          ) : (
            <p className="muted">
              Selecione uma execucao salva para pre-visualizar premissas e resultados.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function RunSummaryLine({ summary }: { summary: RunHistorySummary }) {
  return (
    <span className="run-history-summary">
      Final {formatCurrency(summary.finalPnl)}
    </span>
  );
}

function RunMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{formatCurrency(value)}</strong>
    </div>
  );
}

function PreviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function previewRunId(run: SimulationRun | null): string | null {
  return run?.id ?? null;
}

function formatRunDate(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
