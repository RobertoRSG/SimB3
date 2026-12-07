import { formatCurrency } from "../formatters";

interface CheckpointSummary {
  id: string;
  name: string;
  day: number;
  equity: number;
  cashBalance: number;
}

interface CheckpointPanelProps {
  checkpointName: string;
  onCheckpointNameChange: (value: string) => void;
  onCreateCheckpoint: () => void;
  checkpoints: CheckpointSummary[];
  isCreateDisabled?: boolean;
}

export function CheckpointPanel({
  checkpointName,
  onCheckpointNameChange,
  onCreateCheckpoint,
  checkpoints,
  isCreateDisabled = false,
}: CheckpointPanelProps) {
  return (
    <section className="checkpoint-panel" aria-labelledby="checkpoint-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Comparação</p>
          <h2 id="checkpoint-title">Checkpoints</h2>
        </div>
      </div>

      <label className="ticket-field">
        Nome do checkpoint
        <input
          value={checkpointName}
          onChange={(event) => onCheckpointNameChange(event.target.value)}
        />
      </label>

      <button type="button" onClick={onCreateCheckpoint} disabled={isCreateDisabled}>
        Criar checkpoint
      </button>

      <div className="checkpoint-list">
        {checkpoints.map((checkpoint) => (
          <article className="checkpoint-item" key={checkpoint.id}>
            <strong>{checkpoint.name}</strong>
            <span>Dia {checkpoint.day}</span>
            <small>
              Patrimônio {formatCurrency(checkpoint.equity)} | caixa{" "}
              {formatCurrency(checkpoint.cashBalance)}
            </small>
          </article>
        ))}
      </div>
    </section>
  );
}
