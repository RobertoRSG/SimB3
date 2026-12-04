import type { ProjectState } from "../domain/types";

export interface RemoveSimulationResult {
  project: ProjectState;
  selectedSimulationId: string;
  selectedPortfolioId: string;
}

export function removeSimulationFromProjectState(
  project: ProjectState,
  simulationId: string,
): RemoveSimulationResult {
  if (project.simulations.length <= 1) {
    throw new Error("Não é possivel remover o ultimo estudo.");
  }

  const nextSimulations = project.simulations.filter((simulation) => simulation.id !== simulationId);
  const nextSimulation = nextSimulations[0];

  if (!nextSimulation) {
    throw new Error("Não há estudo disponivel apos a remocao.");
  }

  const nextProject: ProjectState = {
    simulations: nextSimulations,
    portfolios: project.portfolios.filter((portfolio) => portfolio.simulationId !== simulationId),
    runs: project.runs.filter((run) => run.simulationId !== simulationId),
    journalEntries: project.journalEntries.filter(
      (entry) => entry.simulationId !== simulationId,
    ),
    tradeTheses: project.tradeTheses.filter((thesis) => thesis.simulationId !== simulationId),
    simulatedAccounts: project.simulatedAccounts.filter(
      (account) => account.simulationId !== simulationId,
    ),
    simulatedOrders: project.simulatedOrders.filter((order) => order.simulationId !== simulationId),
    pendingOrders: project.pendingOrders.filter((order) => order.simulationId !== simulationId),
    timelineEvents: project.timelineEvents.filter((event) => event.simulationId !== simulationId),
    accountCheckpoints: project.accountCheckpoints.filter(
      (checkpoint) => checkpoint.simulationId !== simulationId,
    ),
    marketSegments: project.marketSegments.filter(
      (segment) => segment.simulationId !== simulationId,
    ),
    marketCandles: project.marketCandles.filter((candle) => candle.simulationId !== simulationId),
    dailyAccountSnapshots: project.dailyAccountSnapshots.filter(
      (snapshot) => snapshot.simulationId !== simulationId,
    ),
    optionContracts: project.optionContracts.filter(
      (contract) => contract.simulationId !== simulationId,
    ),
    optionQuotes: project.optionQuotes.filter((quote) => quote.simulationId !== simulationId),
    assumptionRevisions: project.assumptionRevisions.filter(
      (revision) => revision.simulationId !== simulationId,
    ),
  };

  return {
    project: nextProject,
    selectedSimulationId: nextSimulation.id,
    selectedPortfolioId:
      findFirstPortfolioIdForSimulation(nextProject.portfolios, nextSimulation.id) ?? "",
  };
}

function findFirstPortfolioIdForSimulation(
  portfolios: ProjectState["portfolios"],
  simulationId: string,
): string | null {
  return portfolios.find((portfolio) => portfolio.simulationId === simulationId)?.id ?? null;
}
