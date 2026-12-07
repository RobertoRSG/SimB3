import { describe, expect, it } from "vitest";
import { buildOperationalReplay } from "../analysis/operationalReplay";
import type { Portfolio, Simulation } from "../domain/types";
import { calculateInitialCost, calculatePortfolioPayoff } from "../pricing/portfolio";
import { simulatePortfolioOverPath } from "../simulation/temporalSimulation";
import type { PricePoint } from "../simulation/scenarioTypes";

const baseSimulation: Simulation = {
  id: "simulation-rc",
  name: "RC PETR4",
  createdAt: "2026-05-26T00:00:00.000Z",
  updatedAt: "2026-05-26T00:00:00.000Z",
  baseAsset: {
    ticker: "PETR4",
    name: "PETR4 sintética",
    initialPrice: 32,
  },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-calm_sideways",
  portfolioIds: ["portfolio-rc"],
  runIds: [],
  journalEntryIds: [],
};

const calmPath: PricePoint[] = [
  { day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 },
  { day: 15, underlyingPrice: 33, volatilityAnnual: 0.28 },
  { day: 30, underlyingPrice: 35, volatilityAnnual: 0.28 },
];

const fallingPath: PricePoint[] = [
  { day: 0, underlyingPrice: 32, volatilityAnnual: 0.3 },
  { day: 15, underlyingPrice: 29, volatilityAnnual: 0.36 },
  { day: 30, underlyingPrice: 26, volatilityAnnual: 0.34 },
];

