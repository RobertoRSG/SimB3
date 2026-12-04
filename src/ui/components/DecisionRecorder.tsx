import type { FormEvent } from "react";

export type DecisionStatus = "approved" | "rejected" | "review";

export interface DecisionRecorderSavePayload {
  status: DecisionStatus;
  reason: string;
}

export interface DecisionRecorderProps {
  onSave: (decision: DecisionRecorderSavePayload) => void;
}

const decisionLabels: Record<DecisionStatus, string> = {
  approved: "Aprovada para estudo",
  rejected: "Rejeitada",
  review: "Revisar premissas",
};

export function getDecisionStatusLabel(status: DecisionStatus): string {
  return decisionLabels[status];
}

export function DecisionRecorder({ onSave }: DecisionRecorderProps) {
  const submitDecision = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const statusControl = event.currentTarget.elements.namedItem("decisionStatus");
    const reasonControl = event.currentTarget.elements.namedItem("decisionReason");
    const status = getControlValue(statusControl) ?? "approved";
    const reason = getControlValue(reasonControl)?.trim() ?? "";

    if (!isDecisionStatus(status) || !reason) {
      return;
    }

    onSave({ status, reason });
    event.currentTarget.reset();
  };

  return (
    <section className="panel decision-recorder">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Diario</p>
          <h2>Registrar decisão de estudo</h2>
        </div>
        <p className="muted">Salve a leitura da validacao como registro de estudo.</p>
      </div>

      <form className="journal-form" onSubmit={submitDecision}>
        <label htmlFor="decision-status">Status</label>
        <select id="decision-status" name="decisionStatus" defaultValue="approved">
          {Object.entries(decisionLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <label htmlFor="decision-reason">Motivo</label>
        <textarea
          id="decision-reason"
          name="decisionReason"
          placeholder="Registre o motivo da decisao de estudo."
          rows={3}
          required
        />

        <div className="button-row">
          <button type="submit">Salvar decisao</button>
        </div>
      </form>
    </section>
  );
}

function isDecisionStatus(value: string): value is DecisionStatus {
  return value === "approved" || value === "rejected" || value === "review";
}

function getControlValue(control: RadioNodeList | Element | null): string | null {
  if (control && "value" in control && typeof control.value === "string") {
    return control.value;
  }

  return null;
}
