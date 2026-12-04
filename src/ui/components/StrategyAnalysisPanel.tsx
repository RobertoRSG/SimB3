import type { AnalysisBound, StrategyAnalysis } from "../../analysis/analysisTypes";
import { formatCurrency } from "../formatters";
import { GuidedReviewPanel } from "./GuidedReviewPanel";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface StrategyAnalysisPanelProps {
  analysis: StrategyAnalysis;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function StrategyAnalysisPanel({
  analysis,
  onOpenGuideTopic,
}: StrategyAnalysisPanelProps) {
  return (
    <section
      className="panel strategy-analysis-panel"
      aria-labelledby="strategy-analysis-title"
    >
      <div>
        <p className="eyebrow">Analise</p>
        <h2 id="strategy-analysis-title">Leitura da estrategia</h2>
        <p className="analysis-summary">{analysis.summary}</p>
        {onOpenGuideTopic ? (
          <GuideTopicLink topicId="breakeven-max-gain-loss" onOpen={onOpenGuideTopic}>
            Entenda equilibrio e limites
          </GuideTopicLink>
        ) : null}
      </div>

      <div className="metric-grid">
        <Metric label="Custo inicial" value={formatCurrency(analysis.metrics.initialCost)} />
        <Metric
          label="Resultado no preco atual"
          value={formatCurrency(analysis.metrics.payoffAtCurrentPrice)}
        />
        <Metric label="Ganho maximo" value={formatBound(analysis.metrics.maxGain)} />
        <Metric label="Perda maxima" value={formatBound(analysis.metrics.maxLoss)} />
        <Metric
          label="Ponto de equilibrio"
          value={
            analysis.metrics.breakevens.length > 0
              ? analysis.metrics.breakevens.map(formatCurrency).join(", ")
              : "Não identificado"
          }
        />
        <Metric label="Perfil de risco" value={formatRiskProfile(analysis.metrics.riskProfile)} />
      </div>

      <div className="analysis-grid">
        <AnalysisSection
          title="Zonas de preco"
          items={[...analysis.zones.profit, ...analysis.zones.loss, ...analysis.zones.neutral]}
        />
        <AnalysisSection
          title="Vencimento e exercicio"
          items={[
            analysis.expirationSummary.summaryText,
            ...(analysis.expirationSummary.exerciseVsCloseText
              ? [analysis.expirationSummary.exerciseVsCloseText]
              : []),
          ]}
        />
        <AnalysisSection title="Alertas" items={analysis.warnings} />
        <AnalysisSection
          title="Proximas acoes no app"
          items={analysis.suggestedAppActions}
        />
      </div>

      <GuidedReviewPanel analysis={analysis} />
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function AnalysisSection({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="analysis-section">
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function formatBound(bound: AnalysisBound): string {
  if (bound.kind === "unlimited") {
    return "Ilimitado";
  }

  if (bound.kind === "unknown" || bound.value === null) {
    return "Indefinido";
  }

  return formatCurrency(bound.value);
}

function formatRiskProfile(value: StrategyAnalysis["metrics"]["riskProfile"]): string {
  const labels: Record<StrategyAnalysis["metrics"]["riskProfile"], string> = {
    limited: "Limitado",
    unlimited: "Ilimitado",
    "range-bound": "Limitado no intervalo",
    undefined: "Indefinido",
  };

  return labels[value];
}
