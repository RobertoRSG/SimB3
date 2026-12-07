import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import type { Simulation } from "../domain/types";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";

const simulation: Simulation = {
  id: "sim-1",
  name: "Estudo PETR4",
  createdAt: "2026-07-21T12:00:00.000Z",
  updatedAt: "2026-07-21T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintética", initialPrice: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: null,
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

describe("ensureInitialAssumptionRevisions", () => {
  it("creates one deterministic initial revision from each simulation and the catalog", () => {
    const result = ensureInitialAssumptionRevisions([simulation], []);

    expect(result.createdRevisionIds).toEqual(["assumptions:sim-1:0"]);
    expect(result.revisions).toEqual([
      {
        id: "assumptions:sim-1:0",
        simulationId: "sim-1",
        effectiveFromDay: 0,
        createdAt: simulation.createdAt,
        previousRevisionId: null,
        riskFreeRate: simulation.riskFreeRate,
        assets: ASSET_CATALOG.map(({ ticker, volatilityAnnual, driftAnnual }) => ({
          ticker,
          volatilityAnnual,
          driftAnnual,
        })),
      },
    ]);
  });

  it("is idempotent when called again with its own result", () => {
    const first = ensureInitialAssumptionRevisions([simulation], []);
    const second = ensureInitialAssumptionRevisions([simulation], first.revisions);

    expect(second).toEqual({ revisions: first.revisions, createdRevisionIds: [] });
  });

  it.each([
    ["2026-07-21T12:00:00Z", "2026-07-21T12:00:00.000Z"],
    ["legacy-created-at", "1970-01-01T00:00:00.000Z"],
  ])(
    "creates a deterministic canonical root from a legacy simulation timestamp: %s",
    (createdAt, expectedCreatedAt) => {
      const legacySimulation = { ...simulation, createdAt };

      const first = ensureInitialAssumptionRevisions([legacySimulation], []);
      const second = ensureInitialAssumptionRevisions(
        [legacySimulation],
        first.revisions,
      );

      expect(first.revisions).toHaveLength(1);
      expect(first.revisions[0].createdAt).toBe(expectedCreatedAt);
      expect(second).toEqual({ revisions: first.revisions, createdRevisionIds: [] });
    },
  );

  it("leaves a simulation with an existing revision untouched", () => {
    const existing: SimulationAssumptionRevision = {
      id: "custom-revision",
      simulationId: simulation.id,
      effectiveFromDay: 3,
      createdAt: "2026-07-21T13:00:00.000Z",
      previousRevisionId: null,
      riskFreeRate: 0.12,
      assets: ASSET_CATALOG.map(({ ticker, volatilityAnnual, driftAnnual }) => ({
        ticker,
        volatilityAnnual,
        driftAnnual,
      })),
    };

    const result = ensureInitialAssumptionRevisions([simulation], [existing]);

    expect(result).toEqual({ revisions: [existing], createdRevisionIds: [] });
    expect(result.revisions[0]).toBe(existing);
  });

  it("copies values from the supplied catalog without retaining mutable asset references", () => {
    const catalog = ASSET_CATALOG.map((asset, index) => ({
      ...asset,
      volatilityAnnual: asset.volatilityAnnual + index / 100,
      driftAnnual: asset.driftAnnual - index / 200,
    }));

    const result = ensureInitialAssumptionRevisions([simulation], [], catalog);
    const customIndex = 1;
    const expectedCustomAsset = {
      ticker: ASSET_CATALOG[customIndex].ticker,
      volatilityAnnual: ASSET_CATALOG[customIndex].volatilityAnnual + customIndex / 100,
      driftAnnual: ASSET_CATALOG[customIndex].driftAnnual - customIndex / 200,
    };
    catalog[customIndex].volatilityAnnual = 9;
    catalog[customIndex].driftAnnual = 8;

    expect(result.revisions[0].assets[customIndex]).toEqual(expectedCustomAsset);
  });

  it("rejects a deterministic initial ID already owned by another simulation without mutation", () => {
    const otherSimulation = { ...simulation, id: "sim-2" };
    const collidingRevision: SimulationAssumptionRevision = {
      ...ensureInitialAssumptionRevisions([otherSimulation], []).revisions[0],
      id: "assumptions:sim-1:0",
    };
    const before = structuredClone({ simulations: [simulation, otherSimulation], revisions: [collidingRevision] });

    expect(() =>
      ensureInitialAssumptionRevisions(
        [simulation, otherSimulation],
        [collidingRevision],
      ),
    ).toThrow("Initial assumption revision ID collision: assumptions:sim-1:0.");
    expect({ simulations: [simulation, otherSimulation], revisions: [collidingRevision] }).toEqual(before);
  });
});
