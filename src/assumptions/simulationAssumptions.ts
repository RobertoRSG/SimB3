import { ASSET_CATALOG, type CatalogAsset } from "../catalog/assetCatalog";
import { createLocalId } from "../domain/ids";
import type { Simulation } from "../domain/types";
import type {
  AssetAssumption,
  SimulationAssumptionRevision,
} from "./assumptionTypes";

export type { AssetAssumption, SimulationAssumptionRevision } from "./assumptionTypes";

export interface AssumptionRevisionFactoryInput {
  simulation: Pick<Simulation, "id" | "riskFreeRate" | "createdAt">;
  assets: readonly Readonly<CatalogAsset>[];
  effectiveFromDay?: number;
  previousRevisionId?: string | null;
  createdAt?: string;
  id?: string;
}

export function createSimulationAssumptionRevision(
  input: AssumptionRevisionFactoryInput,
): SimulationAssumptionRevision {
  const effectiveFromDay = input.effectiveFromDay ?? 0;
  const createdAt = input.createdAt ?? new Date().toISOString();
  validateEffectiveFromDay(effectiveFromDay);
  validateCreatedAt(createdAt);
  validateRiskFreeRate(input.simulation.riskFreeRate);
  validateAssumptionAssets(input.assets, ASSET_CATALOG);

  return {
    id: input.id ?? createLocalId("assumption"),
    simulationId: input.simulation.id,
    effectiveFromDay,
    createdAt,
    previousRevisionId: input.previousRevisionId ?? null,
    riskFreeRate: input.simulation.riskFreeRate,
    assets: input.assets
      .map((asset) => ({
        ticker: asset.ticker,
        volatilityAnnual: asset.volatilityAnnual,
        driftAnnual: asset.driftAnnual,
      }))
      .sort((left, right) => compareCodeUnits(left.ticker, right.ticker)),
  };
}

export function resolveSimulationAssumptionRevision(
  revisions: readonly SimulationAssumptionRevision[],
  simulationId: string,
  day: number,
): SimulationAssumptionRevision {
  validateEffectiveFromDay(day);

  let resolved: SimulationAssumptionRevision | null = null;
  for (const revision of revisions) {
    if (revision.simulationId !== simulationId) {
      continue;
    }
    validateRevision(revision);
    if (revision.effectiveFromDay > day) continue;
    if (!resolved || compareAssumptionRevisionPrecedence(resolved, revision) < 0) {
      resolved = revision;
    }
  }

  if (!resolved) {
    throw new Error("Assumption revision not found for simulation and day.");
  }

  return cloneRevision(resolved);
}

export function materializeAssumptionAssets(
  catalog: readonly Readonly<CatalogAsset>[],
  revision: SimulationAssumptionRevision,
): CatalogAsset[] {
  validateAssumptionAssets(revision.assets, catalog);
  const assumptionsByTicker = new Map(revision.assets.map((asset) => [asset.ticker, asset]));

  return catalog.map((asset) => {
    const assumption = assumptionsByTicker.get(asset.ticker);
    if (!assumption) {
      throw new Error("Assumption revision requires exactly one entry for each catalog ticker.");
    }
    return {
      ...asset,
      volatilityAnnual: assumption.volatilityAnnual,
      driftAnnual: assumption.driftAnnual,
    };
  });
}

function validateAssumptionAssets(
  assumptions: readonly Readonly<AssetAssumption>[],
  catalog: readonly Readonly<CatalogAsset>[],
): void {
  const expectedTickers = new Set(catalog.map((asset) => asset.ticker));
  if (assumptions.length !== expectedTickers.size) {
    throw new Error("Assumption revision requires exactly one entry for each catalog ticker.");
  }

  const observedTickers = new Set<string>();
  for (const assumption of assumptions) {
    if (!expectedTickers.has(assumption.ticker) || observedTickers.has(assumption.ticker)) {
      throw new Error("Assumption revision requires exactly one entry for each catalog ticker.");
    }
    observedTickers.add(assumption.ticker);
    if (!Number.isFinite(assumption.volatilityAnnual) || assumption.volatilityAnnual < 0) {
      throw new Error(
        "Assumption revision asset volatilityAnnual must be a non-negative finite number.",
      );
    }
    if (!Number.isFinite(assumption.driftAnnual)) {
      throw new Error("Assumption revision asset driftAnnual must be finite.");
    }
  }

  if (observedTickers.size !== expectedTickers.size) {
    throw new Error("Assumption revision requires exactly one entry for each catalog ticker.");
  }
}

function validateRiskFreeRate(riskFreeRate: number): void {
  if (!Number.isFinite(riskFreeRate)) {
    throw new Error("Assumption revision riskFreeRate must be finite.");
  }
}

function validateRevision(revision: SimulationAssumptionRevision): void {
  validateEffectiveFromDay(revision.effectiveFromDay);
  validateCreatedAt(revision.createdAt);
  validateRiskFreeRate(revision.riskFreeRate);
  validateAssumptionAssets(revision.assets, ASSET_CATALOG);
}

function validateEffectiveFromDay(day: number): void {
  if (!Number.isSafeInteger(day) || day < 0) {
    throw new Error("Assumption revision effectiveFromDay must be a non-negative safe integer.");
  }
}

function validateCreatedAt(createdAt: string): void {
  if (!isCanonicalIsoUtcTimestamp(createdAt)) {
    throw new Error("Assumption revision createdAt must be a canonical ISO UTC timestamp.");
  }
}

export function isCanonicalIsoUtcTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return false;

  try {
    return new Date(timestamp).toISOString() === value;
  } catch {
    return false;
  }
}

function cloneRevision(revision: SimulationAssumptionRevision): SimulationAssumptionRevision {
  return {
    ...revision,
    assets: revision.assets.map((asset) => ({ ...asset })),
  };
}

function compareCodeUnits(left: string, right: string): number {
  return left === right ? 0 : left < right ? -1 : 1;
}

export function compareAssumptionRevisionPrecedence(
  left: SimulationAssumptionRevision,
  right: SimulationAssumptionRevision,
): number {
  return (
    left.effectiveFromDay - right.effectiveFromDay ||
    compareCodeUnits(left.createdAt, right.createdAt) ||
    compareCodeUnits(left.id, right.id)
  );
}
