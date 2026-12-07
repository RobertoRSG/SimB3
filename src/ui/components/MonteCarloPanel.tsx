import {
  MAX_MONTE_CARLO_SIMULATIONS,
  MIN_MONTE_CARLO_SIMULATIONS,
  type MonteCarloParametersViewModel,
  type MonteCarloViewModel,
} from "../monteCarloViewModel";
import { MonteCarloHistogram } from "./MonteCarloHistogram";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface MonteCarloPanelProps {
  viewModel: MonteCarloViewModel;
  parameters?: MonteCarloParametersViewModel;
  onParametersChange?: (parameters: MonteCarloParametersViewModel) => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

export function MonteCarloPanel({
  viewModel,
  parameters,
  onParametersChange,
  onOpenGuideTopic,
}: MonteCarloPanelProps) {
  const canEditParameters = Boolean(parameters && onParametersChange);

  return (
    <section className="panel monte-carlo-panel" aria-labelledby="monte-carlo-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Monte Carlo</p>
          <h2 id="monte-carlo-title">{viewModel.title}</h2>
          <p className="muted">{viewModel.subtitle}</p>
        </div>
      </div>
      {onOpenGuideTopic ? (
        <GuideTopicLink topicId="v1-monte-carlo" onOpen={onOpenGuideTopic}>
          Entenda o Monte Carlo da V1
        </GuideTopicLink>
      ) : null}

      <p className="monte-carlo-parameters">{viewModel.parameterSummary}</p>

      {canEditParameters && parameters && onParametersChange ? (
        <div className="monte-carlo-controls" aria-label="Premissas do Monte Carlo">
          <NumberField
            label="Simulações"
            min={MIN_MONTE_CARLO_SIMULATIONS}
            max={MAX_MONTE_CARLO_SIMULATIONS}
            step={100}
          value={parameters.simulationCount}
          onChange={(value) =>
              onParametersChange({
                ...parameters,
                simulationCount: normalizeMonteCarloNumberInput(
                  String(value),
                  MIN_MONTE_CARLO_SIMULATIONS,
                  MAX_MONTE_CARLO_SIMULATIONS,
                  true,
                ) ?? parameters.simulationCount,
              })
          }
          />
          <NumberField
            label="Seed"
            step={1}
            value={parameters.seed}
            onChange={(value) => onParametersChange({ ...parameters, seed: Math.round(value) })}
          />
          <NumberField
            label="Drift anual"
            step={1}
            suffix="%"
            value={parameters.driftAnnual * 100}
            onChange={(value) => onParametersChange({ ...parameters, driftAnnual: value / 100 })}
          />
          <NumberField
            label="Volatilidade anual"
            min={0}
            step={1}
            suffix="%"
            value={parameters.volatilityAnnual * 100}
            onChange={(value) =>
              onParametersChange({ ...parameters, volatilityAnnual: value / 100 })
            }
          />
          <NumberField
            label="Dias"
            min={1}
            step={1}
          value={parameters.durationDays}
          onChange={(value) =>
              onParametersChange({
                ...parameters,
                durationDays:
                  normalizeMonteCarloNumberInput(String(value), 1, undefined, true) ??
                  parameters.durationDays,
              })
            }
          />
        </div>
      ) : null}

      {viewModel.emptyMessage ? (
        <p className="empty-state">{viewModel.emptyMessage}</p>
      ) : (
        <>
          <dl className="monte-carlo-cards">
            {viewModel.cards.map((card) => (
              <div className={`monte-carlo-card tone-${card.tone}`} key={card.label}>
                <dt>{card.label}</dt>
                <dd>{card.value}</dd>
              </div>
            ))}
          </dl>
          <p className="monte-carlo-reading">{viewModel.reading}</p>
          <MonteCarloHistogram bins={viewModel.histogramBins} markers={viewModel.markers} />
        </>
      )}
    </section>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="monte-carlo-control">
      <span>{label}</span>
      <span className="monte-carlo-control-input">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(event) => {
            const rawValue = event.currentTarget.value;

            if (rawValue.trim() === "") {
              return;
            }

            const nextValue = Number(rawValue);

            if (Number.isFinite(nextValue)) {
              onChange(nextValue);
            }
          }}
        />
        {suffix ? <small>{suffix}</small> : null}
      </span>
    </label>
  );
}

export function normalizeMonteCarloNumberInput(
  rawValue: string,
  min?: number,
  max?: number,
  round = false,
): number | null {
  if (rawValue.trim() === "") {
    return null;
  }

  const parsedValue = Number(rawValue);

  if (!Number.isFinite(parsedValue)) {
    return null;
  }

  const roundedValue = round ? Math.round(parsedValue) : parsedValue;
  const minBoundedValue = min === undefined ? roundedValue : Math.max(roundedValue, min);

  return max === undefined ? minBoundedValue : Math.min(minBoundedValue, max);
}
