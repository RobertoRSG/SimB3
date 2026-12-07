import { useEffect, useMemo, useState } from "react";
import { validateScenarioConfig } from "../../domain/validation";
import { SCENARIO_PRESETS } from "../../simulation/scenarioPresets";
import type { ScenarioConfig } from "../../simulation/scenarioTypes";
import type { Simulation } from "../../domain/types";
import { formatNumber, formatPercent } from "../formatters";
import {
  buildScenarioRawFields,
  buildScenarioPreviewRows,
  findScenarioForSimulation,
  formatScenarioNumberInput,
  getGuidedMetadataForScenario,
  hasLocalScenarioEdits,
  parseScenarioRawFields,
  parseScenarioNumberField,
  type ScenarioNumberField,
  type ScenarioRawFields,
} from "../scenarioViewModel";

interface ScenarioPanelProps {
  simulation: Simulation;
  initialPrice: number;
  onScenarioChange: (scenario: ScenarioConfig) => void;
}

interface NumberFieldProps {
  label: string;
  field: ScenarioNumberField;
  hint?: string;
  min?: string;
  rawFields: ScenarioRawFields;
  step: string;
  onChange: (field: ScenarioNumberField, value: string) => void;
  onBlur: (field: ScenarioNumberField) => void;
}

export function ScenarioPanel({
  simulation,
  initialPrice,
  onScenarioChange,
}: ScenarioPanelProps) {
  const [selectedScenario, setSelectedScenario] = useState(() =>
    findScenarioForSimulation(simulation),
  );
  const [rawFields, setRawFields] = useState(() =>
    buildScenarioRawFields(findScenarioForSimulation(simulation)),
  );

  useEffect(() => {
    const nextScenario = findScenarioForSimulation(simulation);
    setSelectedScenario(nextScenario);
    setRawFields(buildScenarioRawFields(nextScenario));
  }, [simulation.id, simulation.scenarioId]);

  const previewScenario = useMemo(
    () => parseScenarioRawFields(selectedScenario, rawFields),
    [rawFields, selectedScenario],
  );
  const hasLocalEdits = hasLocalScenarioEdits(selectedScenario, previewScenario);
  const validationErrors = validateScenarioConfig(previewScenario);
  const previewResult = useMemo(() => {
    try {
      return {
        rows: buildScenarioPreviewRows(previewScenario, initialPrice),
        error: null,
      };
    } catch (error) {
      return {
        rows: [],
        error:
          error instanceof Error
            ? error.message
            : "Não foi possível gerar o caminho sintético.",
      };
    }
  }, [initialPrice, previewScenario]);

  const selectedPresetId = SCENARIO_PRESETS.some((preset) => preset.id === selectedScenario.id)
    ? selectedScenario.id
    : "";
  const guidedMetadata = getGuidedMetadataForScenario(selectedScenario);

  const selectPreset = (presetId: string) => {
    const preset = SCENARIO_PRESETS.find((candidate) => candidate.id === presetId);

    if (!preset) {
      return;
    }

    const nextScenario = { ...preset };
    setSelectedScenario(nextScenario);
    setRawFields(buildScenarioRawFields(nextScenario));
    onScenarioChange(nextScenario);
  };

  const updateNumberField = (field: ScenarioNumberField, value: string) => {
    setRawFields((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const normalizeNumberField = (field: ScenarioNumberField) => {
    setRawFields((current) => ({
      ...current,
      [field]: formatScenarioNumberInput(parseScenarioNumberField(field, current[field]), field),
    }));
  };

  const resetToPreset = () => {
    setRawFields(buildScenarioRawFields(selectedScenario));
  };

  return (
    <section className="panel scenario-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Cenarios</p>
          <h2>Cenario sintetico</h2>
        </div>
        <span className="muted">Selecionado: {selectedScenario.name}</span>
      </div>

      <div className="scenario-note-row">
        <p className="muted">
          Edicoes manuais afetam apenas o preview desta tela. O preset selecionado e salvo na
          simulacao.
        </p>
        {hasLocalEdits ? (
          <button type="button" onClick={resetToPreset}>
            Restaurar preset
          </button>
        ) : null}
      </div>

      <div className="guided-scenario-copy">
        <strong>{guidedMetadata.title}</strong>
        <p>{guidedMetadata.context}</p>
        <p>{guidedMetadata.expectedBehavior}</p>
        <p>{guidedMetadata.volatilityRead}</p>
        {guidedMetadata.eventMarker ? <p>{guidedMetadata.eventMarker}</p> : null}
        <p>{guidedMetadata.usefulFor}</p>
        <p className="muted">{guidedMetadata.disclaimer}</p>
      </div>

      <div className="form-grid scenario-form-grid">
        <label>
          Preset
          <select
            value={selectedPresetId}
            onChange={(event) => selectPreset(event.target.value)}
          >
            {SCENARIO_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </label>
        <ScenarioNumberInput
          field="durationDays"
          label="Duracao (dias)"
          min="1"
          rawFields={rawFields}
          step="1"
          onBlur={normalizeNumberField}
          onChange={updateNumberField}
        />
        <ScenarioNumberInput
          field="driftAnnual"
          label="Drift anual (%)"
          hint="Tendência média do ativo no caminho sintético."
          rawFields={rawFields}
          step="0.1"
          onBlur={normalizeNumberField}
          onChange={updateNumberField}
        />
        <ScenarioNumberInput
          field="volatilityAnnual"
          label="Volatilidade anual (%)"
          hint="Tamanho esperado das oscilações ao longo dos dias."
          min="0"
          rawFields={rawFields}
          step="0.1"
          onBlur={normalizeNumberField}
          onChange={updateNumberField}
        />
        <ScenarioNumberInput
          field="shockDay"
          label="Dia do choque"
          min="0"
          rawFields={rawFields}
          step="1"
          onBlur={normalizeNumberField}
          onChange={updateNumberField}
        />
        <ScenarioNumberInput
          field="shockPercent"
          label="Choque (%)"
          hint="Movimento pontual aplicado no dia escolhido."
          rawFields={rawFields}
          step="0.1"
          onBlur={normalizeNumberField}
          onChange={updateNumberField}
        />
        <ScenarioNumberInput
          field="volatilityShiftPercent"
          label="Ajuste de volatilidade (%)"
          hint="Mudança aplicada à volatilidade depois do choque."
          rawFields={rawFields}
          step="0.1"
          onBlur={normalizeNumberField}
          onChange={updateNumberField}
        />
      </div>

      {validationErrors.length > 0 ? (
        <ul className="scenario-errors">
          {validationErrors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
      {previewResult.error ? (
        <p className="status-message">{previewResult.error}</p>
      ) : null}

      <div className="scenario-preview">
        <div>
          <p className="eyebrow">Preview</p>
          <h3>Caminho do ativo</h3>
        </div>
        <div className="scenario-preview-table-wrap">
          <table className="scenario-preview-table">
            <thead>
              <tr>
                <th>Dia</th>
                <th>Preço</th>
                <th>Volatilidade</th>
              </tr>
            </thead>
            <tbody>
              {previewResult.rows.map((row) => (
                <tr key={row.day}>
                  <td>{row.day}</td>
                  <td>{formatNumber(row.underlyingPrice)}</td>
                  <td>{formatPercent(row.volatilityAnnual)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function ScenarioNumberInput({
  label,
  field,
  hint,
  min,
  rawFields,
  step,
  onBlur,
  onChange,
}: NumberFieldProps) {
  return (
    <label>
      {label}
      {hint ? <span className="field-hint">{hint}</span> : null}
      <input
        min={min}
        step={step}
        type="number"
        value={rawFields[field]}
        onBlur={() => onBlur(field)}
        onChange={(event) => onChange(field, event.target.value)}
      />
    </label>
  );
}
