import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import {
  createSimulationAssumptionRevision,
  materializeAssumptionAssets,
  resolveSimulationAssumptionRevision,
} from "../assumptions/simulationAssumptions";

const simulation = {
  id: "simulation-a",
  riskFreeRate: 0.105,
  createdAt: "2026-01-01T00:00:00.000Z",
};

function createInitialRevision() {
  return createSimulationAssumptionRevision({
    simulation,
    assets: ASSET_CATALOG,
    id: "revision-a-0",
    createdAt: "2026-01-01T00:00:00.000Z",
  });
}

describe("simulation assumption revisions", () => {
  it("snapshots every catalog assumption in code-unit ticker order without mutating the catalog", () => {
    const catalogOrder = ASSET_CATALOG.map((asset) => asset.ticker);

    const revision = createInitialRevision();

    expect(revision).toMatchObject({
      id: "revision-a-0",
      simulationId: "simulation-a",
      effectiveFromDay: 0,
      createdAt: "2026-01-01T00:00:00.000Z",
      previousRevisionId: null,
      riskFreeRate: 0.105,
    });
    expect(revision.assets.map((asset) => asset.ticker)).toEqual(
      [...catalogOrder].sort((left, right) => (left === right ? 0 : left < right ? -1 : 1)),
    );
    expect(ASSET_CATALOG.map((asset) => asset.ticker)).toEqual(catalogOrder);
    expect(revision.assets).not.toBe(ASSET_CATALOG);
    expect(revision.assets[0]).not.toBe(ASSET_CATALOG.find((asset) => asset.ticker === revision.assets[0].ticker));
  });

  it.each([
    ["duplicate", [...ASSET_CATALOG.slice(0, 7), { ...ASSET_CATALOG[0] }]],
    ["missing", ASSET_CATALOG.slice(0, 7)],
    ["unknown", [...ASSET_CATALOG.slice(0, 7), { ...ASSET_CATALOG[7], ticker: "UNKNOWN" }]],
  ] as const)("rejects %s assumption tickers", (_kind, assets) => {
    expect(() =>
      createSimulationAssumptionRevision({
        simulation,
        assets,
      }),
    ).toThrow("Assumption revision requires exactly one entry for each catalog ticker.");
  });

  it.each([
    ["volatilityAnnual", Number.NaN],
    ["volatilityAnnual", -0.01],
    ["volatilityAnnual", Number.POSITIVE_INFINITY],
    ["driftAnnual", Number.NaN],
    ["driftAnnual", Number.NEGATIVE_INFINITY],
  ] as const)("rejects invalid asset %s %s", (field, value) => {
    expect(() =>
      createSimulationAssumptionRevision({
        simulation,
        assets: [{ ...ASSET_CATALOG[0], [field]: value }, ...ASSET_CATALOG.slice(1)],
      }),
    ).toThrow();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects a non-finite risk-free rate: %s",
    (riskFreeRate) => {
      expect(() =>
        createSimulationAssumptionRevision({
          simulation: { ...simulation, riskFreeRate },
          assets: ASSET_CATALOG,
        }),
      ).toThrow("Assumption revision riskFreeRate must be finite.");
    },
  );

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects an invalid effective day: %s",
    (effectiveFromDay) => {
      expect(() =>
        createSimulationAssumptionRevision({
          simulation,
          assets: ASSET_CATALOG,
          effectiveFromDay,
        }),
      ).toThrow("Assumption revision effectiveFromDay must be a non-negative safe integer.");
    },
  );

  it.each([
    "zzzz",
    "2026-01-01T00:00:00Z",
    "2026-01-01T00:00:00.000+00:00",
    "2026-02-30T00:00:00.000Z",
  ])("rejects a noncanonical or invalid createdAt timestamp: %s", (createdAt) => {
    expect(() =>
      createSimulationAssumptionRevision({
        simulation,
        assets: ASSET_CATALOG,
        createdAt,
      }),
    ).toThrow(/createdAt.*canonical ISO UTC/i);
  });

  it("resolves the greatest applicable effective day and deterministically breaks same-day ties", () => {
    const initial = createInitialRevision();
    const sameDayOlder = {
      ...initial,
      id: "revision-a-31-a",
      effectiveFromDay: 31,
      createdAt: "2026-02-01T00:00:00.000Z",
      previousRevisionId: initial.id,
    };
    const sameDayNewer = {
      ...sameDayOlder,
      id: "revision-a-31-b",
      createdAt: "2026-02-02T00:00:00.000Z",
    };
    const sameTimestampHigherId = { ...sameDayNewer, id: "revision-a-31-c" };
    const future = { ...sameTimestampHigherId, id: "revision-a-32", effectiveFromDay: 32 };

    expect(
      resolveSimulationAssumptionRevision(
        [initial, future, sameDayOlder, sameDayNewer, sameTimestampHigherId],
        simulation.id,
        31,
      ).id,
    ).toBe("revision-a-31-c");
  });

  it("ignores revisions from other simulations and returns a cloned result", () => {
    const initial = createInitialRevision();
    const otherSimulation = {
      ...initial,
      id: "revision-b-90",
      simulationId: "simulation-b",
      effectiveFromDay: 90,
    };

    const resolved = resolveSimulationAssumptionRevision([otherSimulation, initial], simulation.id, 90);

    expect(resolved).toEqual(initial);
    expect(resolved).not.toBe(initial);
    expect(resolved.assets).not.toBe(initial.assets);
    expect(resolved.assets[0]).not.toBe(initial.assets[0]);
  });

  it.each([
    ["an invalid effective day", (initial: ReturnType<typeof createInitialRevision>) => ({
      ...initial,
      effectiveFromDay: Number.NaN,
    })],
    ["a non-finite risk-free rate", (initial: ReturnType<typeof createInitialRevision>) => ({
      ...initial,
      riskFreeRate: Number.POSITIVE_INFINITY,
    })],
    ["incomplete asset coverage", (initial: ReturnType<typeof createInitialRevision>) => ({
      ...initial,
      assets: initial.assets.slice(1),
    })],
    ["an invalid asset value", (initial: ReturnType<typeof createInitialRevision>) => ({
      ...initial,
      assets: [
        { ...initial.assets[0], volatilityAnnual: Number.NaN },
        ...initial.assets.slice(1),
      ],
    })],
    ["a noncanonical createdAt", (initial: ReturnType<typeof createInitialRevision>) => ({
      ...initial,
      createdAt: "2026-01-01T00:00:00Z",
    })],
  ] as const)("rejects a candidate revision with %s", (_description, createCandidate) => {
    const candidate = createCandidate(createInitialRevision());

    expect(() =>
      resolveSimulationAssumptionRevision([candidate], simulation.id, 31),
    ).toThrow();
  });

  it("ignores an invalid revision from another simulation", () => {
    const initial = createInitialRevision();
    const invalidOtherSimulation = {
      ...initial,
      simulationId: "simulation-b",
      effectiveFromDay: Number.NaN,
      riskFreeRate: Number.POSITIVE_INFINITY,
      assets: [],
    };

    expect(
      resolveSimulationAssumptionRevision([invalidOtherSimulation, initial], simulation.id, 31),
    ).toEqual(initial);
  });

  it("materializes only volatility and drift onto cloned catalog assets", () => {
    const initial = createInitialRevision();
    const revision = {
      ...initial,
      assets: initial.assets.map((asset) =>
        asset.ticker === "PETR4"
          ? { ...asset, volatilityAnnual: 0.41, driftAnnual: 0.12 }
          : { ...asset },
      ),
    };

    const materialized = materializeAssumptionAssets(ASSET_CATALOG, revision);
    const petr4 = materialized.find((asset) => asset.ticker === "PETR4");
    const catalogPetr4 = ASSET_CATALOG.find((asset) => asset.ticker === "PETR4");

    expect(petr4).toEqual({ ...catalogPetr4, volatilityAnnual: 0.41, driftAnnual: 0.12 });
    expect(petr4).not.toBe(catalogPetr4);
    expect(materialized.map((asset) => asset.ticker)).toEqual(ASSET_CATALOG.map((asset) => asset.ticker));
    expect(ASSET_CATALOG.find((asset) => asset.ticker === "PETR4")).toEqual(catalogPetr4);
  });
});
