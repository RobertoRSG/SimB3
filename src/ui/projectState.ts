import type { Portfolio, ProjectState, Simulation } from "../domain/types";

export function findPortfolioForSimulation(
  portfolios: Portfolio[],
  simulationId: string,
): Portfolio | null {
  return portfolios.find((portfolio) => portfolio.simulationId === simulationId) ?? null;
}

export function requirePortfoliosForSimulations(project: ProjectState): ProjectState {
  project.simulations.forEach((simulation) => {
    if (!findPortfolioForSimulation(project.portfolios, simulation.id)) {
      throw new Error(
        `Project file must include a portfolio for simulation ${getSimulationLabel(simulation)}.`,
      );
    }
  });

  return project;
}

function getSimulationLabel(simulation: Simulation): string {
  return simulation.name.trim() || simulation.id;
}
