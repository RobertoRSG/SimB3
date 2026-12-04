import type { Simulation } from "../../domain/types";

interface SidebarProps {
  simulations: Simulation[];
  selectedSimulationId: string;
  legacyV1Enabled?: boolean;
  disabled?: boolean;
  onCreateSimulation: () => void;
  onSelectSimulation: (simulationId: string) => void;
  onDeleteSimulation: (simulationId: string) => void;
}

export function Sidebar({
  simulations,
  selectedSimulationId,
  legacyV1Enabled = true,
  disabled = false,
  onCreateSimulation,
  onSelectSimulation,
  onDeleteSimulation,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div>
          <p className="eyebrow">{legacyV1Enabled ? "V1 Beta" : "V2 Operacional"}</p>
          <h2>Simulacoes</h2>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onCreateSimulation}
          aria-label="Nova simulacao"
        >
          +
        </button>
      </div>

      <div className="simulation-list">
        {simulations.map((simulation) => (
          <div
            className={
              simulation.id === selectedSimulationId
                ? "simulation-item-row active"
                : "simulation-item-row"
            }
            key={simulation.id}
          >
            <button
              className="simulation-item"
              type="button"
              disabled={disabled}
              onClick={() => onSelectSimulation(simulation.id)}
            >
              <strong>{simulation.name}</strong>
              <span>{simulation.baseAsset.ticker}</span>
            </button>
            <button
              aria-label={`Remover ${simulation.name}`}
              className="simulation-remove-button"
              disabled={disabled || simulations.length <= 1}
              title={
                simulations.length <= 1
                  ? "Crie outro estudo antes de remover este."
                  : "Remover estudo"
              }
              type="button"
              onClick={() => onDeleteSimulation(simulation.id)}
            >
              x
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}
