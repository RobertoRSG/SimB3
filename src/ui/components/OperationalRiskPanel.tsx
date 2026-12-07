import { useState } from "react";
import {
  OPERATIONAL_MONTE_CARLO_HORIZONS,
  OPERATIONAL_MONTE_CARLO_SIMULATION_COUNTS,
  type OperationalMonteCarloInput,
  type OperationalMonteCarloParameters,
} from "../../analysis/operationalMonteCarlo";
import type { OperationalAnalysisState } from "../operationalMonteCarloController";
import {
  buildOperationalRiskViewModel,
  type OperationalRiskViewModel,
} from "../operationalRiskViewModel";
import { handleTabKeyboardNavigation } from "../tabKeyboardNavigation";
import { OperationalRiskChart } from "./OperationalRiskChart";
import { OperationalRiskHistogram } from "./OperationalRiskHistogram";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export interface OperationalRiskPanelProps {
  state: OperationalAnalysisState;
  input: OperationalMonteCarloInput;
  hasPendingOrders: boolean;
  parameters: OperationalMonteCarloParameters;
  onParametersChange: (next: OperationalMonteCarloParameters) => void;
  onRecalculate: () => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

type SecondaryTab = "distribution" | "bands";
const SECONDARY_TABS = ["distribution", "bands"] as const;

export function OperationalRiskPanel({
  state,
  input,
  hasPendingOrders,
  parameters,
  onParametersChange,
  onRecalculate,
  onOpenGuideTopic,
}: OperationalRiskPanelProps) {
  const [secondaryTab, setSecondaryTab] = useState<SecondaryTab>("distribution");
  const viewModel = buildOperationalRiskViewModel(state, {
    initialCapital: input.account.initialCapital,
    hasPendingOrders,
  });
  const hasResult = viewModel.chartPoints.length > 0;
  const terminalPoint = viewModel.chartPoints[viewModel.chartPoints.length - 1];

  return (
    <section className="operational-risk-panel" aria-labelledby="operational-risk-title">
      <header className="operational-risk-header">
        <div>
          <p className="v2-section-kicker">Análise probabilística da carteira</p>
          <h2 id="operational-risk-title">Risco e sobrevivência</h2>
        </div>
        <div className="operational-risk-status" aria-live="polite">
          <span>{viewModel.baseDayLabel}</span>
          <strong>{viewModel.statusLabel}</strong>
        </div>
        <div className="operational-risk-horizons" aria-label="Horizonte da projeção">
          {OPERATIONAL_MONTE_CARLO_HORIZONS.map((durationDays) => (
            <button
              type="button"
              key={durationDays}
              aria-pressed={parameters.durationDays === durationDays}
              onClick={() => onParametersChange({ ...parameters, durationDays })}
            >
              {durationDays}d
            </button>
          ))}
        </div>
        <button
          type="button"
          className="secondary-button operational-risk-recalculate"
          onClick={onRecalculate}
          disabled={state.status === "running"}
        >
          Recalcular
        </button>
      </header>

      {onOpenGuideTopic ? (
        <div>
          <GuideTopicLink topicId="operational-risk-paths" onOpen={onOpenGuideTopic}>
            Entenda os caminhos possíveis da carteira
          </GuideTopicLink>
          <GuideTopicLink topicId="risk-loss-bands" onOpen={onOpenGuideTopic}>
            Entenda as faixas de perda
          </GuideTopicLink>
          <GuideTopicLink topicId="risk-percentiles-p5" onOpen={onOpenGuideTopic}>
            Entenda P5, mediana e distribuição terminal
          </GuideTopicLink>
          <GuideTopicLink topicId="expected-shortfall" onOpen={onOpenGuideTopic}>
            Entenda o expected shortfall
          </GuideTopicLink>
          <GuideTopicLink topicId="survival-corridor" onOpen={onOpenGuideTopic}>
            Entenda o corredor de sobrevivência
          </GuideTopicLink>
          {hasPendingOrders ? (
            <GuideTopicLink topicId="pending-orders-risk-exclusion" onOpen={onOpenGuideTopic}>
              Entenda por que ordens pendentes ficam fora
            </GuideTopicLink>
          ) : null}
        </div>
      ) : null}

      {viewModel.progress ? (
        <div
          className="operational-risk-progress"
          role="progressbar"
          aria-label="Progresso da análise"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={viewModel.progress.value * 100}
        >
          <span style={{ width: viewModel.progress.label }} />
          <strong>{viewModel.progress.label}</strong>
        </div>
      ) : null}

      {viewModel.message ? (
        <p
          className={`operational-risk-message is-${state.status}`}
          role={state.status === "error" ? "alert" : undefined}
          aria-live={state.status === "error" ? "assertive" : undefined}
        >
          {viewModel.message}
        </p>
      ) : null}

      {viewModel.pendingOrdersNotice ? (
        <p className="operational-risk-pending-notice">{viewModel.pendingOrdersNotice}</p>
      ) : null}

      {hasResult ? (
        <>
          <div className="operational-risk-bands" aria-label="Faixas de perda">
            {viewModel.bands.map((band) => (
              <article className={`operational-risk-band is-${band.tone}`} key={band.id}>
                <header>
                  <span>{band.label}</span>
                  <small>Limite {band.lossLabel}</small>
                </header>
                <strong className="operational-risk-band-touch">{band.touch}</strong>
                <p>
                  {band.touch} das trajetórias tocaram {band.label.toLocaleLowerCase("pt-BR")}
                </p>
                <dl>
                  <div>
                    <dt>Terminou abaixo</dt>
                    <dd>{band.endBelow}</dd>
                  </div>
                  <div>
                    <dt>Recuperação entre trajetórias que tocaram a faixa</dt>
                    <dd>{band.recovery}</dd>
                  </div>
                  <div>
                    <dt>Primeiro toque mediano</dt>
                    <dd>{band.firstTouch}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          <OperationalRiskChart viewModel={viewModel} />

          <div className="operational-risk-tail" aria-label="Resumo da cauda">
            {viewModel.tailCards.map((card) => (
              <article key={card.label}>
                <span>{card.label}</span>
                <strong>{card.value}</strong>
                <small>{card.detail}</small>
              </article>
            ))}
          </div>

          <div className="operational-risk-secondary-tabs">
            <div role="tablist" aria-label="Leituras secundárias de risco">
              <button
                type="button"
                role="tab"
                id="risk-distribution-tab"
                aria-controls="risk-distribution-panel"
                aria-selected={secondaryTab === "distribution"}
                tabIndex={secondaryTab === "distribution" ? 0 : -1}
                onClick={() => setSecondaryTab("distribution")}
                onKeyDown={(event) =>
                  handleTabKeyboardNavigation({
                    event,
                    tabs: SECONDARY_TABS,
                    currentIndex: 0,
                    onActivate: setSecondaryTab,
                  })
                }
              >
                Distribuição final
              </button>
              <button
                type="button"
                role="tab"
                id="risk-bands-tab"
                aria-controls="risk-bands-panel"
                aria-selected={secondaryTab === "bands"}
                tabIndex={secondaryTab === "bands" ? 0 : -1}
                onClick={() => setSecondaryTab("bands")}
                onKeyDown={(event) =>
                  handleTabKeyboardNavigation({
                    event,
                    tabs: SECONDARY_TABS,
                    currentIndex: 1,
                    onActivate: setSecondaryTab,
                  })
                }
              >
                Detalhes das faixas
              </button>
            </div>
            <div
              id="risk-distribution-panel"
              role="tabpanel"
              aria-labelledby="risk-distribution-tab"
              hidden={secondaryTab !== "distribution"}
            >
              {terminalPoint ? (
                <OperationalRiskHistogram
                  bins={viewModel.histogramBins}
                  markers={{
                    initialCapital: viewModel.initialCapital,
                    percentile5: terminalPoint.p5,
                    median: terminalPoint.p50,
                  }}
                />
              ) : null}
            </div>
            <div
              id="risk-bands-panel"
              role="tabpanel"
              aria-labelledby="risk-bands-tab"
              hidden={secondaryTab !== "bands"}
            >
              <RiskBandsTable bands={viewModel.bands} />
            </div>
          </div>
        </>
      ) : null}

      <details className="operational-risk-advanced">
        <summary>Configurações avançadas</summary>
        <div>
          <label>
            Simulações
            <select
              value={parameters.simulationCount}
              onChange={(event) =>
                onParametersChange({
                  ...parameters,
                  simulationCount: Number(event.currentTarget.value),
                })
              }
            >
              {OPERATIONAL_MONTE_CARLO_SIMULATION_COUNTS.map((count) => (
                <option value={count} key={count}>
                  {count.toLocaleString("pt-BR")}
                </option>
              ))}
            </select>
          </label>
          <label>
            Seed
            <input
              type="number"
              step={1}
              value={parameters.seed}
              onChange={(event) => {
                const seed = Number(event.currentTarget.value);
                if (Number.isInteger(seed)) {
                  onParametersChange({ ...parameters, seed });
                }
              }}
            />
          </label>
          <p>
            A projeção usa a carteira confirmada, correlação sintética e precificação teórica das opções.
          </p>
        </div>
      </details>

      <p className="operational-risk-disclaimer">
        Dados e trajetórias sintéticos para estudo. Esta leitura não recomenda operações ou investimentos.
      </p>
    </section>
  );
}

function RiskBandsTable({ bands }: { bands: OperationalRiskViewModel["bands"] }) {
  return (
    <table className="operational-risk-bands-table">
      <thead>
        <tr>
          <th>Faixa</th>
          <th>Toque</th>
          <th>Terminou abaixo</th>
          <th>Recuperação entre trajetórias que tocaram a faixa</th>
          <th>Primeiro toque</th>
        </tr>
      </thead>
      <tbody>
        {bands.map((band) => (
          <tr key={band.id}>
            <th scope="row">{band.label}</th>
            <td>{band.touch}</td>
            <td>{band.endBelow}</td>
            <td>{band.recovery}</td>
            <td>{band.firstTouch}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
