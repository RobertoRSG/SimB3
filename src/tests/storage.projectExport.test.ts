import { describe, expect, it } from "vitest";
import {
  assertProjectImportSize,
  exportProject,
  importProject,
  MAX_PROJECT_IMPORT_BYTES,
} from "../storage/projectExport";
import { applyAssumptionChange } from "../assumptions/applyAssumptionChange";
import { resolveSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";
import type { ProjectState, TradeThesis } from "../domain/types";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";

const assumptionRevision = {
  id: "assumptions:sim-1:0",
  simulationId: "sim-1",
  effectiveFromDay: 0,
  createdAt: "2026-05-06T12:00:00.000Z",
  previousRevisionId: null,
  riskFreeRate: 0.105,
  assets: ASSET_CATALOG.map(({ ticker, volatilityAnnual, driftAnnual }) => ({
    ticker,
    volatilityAnnual,
    driftAnnual,
  })),
};

const state: ProjectState = {
  simulations: [
    {
      id: "sim-1",
      name: "Estudo PETR4",
      createdAt: "2026-05-06T12:00:00.000Z",
      updatedAt: "2026-05-06T12:00:00.000Z",
      baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
      initialAssetPrices: { ...buildCatalogInitialAssetPrices(), PETR4: 32 },
      durationDays: 30,
      riskFreeRate: 0.105,
      defaultVolatility: 0.28,
      scenarioId: null,
      portfolioIds: ["portfolio-1"],
      runIds: [],
      journalEntryIds: [],
    },
  ],
  portfolios: [],
  runs: [],
  journalEntries: [],
  tradeTheses: [
    {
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
    },
  ],
  assumptionRevisions: [assumptionRevision],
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

const thesis = state.tradeTheses[0] as TradeThesis;
const legacyExportState = {
  simulations: state.simulations.map(({ initialAssetPrices: _initialAssetPrices, ...simulation }) => simulation),
  portfolios: state.portfolios,
  runs: state.runs,
  journalEntries: state.journalEntries,
  tradeTheses: state.tradeTheses,
};

describe("project export/import", () => {
  it("exports schema-versioned JSON", () => {
    const json = exportProject(state, "2026-05-06T12:00:00.000Z");
    const parsed = JSON.parse(json);

    expect(parsed.schemaVersion).toBe("1.8.0");
    expect(parsed.exportedAt).toBe("2026-05-06T12:00:00.000Z");
    expect(parsed.simulations).toHaveLength(1);
    expect(parsed.tradeTheses).toEqual([thesis]);
    expect(parsed.assumptionRevisions).toEqual([assumptionRevision]);
    expect(json).toContain('\n  "schemaVersion"');
  });

  it("exports V2 account collections in the current schema", () => {
    const json = exportProject(state, "2026-05-06T12:00:00.000Z");
    const parsed = JSON.parse(json) as Record<string, unknown>;

    expect(parsed.simulatedAccounts).toEqual([]);
    expect(parsed.simulatedOrders).toEqual([]);
    expect(parsed.timelineEvents).toEqual([]);
    expect(parsed.accountCheckpoints).toEqual([]);
    expect(parsed.optionContracts).toEqual([]);
    expect(parsed.optionQuotes).toEqual([]);
  });

  it("accepts schema 1.2.0 imports that already include valid V2 account collections", () => {
    const json = JSON.stringify({
      schemaVersion: "1.2.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      simulations: state.simulations,
      portfolios: state.portfolios,
      runs: state.runs,
      journalEntries: state.journalEntries,
      tradeTheses: state.tradeTheses,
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

    expect(importProject(json)).toEqual(state);
  });

  it.each(["1.0.0", "1.1.0", "1.2.0", "1.3.0", "1.4.0", "1.5.0", "1.6.0"])(
    "normalizes a missing assumption revision when importing schema %s",
    (schemaVersion) => {
      const json = JSON.stringify({
        schemaVersion,
        exportedAt: "2026-05-06T12:00:00.000Z",
        ...legacyExportState,
        ...(schemaVersion === "1.6.0" ? { optionContracts: [], optionQuotes: [] } : {}),
      });

      expect(importProject(json).assumptionRevisions).toEqual([assumptionRevision]);
    },
  );

  it("keeps option collections required for schema 1.6.0 while assumptions remain optional", () => {
    const json = JSON.stringify({
      schemaVersion: "1.6.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      ...legacyExportState,
    });

    expect(() => importProject(json)).toThrow("Project field optionContracts must be an array.");
  });

  it("rejects a legacy import when normalization would collide with an existing revision ID", () => {
    const secondSimulation = { ...state.simulations[0], id: "sim-2" };
    const collidingRevision = {
      ...assumptionRevision,
      id: "assumptions:sim-1:0",
      simulationId: secondSimulation.id,
    };
    const json = JSON.stringify({
      schemaVersion: "1.6.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      ...legacyExportState,
      simulations: [state.simulations[0], secondSimulation],
      assumptionRevisions: [collidingRevision],
      optionContracts: [],
      optionQuotes: [],
    });

    expect(() => importProject(json)).toThrow(
      "Initial assumption revision ID collision: assumptions:sim-1:0.",
    );
  });

  it("imports valid project JSON", () => {
    const json = exportProject(state, "2026-05-06T12:00:00.000Z");

    expect(importProject(json)).toEqual(state);
  });

  it("round-trips two changes authored for the same effective day without losing history", () => {
    const first = applyAssumptionChange({
      simulation: state.simulations[0],
      account: null,
      revisions: state.assumptionRevisions,
      values: {
        riskFreeRate: 0.11,
        assets: assumptionRevision.assets.map((asset) => ({ ...asset })),
      },
      marketSegments: state.marketSegments,
      marketCandles: state.marketCandles,
      pendingOrders: state.pendingOrders,
      timelineEvents: state.timelineEvents,
      optionQuotes: state.optionQuotes,
      createdAt: "2026-05-06T12:01:00.000Z",
      revisionId: "revision-same-day-1",
    });
    const second = applyAssumptionChange({
      simulation: first.simulation,
      account: null,
      revisions: first.assumptionRevisions,
      values: {
        riskFreeRate: 0.12,
        assets: first.revision.assets.map((asset) => ({ ...asset })),
      },
      marketSegments: first.marketSegments,
      marketCandles: first.marketCandles,
      pendingOrders: first.pendingOrders,
      timelineEvents: first.timelineEvents,
      optionQuotes: first.optionQuotes,
      createdAt: "2026-05-06T12:01:00.000Z",
      revisionId: "revision-same-day-2",
    });
    const exportedState: ProjectState = {
      ...state,
      simulations: [second.simulation],
      assumptionRevisions: second.assumptionRevisions,
      marketSegments: second.marketSegments,
      marketCandles: second.marketCandles,
      pendingOrders: second.pendingOrders,
      timelineEvents: second.timelineEvents,
      optionQuotes: second.optionQuotes,
    };

    const imported = importProject(exportProject(exportedState, "2026-05-06T12:02:00.000Z"));

    expect(imported.assumptionRevisions.map((revision) => revision.id)).toEqual([
      assumptionRevision.id,
      "revision-same-day-1",
      "revision-same-day-2",
    ]);
    expect(imported.assumptionRevisions.map((revision) => revision.effectiveFromDay)).toEqual([
      0,
      1,
      1,
    ]);
    expect(
      resolveSimulationAssumptionRevision(imported.assumptionRevisions, "sim-1", 1).id,
    ).toBe("revision-same-day-2");
  });

  it("rejects a structurally valid 1.7 import with only a day-one revision before it reaches the app", () => {
    const json = JSON.stringify({
      ...JSON.parse(exportProject(state, "2026-05-06T12:00:00.000Z")),
      assumptionRevisions: [
        {
          ...assumptionRevision,
          id: "assumptions:sim-1:1",
          effectiveFromDay: 1,
        },
      ],
    });

    expect(() => importProject(json)).toThrow(/exactly one day 0 root.*sim-1/i);
  });

  it("rejects a malformed supplied legacy history while still migrating a missing history", () => {
    const json = JSON.stringify({
      schemaVersion: "1.6.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      ...legacyExportState,
      assumptionRevisions: [{
        ...assumptionRevision,
        id: "assumptions:sim-1:1",
        effectiveFromDay: 1,
      }],
      optionContracts: [],
      optionQuotes: [],
    });

    expect(() => importProject(json)).toThrow(/exactly one day 0 root.*sim-1/i);
  });

  it("normalizes older imported simulations without scenarioId", () => {
    const legacyState = {
      ...legacyExportState,
      simulations: state.simulations.map(({ scenarioId: _scenarioId, ...simulation }) => simulation),
    };
    const json = JSON.stringify({
      schemaVersion: "1.0.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      ...legacyState,
    });

    expect(importProject(json).simulations[0].scenarioId).toBeNull();
  });

  it("creates a default thesis when importing legacy projects without trade theses", () => {
    const json = JSON.stringify({
      schemaVersion: "1.1.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      simulations: state.simulations,
      portfolios: state.portfolios,
      runs: state.runs,
      journalEntries: state.journalEntries,
    });

    const imported = importProject(json);

    expect(imported.tradeTheses).toHaveLength(1);
    expect(imported.tradeTheses[0]).toMatchObject({
      simulationId: "sim-1",
      direction: "bullish",
      intensity: "moderate",
      horizonDays: 30,
      targetPrice: 34,
      invalidationPrice: 30,
      availableCapital: 5000,
      maxAcceptableLoss: 1000,
    });
  });

  it("preserves provided theses and creates defaults only for simulations missing one", () => {
    const secondSimulation = {
      ...state.simulations[0],
      id: "sim-2",
      name: "Estudo VALE3",
      baseAsset: { ticker: "VALE3", name: "VALE3 sintetica", initialPrice: 60 },
      initialAssetPrices: { ...state.simulations[0].initialAssetPrices, VALE3: 60 },
    };
    const json = JSON.stringify({
      schemaVersion: "1.2.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      simulations: [state.simulations[0], secondSimulation],
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [thesis],
      assumptionRevisions: [assumptionRevision],
    });

    const imported = importProject(json);

    expect(imported.tradeTheses).toHaveLength(2);
    expect(imported.tradeTheses).toContainEqual(thesis);
    expect(imported.tradeTheses.find((item) => item.simulationId === "sim-2")).toMatchObject({
      simulationId: "sim-2",
      horizonDays: 30,
      targetPrice: 63.75,
      invalidationPrice: 56.25,
    });
  });

  it("imports simulations with null scenarioId", () => {
    const json = exportProject(state, "2026-05-06T12:00:00.000Z");

    expect(importProject(json).simulations[0].scenarioId).toBeNull();
  });

  it("imports simulations with string scenarioId", () => {
    const json = JSON.stringify({
      schemaVersion: "1.0.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      ...legacyExportState,
      simulations: [{ ...state.simulations[0], scenarioId: "scenario-1" }],
    });

    expect(importProject(json).simulations[0].scenarioId).toBe("scenario-1");
  });

  it.each([
    ["2026-05-06T12:00:00Z", "2026-05-06T12:00:00.000Z"],
    ["legacy-created-at", "1970-01-01T00:00:00.000Z"],
  ])(
    "round-trips a full legacy 1.6 project with a canonical assumption root: %s",
    (createdAt, expectedRootCreatedAt) => {
      const legacyJson = JSON.stringify({
        schemaVersion: "1.6.0",
        exportedAt: "2026-05-06T12:03:00.000Z",
        simulations: [{ ...state.simulations[0], createdAt }],
        portfolios: state.portfolios,
        runs: state.runs,
        journalEntries: state.journalEntries,
        tradeTheses: state.tradeTheses,
        simulatedAccounts: state.simulatedAccounts,
        simulatedOrders: state.simulatedOrders,
        pendingOrders: state.pendingOrders,
        timelineEvents: state.timelineEvents,
        accountCheckpoints: state.accountCheckpoints,
        marketSegments: state.marketSegments,
        marketCandles: state.marketCandles,
        dailyAccountSnapshots: state.dailyAccountSnapshots,
        optionContracts: state.optionContracts,
        optionQuotes: state.optionQuotes,
      });

      const firstImport = importProject(legacyJson);
      const repeatedLegacyImport = importProject(legacyJson);
      const currentJson = exportProject(
        firstImport,
        "2026-05-06T12:04:00.000Z",
      );
      const currentReimport = importProject(currentJson);

      expect(firstImport.assumptionRevisions).toEqual([
        expect.objectContaining({
          id: "assumptions:sim-1:0",
          simulationId: "sim-1",
          effectiveFromDay: 0,
          createdAt: expectedRootCreatedAt,
          previousRevisionId: null,
        }),
      ]);
      expect(repeatedLegacyImport.assumptionRevisions).toEqual(
        firstImport.assumptionRevisions,
      );
      expect(currentReimport.assumptionRevisions).toEqual(
        firstImport.assumptionRevisions,
      );
      expect(currentReimport.assumptionRevisions).toHaveLength(1);
      expect(JSON.parse(currentJson).schemaVersion).toBe("1.8.0");
    },
  );

  it("rejects simulations with invalid present scenarioId", () => {
    const json = JSON.stringify({
      schemaVersion: "1.0.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      ...legacyExportState,
      simulations: [{ ...state.simulations[0], scenarioId: 123 }],
    });

    expect(() => importProject(json)).toThrow("Invalid simulation at index 0.");
  });

  it("rejects unsupported schema versions", () => {
    const json = JSON.stringify({ schemaVersion: "2.0.0", exportedAt: "x" });

    expect(() => importProject(json)).toThrow("Unsupported project schema version: 2.0.0");
  });

  it("rejects malformed JSON with a stable error", () => {
    expect(() => importProject("{not-json")).toThrow("Project file must be valid JSON.");
  });

  it("rejects oversized imports before reading their contents", () => {
    expect(() => assertProjectImportSize(MAX_PROJECT_IMPORT_BYTES)).not.toThrow();
    expect(() => assertProjectImportSize(MAX_PROJECT_IMPORT_BYTES + 1)).toThrow(
      "O arquivo de projeto excede o limite de 50 MB.",
    );
  });

  it("rejects missing array fields", () => {
    const json = JSON.stringify({
      schemaVersion: "1.0.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      simulations: [],
      portfolios: [],
      runs: [],
    });

    expect(() => importProject(json)).toThrow("Project field journalEntries must be an array.");
  });

  it("rejects invalid nested simulations", () => {
    const json = JSON.stringify({
      schemaVersion: "1.0.0",
      exportedAt: "2026-05-06T12:00:00.000Z",
      simulations: [{ ...state.simulations[0], baseAsset: { ticker: "PETR4" } }],
      portfolios: [],
      runs: [],
      journalEntries: [],
    });

    expect(() => importProject(json)).toThrow("Invalid simulation at index 0.");
  });

  it("round-trips non-empty portfolios, runs, and journal entries", () => {
    const populated: ProjectState = {
      simulations: state.simulations,
      portfolios: [
        {
          id: "portfolio-1",
          simulationId: "sim-1",
          name: "Carteira 1",
          createdAt: "2026-05-06T12:00:00.000Z",
          updatedAt: "2026-05-06T12:00:00.000Z",
          legs: [
            {
              id: "leg-1",
              assetClass: "call",
              side: "buy",
              quantity: 100,
              entryPrice: 1.2,
              theoreticalPrice: 1.1,
              manualPriceOverride: null,
              strike: 34,
              expirationDays: 30,
              volatility: 0.28,
            },
          ],
        },
      ],
      runs: [
        {
          id: "run-1",
          simulationId: "sim-1",
          portfolioIds: ["portfolio-1"],
          type: "payoff",
          createdAt: "2026-05-06T12:01:00.000Z",
          parameters: { minPrice: 25 },
          results: { maxProfit: 320 },
        },
      ],
      journalEntries: [
        {
          id: "journal-1",
          simulationId: "sim-1",
          createdAt: "2026-05-06T12:02:00.000Z",
          kind: "note",
          content: "Initial thesis.",
        },
      ],
      tradeTheses: [thesis],
      assumptionRevisions: [assumptionRevision],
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

    const json = exportProject(populated, "2026-05-06T12:03:00.000Z");

    expect(importProject(json)).toEqual(populated);
  });
});
