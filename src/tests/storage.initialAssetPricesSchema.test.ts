import { describe, expect, it } from "vitest";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";
import { createDefaultSimulation } from "../domain/factories";
import type { ProjectState } from "../domain/types";
import { exportProject, importProject } from "../storage/projectExport";

function createProject(): ProjectState {
  const simulation = createDefaultSimulation();
  return {
    simulations: [simulation],
    assumptionRevisions: ensureInitialAssumptionRevisions([simulation], []).revisions,
    portfolios: [],
    runs: [],
    journalEntries: [],
    tradeTheses: [],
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
}

describe("initial asset price project schema", () => {
  it("exports schema 1.8.0 with the complete customized price map", () => {
    const project = createProject();
    project.simulations[0].initialAssetPrices = {
      ...buildCatalogInitialAssetPrices(),
      PETR4: 44.25,
    };
    project.simulations[0].baseAsset.initialPrice = 44.25;

    const parsed = JSON.parse(exportProject(project, "2026-08-27T21:00:00.000Z"));

    expect(parsed.schemaVersion).toBe("1.8.0");
    expect(parsed.simulations[0].initialAssetPrices).toEqual({
      ...buildCatalogInitialAssetPrices(),
      PETR4: 44.25,
    });
    expect(importProject(JSON.stringify(parsed)).simulations[0]).toEqual(
      project.simulations[0],
    );
  });

  it("migrates a schema 1.7.0 simulation without the map and preserves its base price", () => {
    const project = createProject();
    const { initialAssetPrices: _prices, ...legacySimulation } = project.simulations[0];
    legacySimulation.baseAsset = { ...legacySimulation.baseAsset, initialPrice: 31.25 };
    const legacy = {
      ...JSON.parse(exportProject(project, "2026-08-27T21:00:00.000Z")),
      schemaVersion: "1.7.0",
      simulations: [legacySimulation],
    };

    const imported = importProject(JSON.stringify(legacy));

    expect(imported.simulations[0].initialAssetPrices).toEqual({
      ...buildCatalogInitialAssetPrices(),
      PETR4: 31.25,
    });
    expect(imported.simulations[0].baseAsset.initialPrice).toBe(31.25);
  });

  it("rejects a current export with an incomplete or sub-cent map", () => {
    const project = createProject();
    const parsed = JSON.parse(exportProject(project, "2026-08-27T21:00:00.000Z"));

    delete parsed.simulations[0].initialAssetPrices.HASH11;
    expect(() => importProject(JSON.stringify(parsed))).toThrow(
      "Invalid simulation at index 0.",
    );

    parsed.simulations[0].initialAssetPrices = {
      ...buildCatalogInitialAssetPrices(),
      PETR4: 42.701,
    };
    expect(() => importProject(JSON.stringify(parsed))).toThrow(
      "Invalid simulation at index 0.",
    );
  });
});
