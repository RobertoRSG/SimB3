import type { StrategyPresetId } from "../../strategies/strategyPresetTypes";
import { STRATEGY_PRESETS } from "../../strategies/strategyPresets";

interface StrategyPresetPickerProps {
  onApplyPreset: (presetId: StrategyPresetId) => void;
}

export function StrategyPresetPicker({ onApplyPreset }: StrategyPresetPickerProps) {
  return (
    <section className="panel preset-picker" aria-labelledby="preset-picker-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Estratégias prontas</p>
          <h2 id="preset-picker-title">Aplicar em nova carteira</h2>
        </div>
        <p className="muted">Estruturas sintéticas para estudo, sem recomendação operacional.</p>
      </div>

      <div className="preset-grid">
        {STRATEGY_PRESETS.map((preset) => (
          <article className="preset-card" key={preset.id}>
            <div>
              <h3>{preset.name}</h3>
              <p>{preset.objective}</p>
            </div>
            <p className="preset-warning">{preset.warning}</p>
            <button type="button" onClick={() => onApplyPreset(preset.id)}>
              Aplicar
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
