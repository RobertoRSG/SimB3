import type { Simulation } from "../domain/types";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";
import { resolveSimulationInitialAssetPrices } from "../catalog/initialAssetPrices";

type PersistedSimulation = Omit<Simulation, "scenarioId" | "initialAssetPrices"> & {
  scenarioId?: unknown;
  initialAssetPrices?: unknown;
};

export function normalizeSimulation(simulation: Simulation | PersistedSimulation): Simulation {
  const scenarioId = simulation.scenarioId;
  const normalizedScenarioId =
    typeof scenarioId === "string" || scenarioId === null ? scenarioId : null;
  const preliminary = {
    ...simulation,
    scenarioId: normalizedScenarioId,
  } as Simulation;
  const initialAssetPrices = resolveSimulationInitialAssetPrices(preliminary);
  const baseTicker = simulation.baseAsset.ticker.trim().toUpperCase();

  return {
    ...simulation,
    scenarioId: normalizedScenarioId,
    baseAsset: {
      ...simulation.baseAsset,
      initialPrice: initialAssetPrices[baseTicker] ?? simulation.baseAsset.initialPrice,
    },
    initialAssetPrices,
  };
}

export function normalizeAssumptionRevisions(
  simulations: readonly Simulation[],
  revisions: readonly SimulationAssumptionRevision[] | undefined,
): SimulationAssumptionRevision[] {
  return ensureInitialAssumptionRevisions(simulations, revisions ?? []).revisions;
}
