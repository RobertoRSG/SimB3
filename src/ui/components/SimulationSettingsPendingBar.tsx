export interface SimulationSettingsPendingBarProps {
  pendingCount: number;
  hasErrors: boolean;
  canEdit: boolean;
  onDiscard: () => void;
  onReview: () => void;
}

export function SimulationSettingsPendingBar({
  pendingCount,
  hasErrors,
  canEdit,
  onDiscard,
  onReview,
}: SimulationSettingsPendingBarProps) {
  const hasPendingChanges = pendingCount > 0;
  return (
    <aside
      className="simulation-settings-pending-bar"
      aria-label="Alterações pendentes"
    >
      <div className="simulation-settings-pending-message" role="status" aria-live="polite">
        <strong>
          {hasPendingChanges
            ? `${pendingCount} ${pendingCount === 1 ? "alteração pendente" : "alterações pendentes"}`
            : "Nenhuma alteração pendente"}
        </strong>
        <span>
          {hasErrors
            ? "Corrija os valores bloqueados antes de revisar."
            : "As mudanças continuam em rascunho até serem aplicadas."}
        </span>
      </div>
      <div className="simulation-settings-pending-actions">
        <button type="button" disabled={!hasPendingChanges || !canEdit} onClick={onDiscard}>
          Descartar alterações
        </button>
        <button
          type="button"
          className="primary"
          disabled={!hasPendingChanges || hasErrors || !canEdit}
          onClick={onReview}
        >
          Revisar e aplicar
        </button>
      </div>
    </aside>
  );
}
