import { formatCurrency } from "../formatters";

export function SimulationHeader({
  studyName,
  assetTicker,
  initialPrice,
  strategyName,
  scenarioName,
  durationDays,
  dataStatus,
  onDurationDaysChange,
}: {
  studyName: string;
  assetTicker: string;
  initialPrice: number;
  strategyName: string;
  scenarioName: string;
  durationDays: number;
  dataStatus: string;
  onDurationDaysChange: (value: string) => void;
}) {
  return (
    <header className="simulation-header">
      <div>
        <p className="eyebrow">Simulação</p>
        <h1>{studyName}</h1>
      </div>
      <dl className="simulation-header-context">
        <div>
          <dt>Ativo</dt>
          <dd>{assetTicker}</dd>
        </div>
        <div>
          <dt>Preço inicial</dt>
          <dd>{formatCurrency(initialPrice)}</dd>
        </div>
        <div>
          <dt>Estratégia</dt>
          <dd>{strategyName}</dd>
        </div>
        <div>
          <dt>Cenário</dt>
          <dd title={scenarioName}>{scenarioName}</dd>
        </div>
      </dl>
      <label className="simulation-period-control">
        <span>Período</span>
        <input
          aria-label="Período da simulação em dias"
          min={1}
          max={252}
          type="number"
          value={durationDays}
          onChange={(event) => onDurationDaysChange(event.target.value)}
        />
        <small>dias</small>
      </label>
      <span className="data-status">{dataStatus}</span>
    </header>
  );
}
