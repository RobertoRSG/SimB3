import { ASSET_CATALOG, type CatalogAsset } from "../catalog/assetCatalog";
import type { Simulation } from "../domain/types";
import type { SimulationAssumptionRevision } from "./assumptionTypes";

export interface EnsureAssumptionRevisionsResult {
  revisions: SimulationAssumptionRevision[];
  createdRevisionIds: string[];
}

// Legacy schemas accepted arbitrary simulation timestamps. Epoch is the stable,
// clock-independent root when such a value cannot be parsed.
export const LEGACY_ASSUMPTION_ROOT_FALLBACK_CREATED_AT =
  "1970-01-01T00:00:00.000Z";

export function ensureInitialAssumptionRevisions(
  simulations: readonly Simulation[],
  revisions: readonly SimulationAssumptionRevision[],
  catalog: readonly Readonly<CatalogAsset>[] = ASSET_CATALOG,
): EnsureAssumptionRevisionsResult {
  const simulationIdsWithRevision = new Set(
    revisions.map((revision) => revision.simulationId),
  );
  const revisionIds = new Set(revisions.map((revision) => revision.id));
  const missingSimulations: Simulation[] = [];

  for (const simulation of simulations) {
    if (simulationIdsWithRevision.has(simulation.id)) {
      continue;
    }

    const id = `assumptions:${simulation.id}:0`;
    if (revisionIds.has(id)) {
      throw new Error(`Initial assumption revision ID collision: ${id}.`);
    }

    revisionIds.add(id);
    simulationIdsWithRevision.add(simulation.id);
    missingSimulations.push(simulation);
  }

  const createdRevisions = missingSimulations.map((simulation) => {
    const id = `assumptions:${simulation.id}:0`;

    return {
      id,
      simulationId: simulation.id,
      effectiveFromDay: 0,
      createdAt: canonicalizeLegacyAssumptionRootCreatedAt(simulation.createdAt),
      previousRevisionId: null,
      riskFreeRate: simulation.riskFreeRate,
      assets: catalog.map(({ ticker, volatilityAnnual, driftAnnual }) => ({
        ticker,
        volatilityAnnual,
        driftAnnual,
      })),
    };
  });

  return {
    revisions: [...revisions, ...createdRevisions],
    createdRevisionIds: createdRevisions.map((revision) => revision.id),
  };
}

function canonicalizeLegacyAssumptionRootCreatedAt(createdAt: string): string {
  const timestamp = Date.parse(createdAt);
  return Number.isFinite(timestamp)
    ? new Date(timestamp).toISOString()
    : LEGACY_ASSUMPTION_ROOT_FALLBACK_CREATED_AT;
}