describe("V1 RC practical operation flows", () => {
  it("keeps a stock-only portfolio understandable across payoff, temporal simulation and replay", () => {
    const portfolio = makePortfolio("Carteira apenas com ação", [
      makeStockLeg("stock-1", "buy", 100, 32),
    ]);

    const valuations = simulatePortfolioOverPath(portfolio, calmPath, baseSimulation.riskFreeRate);
    const replay = buildOperationalReplay({
      simulation: baseSimulation,
      portfolio,
      pricePath: calmPath,
      portfolioValuations: valuations,
      selectedDay: 30,
    });

    expect(calculateInitialCost(portfolio)).toBe(3200);
    expect(calculatePortfolioPayoff(portfolio, 35)).toBe(300);
    expect(valuations[valuations.length - 1]).toMatchObject({ day: 30, value: 3500, pnl: 300 });
    expect(replay.exerciseSummary).toMatchObject({
      status: "no-options",
      label: "Não há opções válidas nesta carteira",
    });
    expect(replay.legRows).toHaveLength(1);
  });

  it("models a covered call as stock exposure plus received premium and capped upside", () => {
    const portfolio = makePortfolio("Ação + call vendida", [
      makeStockLeg("stock-1", "buy", 100, 32),
      makeOptionLeg("call-1", "call", "sell", 100, 0.43, 34, 30, 0.28),
    ]);

    const valuations = simulatePortfolioOverPath(portfolio, calmPath, baseSimulation.riskFreeRate);
    const replay = buildOperationalReplay({
      simulation: baseSimulation,
      portfolio,
      pricePath: calmPath,
      portfolioValuations: valuations,
      selectedDay: 30,
    });

    expect(calculateInitialCost(portfolio)).toBe(3157);
    expect(calculatePortfolioPayoff(portfolio, 35)).toBe(243);
    expect(calculatePortfolioPayoff(portfolio, 40)).toBe(243);
    expect(replay.exerciseSummary.status).toBe("has-options");
    expect(replay.relevantStrike).toMatchObject({ strike: 34, relation: "above" });
    expect(replay.legRows.find((row) => row.legId === "call-1")).toMatchObject({
      assetLabel: "Call",
      operationLabel: "Venda",
      strike: 34,
      daysRemaining: 0,
    });
  });

  it("models a protective put as stock exposure plus a paid premium that cushions downside", () => {
    const unprotected = makePortfolio("Ação sem proteção", [
      makeStockLeg("stock-1", "buy", 100, 32),
    ]);
    const protectedPortfolio = makePortfolio("Ação + put de proteção", [
      makeStockLeg("stock-1", "buy", 100, 32),
      makeOptionLeg("put-1", "put", "buy", 100, 0.7, 30, 30, 0.3),
    ]);

    const valuations = simulatePortfolioOverPath(
      protectedPortfolio,
      fallingPath,
      baseSimulation.riskFreeRate,
    );
    const replay = buildOperationalReplay({
      simulation: baseSimulation,
      portfolio: protectedPortfolio,
      pricePath: fallingPath,
      portfolioValuations: valuations,
      selectedDay: 30,
    });

    expect(calculateInitialCost(protectedPortfolio)).toBe(3270);
    expect(calculatePortfolioPayoff(unprotected, 26)).toBe(-600);
    expect(calculatePortfolioPayoff(protectedPortfolio, 26)).toBe(-270);
    expect(replay.legRows.find((row) => row.legId === "put-1")).toMatchObject({
      assetLabel: "Put",
      operationLabel: "Compra",
      intrinsicValue: 400,
    });
  });

  it("models a simple call spread with limited risk and limited upside without requiring a stock leg", () => {
    const portfolio = makePortfolio("Trava de call", [
      makeOptionLeg("call-buy", "call", "buy", 100, 1.3, 32, 30, 0.28),
      makeOptionLeg("call-sell", "call", "sell", 100, 0.45, 36, 30, 0.28),
    ]);

    const valuations = simulatePortfolioOverPath(portfolio, calmPath, baseSimulation.riskFreeRate);
    const replay = buildOperationalReplay({
      simulation: baseSimulation,
      portfolio,
      pricePath: calmPath,
      portfolioValuations: valuations,
      selectedDay: 30,
    });

    expect(calculateInitialCost(portfolio)).toBe(85);
    expect(calculatePortfolioPayoff(portfolio, 30)).toBe(-85);
    expect(calculatePortfolioPayoff(portfolio, 40)).toBe(315);
    expect(replay.legRows).toHaveLength(2);
    expect(replay.exerciseSummary.status).toBe("has-options");
  });

  it("keeps edit-style changes local to portfolio inputs and reflected in calculations", () => {
    const original = makePortfolio("Ação + call vendida", [
      makeStockLeg("stock-1", "buy", 100, 32),
      makeOptionLeg("call-1", "call", "sell", 100, 0.43, 34, 30, 0.28),
    ]);
    const edited = {
      ...original,
      legs: original.legs.map((leg) =>
        leg.id === "call-1"
          ? { ...leg, entryPrice: 0.6, manualPriceOverride: 0.6, strike: 35, expirationDays: 20 }
          : leg,
      ),
    };

    expect(calculateInitialCost(original)).toBe(3157);
    expect(calculateInitialCost(edited)).toBe(3140);
    expect(calculatePortfolioPayoff(original, 36)).toBe(243);
    expect(calculatePortfolioPayoff(edited, 36)).toBe(360);
  });
});

function makePortfolio(name: string, legs: Portfolio["legs"]): Portfolio {
  return {
    id: "portfolio-rc",
    simulationId: baseSimulation.id,
    name,
    createdAt: "2026-05-26T00:00:00.000Z",
    updatedAt: "2026-05-26T00:00:00.000Z",
    legs,
  };
}

function makeStockLeg(
  id: string,
  side: "buy" | "sell",
  quantity: number,
  entryPrice: number,
): Portfolio["legs"][number] {
  return {
    id,
    assetClass: "stock",
    side,
    quantity,
    entryPrice,
    theoreticalPrice: null,
    manualPriceOverride: null,
    strike: null,
    expirationDays: null,
    volatility: null,
  };
}

function makeOptionLeg(
  id: string,
  assetClass: "call" | "put",
  side: "buy" | "sell",
  quantity: number,
  entryPrice: number,
  strike: number,
  expirationDays: number,
  volatility: number,
): Portfolio["legs"][number] {
  return {
    id,
    assetClass,
    side,
    quantity,
    entryPrice,
    theoreticalPrice: entryPrice,
    manualPriceOverride: entryPrice,
    strike,
    expirationDays,
    volatility,
  };
}
