import type { ExerciseComparisonResult } from "../../pricing/exerciseComparison";
import type { PricePoint } from "../../simulation/scenarioTypes";
import { formatCurrency, formatNumber } from "../formatters";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface ExerciseComparisonProps {
  result: ExerciseComparisonResult;
  point: PricePoint | null;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function ExerciseComparison({ result, point, onOpenGuideTopic }: ExerciseComparisonProps) {
  return (
    <section
      className="panel exercise-panel"
      aria-labelledby="exercise-comparison-title"
    >
      <div className="panel-header">
        <div>
          <p className="eyebrow">Exercicio</p>
          <h2 id="exercise-comparison-title">Exercicio vs encerramento</h2>
          <p className="muted">
            Compara liquidação teórica da opção com encerramento teórico. Não é recomendação.
          </p>
        </div>
        <p className="muted">
          {point
            ? `Ponto avaliado: dia ${point.day}, preco ${formatCurrency(point.underlyingPrice)}.`
            : "Sem caminho temporal para avaliar."}
        </p>
      </div>
      {onOpenGuideTopic ? (
        <GuideTopicLink topicId="exercise-vs-close" onOpen={onOpenGuideTopic}>
          Entenda exercicio e encerramento teoricos
        </GuideTopicLink>
      ) : null}

      <div className="metric-grid">
        <div className="metric-card">
          <span>Exercicio teorico</span>
          <strong>{formatCurrency(result.totals.exerciseValue)}</strong>
        </div>
        <div className="metric-card">
          <span>Encerramento teorico</span>
          <strong>{formatCurrency(result.totals.closeValue)}</strong>
        </div>
        <div className="metric-card">
          <span>Diferenca</span>
          <strong>{formatCurrency(result.totals.difference)}</strong>
        </div>
      </div>

      {result.rows.length > 0 ? (
        <div className="comparison-table-wrap">
          <table className="comparison-table">
            <thead>
              <tr>
                <th scope="col">Perna</th>
                <th scope="col">Tipo</th>
                <th scope="col">Operação</th>
                <th scope="col">Quantidade</th>
                <th scope="col">Strike</th>
                <th scope="col">Dias até venc.</th>
                <th scope="col">Exercicio</th>
                <th scope="col">Encerramento</th>
                <th scope="col">Dif.</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.legId}>
                  <th scope="row">{row.legId}</th>
                  <td>{row.assetClass.toUpperCase()}</td>
                  <td>{row.side === "buy" ? "Compra" : "Venda"}</td>
                  <td>{formatNumber(row.quantity)}</td>
                  <td>{formatCurrency(row.strike)}</td>
                  <td>{row.expirationDay} dias</td>
                  <td>{formatCurrency(row.exerciseValue)}</td>
                  <td>{formatCurrency(row.closeValue)}</td>
                  <td>{formatCurrency(row.difference)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">
          A carteira ativa não possui calls ou puts válidas para comparar. Adicione uma opção com
          strike e dias até vencimento para ver esta análise.
        </p>
      )}

      <p className="model-note">
        Comparação teórica para estudo: exercício usa apenas valor intrínseco, enquanto
        encerramento usa marcação a mercado Black-Scholes europeia. A Beta não modela exercício
        antecipado americano e não recomenda decisão operacional.
      </p>
    </section>
  );
}
