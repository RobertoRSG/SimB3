import type { AnalysisBound } from "../../analysis/analysisTypes";
import type { OperationalPayoffAnalysis } from "../../analysis/operationalPayoff";
import { formatCurrency } from "../formatters";
import { OperationalPayoffChart } from "./OperationalPayoffChart";

interface OperationalPayoffPanelProps {
  analysis: OperationalPayoffAnalysis;
}

export function OperationalPayoffPanel({ analysis }: OperationalPayoffPanelProps) {
  if (analysis.positionCount === 0) {
    return (
      <section className="operational-payoff-panel" aria-labelledby="operational-payoff-title">
        <PayoffHeading ticker={analysis.selectedTicker} />
        <div className="operational-payoff-empty">
          <h3>Nenhuma posição de {analysis.selectedTicker}</h3>
          <p>
            Monte uma posição no ativo ou em suas opções para visualizar o comportamento do
            resultado em diferentes cenários de preço.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="operational-payoff-panel" aria-labelledby="operational-payoff-title">
      <PayoffHeading ticker={analysis.selectedTicker} />

      <div className="operational-payoff-metrics">
        <PayoffMetric label="Preço atual" value={formatCurrency(analysis.referencePrice)} />
        <PayoffMetric
          label="Resultado no preço atual"
          value={formatCurrency(analysis.payoffAtReference)}
          tone={analysis.payoffAtReference > 0 ? "positive" : analysis.payoffAtReference < 0 ? "negative" : undefined}
        />
        <PayoffMetric
          label="Ponto de equilíbrio"
          value={
            analysis.breakevens.length > 0
              ? analysis.breakevens.map(formatCurrency).join(" · ")
              : "Não identificado"
          }
        />
        <PayoffMetric label="Ganho máximo" value={formatBound(analysis.maxGain)} />
        <PayoffMetric label="Perda máxima" value={formatBound(analysis.maxLoss)} />
        <PayoffMetric
          label="Composição"
          value={`${analysis.positionCount} ${analysis.positionCount === 1 ? "posição" : "posições"}`}
        />
      </div>

      <OperationalPayoffChart analysis={analysis} />

      {analysis.hasMixedExpirations ? (
        <p className="operational-payoff-notice">
          A posição reúne opções com vencimentos diferentes. A curva consolida os valores
          intrínsecos em um único cenário comparativo e não representa a evolução entre os
          vencimentos.
        </p>
      ) : analysis.expirationDays.length === 1 ? (
        <p className="operational-payoff-notice">
          Para as opções, a leitura considera o valor intrínseco no dia {analysis.expirationDays[0]}.
        </p>
      ) : null}

      <p className="operational-payoff-disclaimer">
        Este é um estudo sintético do resultado das posições abertas; não é previsão nem recomendação.
      </p>
    </section>
  );
}

function PayoffHeading({ ticker }: { ticker: string }) {
  return (
    <header className="operational-payoff-heading">
      <div>
        <p className="eyebrow">Análise por cenário</p>
        <h2 id="operational-payoff-title">Payoff da estratégia</h2>
      </div>
      <span className="operational-payoff-ticker">{ticker}</span>
    </header>
  );
}

function PayoffMetric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "positive" | "negative";
}) {
  return (
    <div className="operational-payoff-metric">
      <span>{label}</span>
      <strong className={tone === "positive" ? "is-pos" : tone === "negative" ? "is-neg" : undefined}>
        {value}
      </strong>
    </div>
  );
}

function formatBound(bound: AnalysisBound): string {
  if (bound.kind === "unlimited") return "Ilimitado";
  if (bound.kind === "unknown" || bound.value === null) return "Não identificado";
  return formatCurrency(bound.value);
}
