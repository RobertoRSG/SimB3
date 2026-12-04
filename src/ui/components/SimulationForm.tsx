import type { Simulation } from "../../domain/types";
import { formatCompactPercent, formatPercent } from "../formatters";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface SimulationFormProps {
  simulation: Simulation;
  onChange: (simulation: Simulation) => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function SimulationForm({
  simulation,
  onChange,
  onOpenGuideTopic,
}: SimulationFormProps) {
  const update = (patch: Partial<Simulation>) => {
    onChange({ ...simulation, ...patch });
  };

  const updateBaseAsset = (patch: Partial<Simulation["baseAsset"]>) => {
    update({
      baseAsset: {
        ...simulation.baseAsset,
        ...patch,
      },
    });
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Parametros</p>
          <h2>Simulacao</h2>
        </div>
        <span className="muted">
          {formatPercent(simulation.defaultVolatility)} volatilidade padrão
        </span>
      </div>

      <div className="form-grid">
        <label>
          Nome
          <input
            value={simulation.name}
            onChange={(event) => update({ name: event.target.value })}
          />
        </label>
        <label>
          Ticker
          <input
            value={simulation.baseAsset.ticker}
            onChange={(event) =>
              updateBaseAsset({
                ticker: event.target.value.toUpperCase(),
                name: `${event.target.value.toUpperCase()} sintetica`,
              })
            }
          />
        </label>
        <label>
          Preco inicial
          <input
            min="0.01"
            step="0.01"
            type="number"
            value={simulation.baseAsset.initialPrice}
            onChange={(event) =>
              updateBaseAsset({ initialPrice: Number(event.target.value) })
            }
          />
        </label>
        <label>
          Taxa livre de risco
          <span className="field-hint">
            Juros anual usado no preço teórico das opções.
          </span>
          <output
            className="simulation-readonly-value"
            data-testid="simulation-risk-free-rate"
            aria-label="Taxa livre de risco vigente"
          >
            {formatCompactPercent(simulation.riskFreeRate)}
          </output>
          {onOpenGuideTopic ? (
            <GuideTopicLink topicId="risk-free-rate" onOpen={onOpenGuideTopic}>
              Ajustar em Guia e configurações
            </GuideTopicLink>
          ) : null}
        </label>
        <label>
          Volatilidade padrão
          <span className="field-hint">
            Estimativa de oscilação anual quando a perna não tem volatilidade própria.
          </span>
          <input
            min="0"
            step="0.01"
            type="number"
            value={simulation.defaultVolatility}
            onChange={(event) => update({ defaultVolatility: Number(event.target.value) })}
          />
        </label>
      </div>
    </section>
  );
}
