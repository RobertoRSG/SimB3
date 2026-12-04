import type { OperationalTimelineViewModel } from "../operationalTimelineViewModel";

interface OperationalTimelinePanelProps {
  viewModel: OperationalTimelineViewModel;
  onExpand?: () => void;
}

export function OperationalTimelinePanel({
  viewModel,
  onExpand,
}: OperationalTimelinePanelProps) {
  return (
    <section className="operational-timeline-panel" aria-labelledby="operational-timeline-title">
      <div className="panel-header operational-timeline-header">
        <div>
          <p className="eyebrow">Replay</p>
          <h2 id="operational-timeline-title">Timeline operacional</h2>
        </div>
        {onExpand ? (
          <button type="button" className="timeline-expand-button" onClick={onExpand}>
            Expandir
          </button>
        ) : null}
      </div>

      <ol className="operational-event-list">
        {viewModel.events.map((event) => (
          <li key={event.id}>
            <strong>{event.dayLabel}</strong>
            <span>{event.label}</span>
            <small>{event.detail}</small>
          </li>
        ))}
      </ol>
    </section>
  );
}
