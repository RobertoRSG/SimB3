import type { ChangeEvent } from "react";
import type { ThesisDirection, ThesisIntensity, TradeThesis } from "../../domain/types";

interface TradeThesisFormProps {
  thesis: TradeThesis;
  onChange: (thesis: TradeThesis) => void;
}

export function TradeThesisForm({ thesis, onChange }: TradeThesisFormProps) {
  const update = (patch: Partial<TradeThesis>) => {
    onChange({ ...thesis, ...patch, updatedAt: new Date().toISOString() });
  };
  const updateNumber =
    (field: keyof Pick<
      TradeThesis,
      "horizonDays" | "targetPrice" | "invalidationPrice" | "availableCapital" | "maxAcceptableLoss"
    >) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      if (event.target.value.trim() === "") {
        return;
      }

      const value = Number(event.target.value);

      if (!Number.isFinite(value) || value < minimumValueForField(field)) {
        return;
      }

      update({ [field]: value } as Partial<TradeThesis>);
    };

  return (
    <section className="panel trade-thesis-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Tese</p>
          <h2>Tese da operação</h2>
          <p className="muted">
            Defina o que a operação precisa provar antes de comparar resultados e riscos.
          </p>
        </div>
      </div>

      <div className="form-grid thesis-form-grid">
        <label>
          Direção esperada
          <select
            name="direction"
            value={thesis.direction}
            onChange={(event) => update({ direction: event.target.value as ThesisDirection })}
          >
            <option value="bullish">Alta</option>
            <option value="bearish">Queda</option>
            <option value="sideways">Lateral</option>
          </select>
        </label>
        <label>
          Intensidade
          <select
            name="intensity"
            value={thesis.intensity}
            onChange={(event) => update({ intensity: event.target.value as ThesisIntensity })}
          >
            <option value="mild">Leve</option>
            <option value="moderate">Moderada</option>
            <option value="strong">Forte</option>
          </select>
        </label>
        <label>
          Prazo da tese
          <span className="field-hint">Quantidade de dias em que a ideia será avaliada.</span>
          <input
            min="1"
            name="horizonDays"
            type="number"
            value={thesis.horizonDays}
            onChange={updateNumber("horizonDays")}
          />
        </label>
        <label>
          Preço alvo
          <span className="field-hint">Preço em que a tese principal estaria correta.</span>
          <input
            min="0"
            name="targetPrice"
            step="0.01"
            type="number"
            value={thesis.targetPrice}
            onChange={updateNumber("targetPrice")}
          />
        </label>
        <label>
          Preço de invalidação
          <span className="field-hint">Preço em que a tese deixaria de fazer sentido.</span>
          <input
            min="0"
            name="invalidationPrice"
            step="0.01"
            type="number"
            value={thesis.invalidationPrice}
            onChange={updateNumber("invalidationPrice")}
          />
        </label>
        <label>
          Capital disponível
          <span className="field-hint">Limite de capital reservado para este estudo.</span>
          <input
            min="0"
            name="availableCapital"
            step="0.01"
            type="number"
            value={thesis.availableCapital}
            onChange={updateNumber("availableCapital")}
          />
        </label>
        <label>
          Perda máxima aceitável
          <span className="field-hint">Quanto o teste pode perder antes de ser rejeitado.</span>
          <input
            min="0"
            name="maxAcceptableLoss"
            step="0.01"
            type="number"
            value={thesis.maxAcceptableLoss}
            onChange={updateNumber("maxAcceptableLoss")}
          />
        </label>
        <label className="wide-field">
          Notas
          <textarea
            name="notes"
            rows={4}
            value={thesis.notes}
            onChange={(event) => update({ notes: event.target.value })}
          />
        </label>
      </div>
    </section>
  );
}

function minimumValueForField(
  field: keyof Pick<
    TradeThesis,
    "horizonDays" | "targetPrice" | "invalidationPrice" | "availableCapital" | "maxAcceptableLoss"
  >,
): number {
  return field === "horizonDays" ? 1 : 0;
}
