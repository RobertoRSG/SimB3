import { SCENARIO_PRESETS } from "../../simulation/scenarioPresets";
import type { ScenarioConfig } from "../../simulation/scenarioTypes";
import type { SimplifiedWorkspaceViewModel } from "../simplifiedWorkspaceViewModel";

export const DEFAULT_SELECTED_SCENARIO_ID = "scenario-calm_sideways";

export function ScenarioQuickSwitch({
  selectedScenarioId,
  scenario,
  onScenarioChange,
}: {
  selectedScenarioId: string | null;
  scenario: SimplifiedWorkspaceViewModel["scenario"];
  onScenarioChange: (scenario: ScenarioConfig) => void;
}) {
  const selectedPresetExists = SCENARIO_PRESETS.some(
    (preset) => preset.id === selectedScenarioId,
  );
  const visibleScenarioId = selectedPresetExists
    ? selectedScenarioId ?? ""
    : selectedScenarioId === null
      ? DEFAULT_SELECTED_SCENARIO_ID
      : "";

  return (
    <section className="scenario-quick-switch">
      <label>
        <span>Cenario</span>
        <select
          value={visibleScenarioId}
          onChange={(event) => {
            const preset = SCENARIO_PRESETS.find((candidate) => candidate.id === event.target.value);
            if (preset) {
              onScenarioChange({ ...preset });
            }
          }}
        >
          <option value="" disabled>
            Selecione um cenario
          </option>
          {SCENARIO_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
        </select>
      </label>

      <div>
        <strong>{scenario.title}</strong>
        <p>{scenario.context}</p>
        <p>{scenario.usefulFor}</p>
        <small>{scenario.syntheticWarning}</small>
      </div>
    </section>
  );
}
