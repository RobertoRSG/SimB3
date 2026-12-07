import type { JournalEntry, SimulationRun } from "../domain/types";

export interface CreateManualJournalEntryInput {
  simulationId: string;
  content: string;
  now: Date;
  id: string;
}

export interface CreateRunSavedJournalEntryInput {
  simulationId: string;
  run: SimulationRun;
  now: Date;
  id: string;
}

export interface CreateDecisionJournalEntryInput {
  simulationId: string;
  portfolioName: string;
  decisionLabel: string;
  validationSummary: string;
  reason: string;
  now: Date;
  id: string;
}

export interface JournalItem {
  id: string;
  createdAt: string;
  kind: JournalEntry["kind"];
  label: string;
  content: string;
}

export function createManualJournalEntry({
  simulationId,
  content,
  now,
  id,
}: CreateManualJournalEntryInput): JournalEntry | null {
  const trimmedContent = content.trim();

  if (!trimmedContent) {
    return null;
  }

  return {
    id,
    simulationId,
    createdAt: now.toISOString(),
    kind: "note",
    content: trimmedContent,
  };
}

export function createRunSavedJournalEntry({
  simulationId,
  run,
  now,
  id,
}: CreateRunSavedJournalEntryInput): JournalEntry {
  const scenarioName = getStringParameter(run, "scenarioName") ?? "Execução temporal";
  const portfolioNames = getPortfolioNames(run);
  const portfolioSuffix = portfolioNames.length > 0 ? ` (${portfolioNames.join(", ")}).` : ".";

  return {
    id,
    simulationId,
    createdAt: now.toISOString(),
    kind: "system",
    content: `Execução temporal salva: ${scenarioName}${portfolioSuffix}`,
  };
}

export function createDecisionJournalEntry({
  simulationId,
  portfolioName,
  decisionLabel,
  validationSummary,
  reason,
  now,
  id,
}: CreateDecisionJournalEntryInput): JournalEntry {
  return {
    id,
    simulationId,
    createdAt: now.toISOString(),
    kind: "decision",
    content: [
      `Decisão de estudo: ${decisionLabel}`,
      `Carteira: ${portfolioName}`,
      `Resumo: ${validationSummary}`,
      `Motivo: ${reason.trim()}`,
    ].join("\n"),
  };
}

export function buildJournalItems(
  entries: JournalEntry[],
  simulationId: string,
): JournalItem[] {
  return [...entries]
    .filter((entry) => entry.simulationId === simulationId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map((entry) => ({
      id: entry.id,
      createdAt: entry.createdAt,
      kind: entry.kind,
      label: getKindLabel(entry.kind),
      content: entry.content,
    }));
}

function getKindLabel(kind: JournalEntry["kind"]): string {
  const labels: Record<JournalEntry["kind"], string> = {
    note: "Nota",
    system: "Sistema",
    decision: "Decisão",
    exercise: "Leitura de vencimento",
    close: "Encerramento",
  };

  return labels[kind];
}

function getStringParameter(run: SimulationRun, key: string): string | null {
  const value = run.parameters[key];
  return typeof value === "string" ? value : null;
}

function getPortfolioNames(run: SimulationRun): string[] {
  const value = run.parameters.portfolioNames;

  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((name): name is string => typeof name === "string" && name.length > 0);
}
