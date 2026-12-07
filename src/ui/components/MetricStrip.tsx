import type { SimplifiedWorkspaceViewModel } from "../simplifiedWorkspaceViewModel";
import { formatCurrency, formatNumber, formatPercent } from "../formatters";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export function MetricStrip({
  metrics,
  onOpenGuideTopic,
}: {
  metrics: SimplifiedWorkspaceViewModel["metrics"];
  onOpenGuideTopic?: OpenGuideTopic;
}) {
  return (
    <section className="metric-strip" aria-label="Métricas principais da simulação">
      <Metric
        label="Resultado"
        value={formatCurrency(metrics.totalResult)}
        tone={metrics.totalResult >= 0 ? "positive" : "negative"}
      />
      <Metric label="Rentabilidade" value={formatNullablePercent(metrics.returnPercent)} />
      <Metric
        label="Pior queda"
        value={formatCurrency(metrics.maxDrawdownAmount)}
        detail={formatNullablePercent(metrics.maxDrawdownPercent)}
        tone="negative"
      />
      <Metric label="Projeção mensal" value={formatNullablePercent(metrics.monthlyProjectedReturn)} />
      <Metric label="Projeção anual" value={formatNullablePercent(metrics.annualProjectedReturn)} />
      <Metric label="Ativos acumulados" value={formatAdditionalAssets(metrics.additionalAssets)} />
      {onOpenGuideTopic ? (
        <GuideTopicLink topicId="return-projections-drawdown" onOpen={onOpenGuideTopic}>
          Entenda resultados, projeções e pior queda
        </GuideTopicLink>
      ) : null}
    </section>
  );
}

function Metric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: "positive" | "negative";
}) {
  return (
    <article className={["metric-strip-card", tone].filter(Boolean).join(" ")}>
      <span>{label}</span>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </article>
  );
}

function formatNullablePercent(value: number | null): string {
  return value === null ? "N/D" : formatPercent(value);
}

function formatAdditionalAssets(value: number): string {
  return value <= 0 ? "N/D" : `+${formatNumber(value)}`;
}
