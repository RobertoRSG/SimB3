import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import type { JournalEntry, SimulationRun } from "../domain/types";
import { JournalPanel } from "../ui/components/JournalPanel";
import {
  buildJournalItems,
  createDecisionJournalEntry,
  createManualJournalEntry,
  createRunSavedJournalEntry,
} from "../ui/journalViewModel";

const manualEntry: JournalEntry = {
  id: "journal-note",
  simulationId: "sim-1",
  createdAt: "2026-05-08T09:10:00.000Z",
  kind: "note",
  content: "Observar volatilidade antes do vencimento.",
};

const systemEntry: JournalEntry = {
  id: "journal-system",
  simulationId: "sim-1",
  createdAt: "2026-05-08T09:20:00.000Z",
  kind: "system",
  content: "Execução temporal salva: Alta gradual.",
};

const exerciseEntry: JournalEntry = {
  id: "journal-exercise",
  simulationId: "sim-1",
  createdAt: "2026-05-08T09:25:00.000Z",
  kind: "exercise",
  content: "Leitura do payoff no vencimento.",
};

const run: SimulationRun = {
  id: "run-1",
  simulationId: "sim-1",
  portfolioIds: ["portfolio-1"],
  type: "temporal",
  createdAt: "2026-05-08T09:15:00.000Z",
  parameters: {
    scenarioName: "Alta gradual",
    portfolioNames: ["Carteira base"],
  },
  results: {},
};

describe("Journal", () => {
  it("creates a trimmed manual note for the active simulation", () => {
    expect(
      createManualJournalEntry({
        simulationId: "sim-1",
        content: "  Tese inicial da operação.  ",
        now: new Date("2026-05-08T09:00:00.000Z"),
        id: "journal-1",
      }),
    ).toEqual({
      id: "journal-1",
      simulationId: "sim-1",
      createdAt: "2026-05-08T09:00:00.000Z",
      kind: "note",
      content: "Tese inicial da operação.",
    });
  });

  it("rejects empty manual notes", () => {
    expect(
      createManualJournalEntry({
        simulationId: "sim-1",
        content: "   ",
        now: new Date("2026-05-08T09:00:00.000Z"),
        id: "journal-1",
      }),
    ).toBeNull();
  });

  it("creates a system journal entry when a run is saved", () => {
    expect(
      createRunSavedJournalEntry({
        simulationId: "sim-1",
        run,
        now: new Date("2026-05-08T09:16:00.000Z"),
        id: "journal-run-1",
      }),
    ).toEqual({
      id: "journal-run-1",
      simulationId: "sim-1",
      createdAt: "2026-05-08T09:16:00.000Z",
      kind: "system",
      content: "Execução temporal salva: Alta gradual (Carteira base).",
    });
  });

  it("creates a decision journal entry with study language", () => {
    expect(
      createDecisionJournalEntry({
        simulationId: "sim-1",
        portfolioName: "Carteira base",
        decisionLabel: "Revisar premissas",
        validationSummary: "A operação precisa de ajustes antes de novo estudo.",
        reason: "Volatilidade sintética esta acima da premissa inicial.",
        now: new Date("2026-05-08T09:17:00.000Z"),
        id: "journal-decision-1",
      }),
    ).toEqual({
      id: "journal-decision-1",
      simulationId: "sim-1",
      createdAt: "2026-05-08T09:17:00.000Z",
      kind: "decision",
      content:
        "Decisão de estudo: Revisar premissas\n" +
        "Carteira: Carteira base\n" +
        "Resumo: A operação precisa de ajustes antes de novo estudo.\n" +
        "Motivo: Volatilidade sintética esta acima da premissa inicial.",
    });
  });

  it("lists only the current simulation journal entries with latest first", () => {
    const otherSimulationEntry = {
      ...manualEntry,
      id: "journal-other",
      simulationId: "sim-other",
      createdAt: "2026-05-08T09:30:00.000Z",
    };

    expect(
      buildJournalItems([manualEntry, systemEntry, exerciseEntry, otherSimulationEntry], "sim-1"),
    ).toEqual([
      {
        id: "journal-exercise",
        createdAt: "2026-05-08T09:25:00.000Z",
        kind: "exercise",
        label: "Leitura de vencimento",
        content: "Leitura do payoff no vencimento.",
      },
      {
        id: "journal-system",
        createdAt: "2026-05-08T09:20:00.000Z",
        kind: "system",
        label: "Sistema",
        content: "Execução temporal salva: Alta gradual.",
      },
      {
        id: "journal-note",
        createdAt: "2026-05-08T09:10:00.000Z",
        kind: "note",
        label: "Nota",
        content: "Observar volatilidade antes do vencimento.",
      },
    ]);
  });

  it("renders the manual note form and journal entries", () => {
    const html = renderToStaticMarkup(
      createElement(JournalPanel, {
        entries: [manualEntry, systemEntry],
        simulationId: "sim-1",
        onAddNote: vi.fn(),
      }),
    );

    expect(html).toContain("Adicionar nota");
    expect(html).toContain("Observar volatilidade antes do vencimento.");
    expect(html).toContain("Sistema");
    expect(html).toContain("Execução temporal salva: Alta gradual.");
  });
});
