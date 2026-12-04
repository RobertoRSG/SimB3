import type { Portfolio, PortfolioValuationPoint, ScenarioConfig, Simulation } from "../domain/types";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";
import { generateScenarioPath } from "../simulation/pathGenerator";
import type { PricePoint } from "../simulation/scenarioTypes";
import { summarizeTemporalRun } from "../simulation/runSummary";
import { simulatePortfolioOverPath } from "../simulation/temporalSimulation";
import { buildPayoffPortfolio } from "./repriceOptions";
import { findScenarioForSimulation } from "./scenarioViewModel";

export interface TemporalRunViewModel {
  assumptionRevisionId: string;
  riskFreeRate: number;
  scenarioName: string;
  pricePath: PricePoint[];
  portfolioValuations: PortfolioValuationPoint[];
  summary: { finalPnl: number; minPnl: number; maxPnl: number };
}

export function buildTemporalRunViewModel(
  simulation: Simulation,
  portfolio: Portfolio,
  effectiveScenario: ScenarioConfig | undefined,
  assumptionRevision: SimulationAssumptionRevision,
): TemporalRunViewModel {
  if (assumptionRevision.simulationId !== simulation.id) {
    throw new Error("Assumption revision must belong to the temporal simulation.");
  }

  const resolvedScenario = effectiveScenario ?? findScenarioForSimulation(simulation);
  const pricePath = generateScenarioPath(simulation.baseAsset.initialPrice, resolvedScenario);
  const portfolioValuations = simulatePortfolioOverPath(
    buildPayoffPortfolio(portfolio),
    pricePath,
    assumptionRevision.riskFreeRate,
  );

  return {
    assumptionRevisionId: assumptionRevision.id,
    riskFreeRate: assumptionRevision.riskFreeRate,
    scenarioName: resolvedScenario.name,
    pricePath,
    portfolioValuations,
    summary: summarizeTemporalRun(portfolioValuations),
  };
}
