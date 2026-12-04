import type {
  OperationValidationMetric,
  OperationValidationResult,
  ValidationLevel,
  ValidationMetricStatus,
} from "../../validation/validationTypes";
import { formatCurrency, formatNumber } from "../formatters";

interface OperationValidationPanelProps {
  result: OperationValidationResult;
}

export function OperationValidationPanel({ result }: OperationValidationPanelProps) {
  return (
    <section className="panel operation-validation-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Validador</p>
          <h2>Validação da operação</h2>
          <p className="analysis-summary">{result.summary}</p>
        </div>
      </div>

      <div className="metric-grid validation-status-grid">
        <StatusCard title="Adequação à tese" level={result.thesisFit} />
        <StatusCard title="Risco dentro do limite" level={result.riskFit} />
        <StatusCard title="Capital necessário" level={result.capitalFit} />
      </div>

      <section className="analysis-section">
        <h3>Métricas principais</h3>
        <ul className="validation-metric-list">
          {result.metrics.map((metric) => (
            <li key={metric.label}>
              <div>
                <strong>{metric.label}</strong>
                <span>{metric.explanation}</span>
              </div>
              <b className={`validation-pill ${metricStatusClass(metric.status)}`}>
                {formatMetricValue(metric)}
              </b>
            </li>
          ))}
        </ul>
      </section>

      <section className="analysis-section">
        <h3>Cenários de validação</h3>
        <div className="scenario-preview-table-wrap">
          <table className="scenario-preview-table">
            <thead>
              <tr>
                <th>Cenário</th>
                <th>Preço</th>
                <th>Dia</th>
                <th>Resultado</th>
                <th>Leitura</th>
              </tr>
            </thead>
            <tbody>
              {result.scenarioResults.map((scenario) => (
                <tr key={`${scenario.kind}-${scenario.day}-${scenario.underlyingPrice}`}>
                  <td>{scenario.label}</td>
                  <td>{formatCurrency(scenario.underlyingPrice)}</td>
                  <td>{scenario.day}</td>
                  <td>{formatCurrency(scenario.payoff)}</td>
                  <td>{scenario.interpretation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="analysis-grid">
        <section className="analysis-section">
          <h3>Avisos</h3>
          <ul>
            {result.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
        <section className="analysis-section">
          <h3>Próximas checagens</h3>
          <ul>
            {result.nextChecks.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}

function StatusCard({ title, level }: { title: string; level: ValidationLevel }) {
  return (
    <div className={`metric-card validation-status-card ${level}`}>
      <span>{title}</span>
      <strong>{levelLabel(level)}</strong>
    </div>
  );
}

function formatMetricValue(metric: OperationValidationMetric): string {
  if (typeof metric.value === "string") {
    return metric.value;
  }

  if (!Number.isFinite(metric.value)) {
    return "Ilimitado";
  }

  return metric.label === "Relação risco/retorno"
    ? formatNumber(metric.value)
    : formatCurrency(metric.value);
}

function levelLabel(level: ValidationLevel): string {
  const labels: Record<ValidationLevel, string> = {
    good: "Adequado",
    partial: "Parcial",
    weak: "Fraco",
    invalid: "Inválido",
  };

  return labels[level];
}

function metricStatusClass(status: ValidationMetricStatus): string {
  return `status-${status}`;
}
