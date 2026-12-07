import { useState } from "react";

/**
 * Normaliza o nome digitado: apara as pontas e colapsa espacos internos.
 * Retorna null quando o resultado fica vazio (nome invalido).
 */
export function normalizeSimulationName(input: string): string | null {
  const normalized = input.trim().replace(/\s+/g, " ");
  return normalized.length > 0 ? normalized : null;
}

export interface SimulationNameEditorProps {
  name: string;
  onRename: (nextName: string) => void;
  /** Abre direto no modo de edicao (usado em testes de markup). */
  defaultEditing?: boolean;
}

export function SimulationNameEditor({
  name,
  onRename,
  defaultEditing = false,
}: SimulationNameEditorProps) {
  const [isEditing, setIsEditing] = useState(defaultEditing);
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState<string | null>(null);

  const startEditing = () => {
    setDraft(name);
    setError(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setError(null);
    setIsEditing(false);
  };

  const submit = () => {
    const normalized = normalizeSimulationName(draft);
    if (normalized === null) {
      setError("O nome da simulação não pode ficar vazio.");
      return;
    }
    if (normalized !== name) {
      onRename(normalized);
    }
    setError(null);
    setIsEditing(false);
  };

  if (!isEditing) {
    return (
      <div className="simulation-name-editor">
        <span className="simulation-name-label">Simulação</span>
        <strong className="simulation-name-value">{name}</strong>
        <button
          type="button"
          className="simulation-name-rename"
          onClick={startEditing}
        >
          Renomear
        </button>
      </div>
    );
  }

  return (
    <form
      className="simulation-name-editor is-editing"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <input
        aria-label="Nome da simulação"
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
      />
      <button type="submit">Salvar</button>
      <button type="button" onClick={cancelEditing}>
        Cancelar
      </button>
      {error ? (
        <span className="simulation-name-error" role="alert">
          {error}
        </span>
      ) : null}
    </form>
  );
}
