import type { ScenarioMatrixViewModel } from "../../analysis/scenarioMatrix";
import { formatCurrency, formatPercent } from "../formatters";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface ScenarioMatrixPanelProps {
  matrix: ScenarioMatrixViewModel;
  selectedScenarioId: string | null;
  onSelectScenario: (scenarioId: string) => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function ScenarioMatrixPanel({
  matrix,
  selectedScenarioId,
  onSelectScenario,
  onOpenGuideTopic,
}: ScenarioMatrixPanelProps) {
  const summary = matrix.summary;

  return (
    <section className="panel scenario-matrix-panel" aria-labelledby="scenario-matrix-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Cenários simulados</p>
          <h2 id="scenario-matrix-title">Comparação de cenários</h2>
        </div>
        <strong>
          {summary.positiveScenarios}/{summary.totalScenarios}
        </strong>
      </div>
      {onOpenGuideTopic ? (
        <GuideTopicLink topicId="scenario-comparison" onOpen={onOpenGuideTopic}>
          Entenda a comparação de cenários
        </GuideTopicLink>
      ) : null}

      <p className="muted">{summary.summaryText}</p>

      <dl className="scenario-matrix-summary">
        <div>
          <dt>Positivos</dt>
          <dd>{summary.positiveScenarios}</dd>
        </div>
        <div>
          <dt>Negativos</dt>
          <dd>{summary.negativeScenarios}</dd>
        </div>
        <div>
          <dt>Neutros</dt>
          <dd>{summary.neutralScenarios}</dd>
        </div>
        <div>
          <dt>Padrão</dt>
          <dd>{summary.dominantPattern}</dd>
        </div>
      </dl>

      <table className="scenario-matrix-table" aria-label="Comparação de cenários">
        <thead>
          <tr>
            <th scope="col">Cenário simulado</th>
            <th scope="col">Resultado</th>
            <th scope="col">Retorno</th>
            <th scope="col">Drawdown</th>
            <th scope="col">Leitura</th>
            <th scope="col">Detalhar</th>
          </tr>
        </thead>
        <tbody>
          {matrix.rows.map((row) => {
            const isSelected = row.scenarioId === selectedScenarioId;

            return (
              <tr className={isSelected ? "is-selected" : undefined} key={row.scenarioId}>
                <th scope="row">
                  <strong>{row.scenarioName}</strong>
                  <span>{row.scenarioBehavior}</span>
                </th>
                <td>{formatCurrency(row.finalResult)}</td>
                <td>{formatOptionalPercent(row.returnPercent)}</td>
                <td>
                  {formatCurrency(row.maxDrawdownAmount)}
                  {row.maxDrawdownPercent === null
                    ? null
                    : ` (${formatPercent(row.maxDrawdownPercent)})`}
                </td>
                <td>
                  <strong>{row.statusLabel}</strong>
                  <span>{row.interpretation}</span>
                </td>
                <td>
                  <button
                    aria-pressed={isSelected}
                    className={`scenario-matrix-action${isSelected ? " is-selected" : ""}`}
                    type="button"
                    onClick={() => onSelectScenario(row.scenarioId)}
                  >
                    Usar no gráfico
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function formatOptionalPercent(value: number | null): string {
  return value === null ? "-" : formatPercent(value);
}
