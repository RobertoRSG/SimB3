export interface SimulationDayIndicatorProps {
  currentDay: number;
  endDay: number | null;
}

export function SimulationDayIndicator({ currentDay, endDay }: SimulationDayIndicatorProps) {
  if (endDay === null || endDay <= 0) {
    return (
      <div className="simulation-day-indicator">
        <span>Dia da simulação</span>
        <strong>Dia {currentDay}</strong>
      </div>
    );
  }

  const percent = Math.min(100, Math.max(0, Math.round((currentDay / endDay) * 100)));

  return (
    <div className="simulation-day-indicator">
      <span>Dia da simulação</span>
      <strong>
        {currentDay} <small>/ {endDay}</small>
      </strong>
      <div
        className="simulation-day-progress"
        role="progressbar"
        aria-valuenow={currentDay}
        aria-valuemin={0}
        aria-valuemax={endDay}
        aria-label="Progresso do segmento de mercado"
      >
        <div className="simulation-day-progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
