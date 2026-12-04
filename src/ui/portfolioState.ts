import { copyLegWithNewId, createPortfolio } from "../domain/factories";
import type { Portfolio } from "../domain/types";

const PORTFOLIO_NAME_REQUIRED = "Portfolio name is required.";
const LAST_PORTFOLIO_FOR_SIMULATION =
  "Cannot remove the last portfolio for a simulation.";
const PORTFOLIO_NOT_FOUND_FOR_SIMULATION = "Portfolio not found for simulation.";

export function createPortfolioForSimulation(simulationId: string, name: string): Portfolio {
  return createPortfolio(simulationId, requirePortfolioName(name));
}

export function duplicatePortfolio(portfolio: Portfolio): Portfolio {
  return createPortfolio(
    portfolio.simulationId,
    `${portfolio.name} copia`,
    portfolio.legs.map(copyLegWithNewId),
  );
}

export function renamePortfolio(portfolio: Portfolio, name: string): Portfolio {
  return {
    ...portfolio,
    name: requirePortfolioName(name),
    updatedAt: new Date().toISOString(),
  };
}

export function removePortfolioForSimulation(
  portfolios: Portfolio[],
  simulationId: string,
  portfolioId: string,
): Portfolio[] {
  const simulationPortfolios = portfolios.filter(
    (portfolio) => portfolio.simulationId === simulationId,
  );
  const target = simulationPortfolios.find((portfolio) => portfolio.id === portfolioId);

  if (!target) {
    throw new Error(PORTFOLIO_NOT_FOUND_FOR_SIMULATION);
  }

  if (simulationPortfolios.length <= 1) {
    throw new Error(LAST_PORTFOLIO_FOR_SIMULATION);
  }

  return portfolios.filter(
    (portfolio) => portfolio.simulationId !== simulationId || portfolio.id !== portfolioId,
  );
}

function requirePortfolioName(name: string): string {
  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error(PORTFOLIO_NAME_REQUIRED);
  }

  return trimmedName;
}
