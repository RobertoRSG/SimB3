import { describe, expect, it } from "vitest";
import type { JournalEntry, ProjectState, SimulationRun, TradeThesis } from "../domain/types";
import { exportProject, importProject } from "../storage/projectExport";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";

const simulation = {
  id: "sim-1",
  name: "Estudo PETR4",
  createdAt: "2026-05-06T12:00:00.000Z",
  updatedAt: "2026-05-06T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  initialAssetPrices: { ...buildCatalogInitialAssetPrices(), PETR4: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-1",
  portfolioIds: ["portfolio-1"],
  runIds: ["run-1"],
  journalEntryIds: ["journal-1"],
};

const portfolio = {
  id: "portfolio-1",
  simulationId: "sim-1",
  name: "Carteira 1",
  createdAt: "2026-05-06T12:00:00.000Z",
  updatedAt: "2026-05-06T12:00:00.000Z",
  legs: [],
};

const run: SimulationRun = {
  id: "run-1",
  simulationId: "sim-1",
  portfolioIds: ["portfolio-1"],
  type: "temporal",
  createdAt: "2026-05-06T12:01:00.000Z",
  parameters: { scenarioId: "scenario-1" },
  results: { temporal: { pricePath: [], portfolioValuations: [], legValuations: [] } },
};

const journalEntry: JournalEntry = {
  id: "journal-1",
  simulationId: "sim-1",
  createdAt: "2026-05-06T12:02:00.000Z",
  kind: "note",
  content: "Cenario sintetico salvo para estudo.",
};

const tradeThesis: TradeThesis = {
  id: "thesis-1",
  simulationId: "sim-1",
  direction: "bullish",
  intensity: "moderate",
  horizonDays: 30,
  targetPrice: 34,
  invalidationPrice: 30,
  availableCapital: 5000,
  maxAcceptableLoss: 1000,
  notes: "Validar assimetria antes da entrada.",
  createdAt: "2026-05-06T12:00:00.000Z",
  updatedAt: "2026-05-06T12:00:00.000Z",
};

const assumptionRevisions = ensureInitialAssumptionRevisions([simulation], []).revisions;

const state: ProjectState = {
  simulations: [simulation],
  assumptionRevisions,
  portfolios: [portfolio],
  runs: [run],
  journalEntries: [journalEntry],
  tradeTheses: [tradeThesis],
  simulatedAccounts: [],
  simulatedOrders: [],
  pendingOrders: [],
  timelineEvents: [],
  accountCheckpoints: [],
  marketSegments: [],
  marketCandles: [],
  dailyAccountSnapshots: [],
  optionContracts: [],
  optionQuotes: [],
};

describe("beta project export schema", () => {
  it("exports schema 1.8.0 with runs, journal entries, trade theses and initial prices", () => {
    const parsed = JSON.parse(exportProject(state, "2026-05-06T12:03:00.000Z"));

    expect(parsed.schemaVersion).toBe("1.8.0");
    expect(parsed.runs).toEqual([run]);
    expect(parsed.journalEntries).toEqual([journalEntry]);
    expect(parsed.tradeTheses).toEqual([tradeThesis]);
  });

  it("round-trips a valid simulation run and journal entry", () => {
    const json = exportProject(state, "2026-05-06T12:03:00.000Z");

    expect(importProject(json)).toEqual(state);
  });

  it("imports alpha 1.0.0 exports and normalizes missing legacy scenarioId to null", () => {
    const {
      scenarioId: _scenarioId,
      initialAssetPrices: _initialAssetPrices,
      ...legacySimulation
    } = simulation;
    const json = JSON.stringify({
      schemaVersion: "1.0.0",
      exportedAt: "2026-05-06T12:03:00.000Z",
      simulations: [legacySimulation],
      portfolios: [portfolio],
      runs: [],
      journalEntries: [],
    });

    expect(importProject(json)).toEqual({
      simulations: [{ ...simulation, scenarioId: null }],
      assumptionRevisions: [
        { ...assumptionRevisions[0], createdAt: simulation.createdAt },
      ],
      portfolios: [portfolio],
      runs: [],
      journalEntries: [],
      tradeTheses: expect.arrayContaining([
        expect.objectContaining({
          simulationId: "sim-1",
          horizonDays: 30,
          targetPrice: 34,
          invalidationPrice: 30,
        }),
      ]),
      simulatedAccounts: [],
      simulatedOrders: [],
      pendingOrders: [],
      timelineEvents: [],
      accountCheckpoints: [],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      optionContracts: [],
      optionQuotes: [],
    });
  });

  it("rejects invalid trade theses with a stable error", () => {
    const json = JSON.stringify({
      schemaVersion: "1.2.0",
      exportedAt: "2026-05-06T12:03:00.000Z",
      simulations: [simulation],
      portfolios: [portfolio],
      runs: [run],
      journalEntries: [journalEntry],
      tradeTheses: [{ ...tradeThesis, direction: "unclear" }],
    });

    expect(() => importProject(json)).toThrow("Invalid trade thesis at index 0.");
  });

  it("rejects invalid runs with a stable error", () => {
    const json = JSON.stringify({
      schemaVersion: "1.1.0",
      exportedAt: "2026-05-06T12:03:00.000Z",
      simulations: [simulation],
      portfolios: [portfolio],
      runs: [{ ...run, type: "unknown" }],
      journalEntries: [journalEntry],
    });

    expect(() => importProject(json)).toThrow("Invalid run at index 0.");
  });

  it("rejects invalid journal entries with a stable error", () => {
    const json = JSON.stringify({
      schemaVersion: "1.1.0",
      exportedAt: "2026-05-06T12:03:00.000Z",
      simulations: [simulation],
      portfolios: [portfolio],
      runs: [run],
      journalEntries: [{ ...journalEntry, kind: "trade" }],
    });

    expect(() => importProject(json)).toThrow("Invalid journal entry at index 0.");
  });

  it("rejects unsupported schema versions with a stable error", () => {
    const json = JSON.stringify({ schemaVersion: "2.0.0", exportedAt: "x" });

    expect(() => importProject(json)).toThrow("Unsupported project schema version: 2.0.0");
  });
});
