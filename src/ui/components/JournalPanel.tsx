import { type FormEvent, useMemo, useState } from "react";
import type { JournalEntry } from "../../domain/types";
import { buildJournalItems } from "../journalViewModel";

export interface JournalPanelProps {
  entries: JournalEntry[];
  simulationId: string;
  onAddNote: (content: string) => void;
}

export function JournalPanel({ entries, simulationId, onAddNote }: JournalPanelProps) {
  const items = useMemo(
    () => buildJournalItems(entries, simulationId),
    [entries, simulationId],
  );
  const [draft, setDraft] = useState("");

  const submitNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!draft.trim()) {
      return;
    }

    onAddNote(draft);
    setDraft("");
  };

  return (
    <section className="panel journal-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Diario</p>
          <h2>Diario da simulacao</h2>
        </div>
        <p className="muted">Registre teses, dúvidas e eventos relevantes da simulação.</p>
      </div>

      <form className="journal-form" onSubmit={submitNote}>
        <label htmlFor="journal-note">Nota manual</label>
        <textarea
          id="journal-note"
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          placeholder="Registre tese, observacao ou decisao para esta simulacao."
          rows={3}
        />
        <div className="button-row">
          <button type="submit" disabled={!draft.trim()}>
            Adicionar nota
          </button>
        </div>
      </form>

      <div className="journal-list" aria-label="Registros do diario">
        {items.length > 0 ? (
          items.map((item) => (
            <article className={`journal-item journal-item-${item.kind}`} key={item.id}>
              <div className="journal-item-header">
                <span>{item.label}</span>
                <time dateTime={item.createdAt}>{formatJournalDate(item.createdAt)}</time>
              </div>
              <p>{item.content}</p>
            </article>
          ))
        ) : (
          <p className="muted">
            Nenhuma nota registrada ainda. Escreva uma observação para lembrar por que testou esta
            simulação.
          </p>
        )}
      </div>
    </section>
  );
}

function formatJournalDate(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
