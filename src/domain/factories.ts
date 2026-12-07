import type { Leg, Portfolio, ScenarioConfig, Simulation, TradeThesis } from "./types";
import { createLocalId } from "./ids";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";

const DEFAULT_PETR4_PRICE = buildCatalogInitialAssetPrices().PETR4;

const now = () => new Date().toISOString();
const id = createLocalId;

export function createDefaultSimulation(): Simulation {
  const createdAt = now();

  return {
    id: id("sim"),
    name: "Estudo PETR4 sintética",
    createdAt,
    updatedAt: createdAt,
    baseAsset: {
      ticker: "PETR4",
      name: "PETR4 sintética",
      initialPrice: DEFAULT_PETR4_PRICE,
    },
    initialAssetPrices: buildCatalogInitialAssetPrices(),
    durationDays: 30,
    riskFreeRate: 0.105,
    defaultVolatility: 0.28,
    scenarioId: null,
    portfolioIds: [],
    runIds: [],
    journalEntryIds: [],
  };
}

export function createDefaultScenarioConfig(): ScenarioConfig {
  return {
    id: id("scenario"),
    name: "Cenário base lateral",
    kind: "calm_sideways",
    driftAnnual: 0,
    volatilityAnnual: 0.28,
    durationDays: 30,
    shockDay: null,
    shockPercent: null,
    volatilityShiftPercent: null,
  };
}

export function createDefaultTradeThesis(simulation: Simulation): TradeThesis {
  const createdAt = now();
  const initialPrice = simulation.baseAsset.initialPrice;

  return {
    id: id("thesis"),
    simulationId: simulation.id,
    direction: "bullish",
    intensity: "moderate",
    horizonDays: simulation.durationDays,
    targetPrice: Math.round(initialPrice * 1.0625 * 100) / 100,
    invalidationPrice: Math.round(initialPrice * 0.9375 * 100) / 100,
    availableCapital: 5000,
    maxAcceptableLoss: 1000,
    notes: "Hipótese inicial para validar a operação antes da execução.",
    createdAt,
    updatedAt: createdAt,
  };
}

export function createDefaultPortfolio(simulationId: string): Portfolio {
  return createPortfolio(simulationId, "Carteira 1");
}

export function createPortfolio(
  simulationId: string,
  name: string,
  legs: Leg[] = [createStockLeg()],
): Portfolio {
  const createdAt = now();

  return {
    id: id("portfolio"),
    simulationId,
    name,
    legs,
    createdAt,
    updatedAt: createdAt,
  };
}

export function copyLegWithNewId(leg: Leg): Leg {
  return {
    ...leg,
    id: id("leg"),
  };
}

export function createStockLeg(): Leg {
  return {
    id: id("leg"),
    assetClass: "stock",
    side: "buy",
    quantity: 100,
    entryPrice: DEFAULT_PETR4_PRICE,
    theoreticalPrice: null,
    manualPriceOverride: null,
    strike: null,
    expirationDays: null,
    volatility: null,
  };
}

export function createOptionLeg(assetClass: "call" | "put"): Leg {
  return {
    id: id("leg"),
    assetClass,
    side: "buy",
    quantity: 100,
    entryPrice: 0,
    theoreticalPrice: null,
    manualPriceOverride: null,
    strike: assetClass === "call" ? 34 : 30,
    expirationDays: 30,
    volatility: 0.28,
  };
}
