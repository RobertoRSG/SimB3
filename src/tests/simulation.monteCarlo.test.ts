import { describe, expect, it } from "vitest";
import type { Portfolio } from "../domain/types";
import { runMonteCarloSimulation } from "../simulation/monteCarlo";

const stockOnlyPortfolio: Portfolio = {
  id: "portfolio-stock",
  simulationId: "simulation-1",
  name: "Ação",
  createdAt: "2026-05-26T00:00:00.000Z",
  updatedAt: "2026-05-26T00:00:00.000Z",
  legs: [
    {
      id: "stock-1",
      assetClass: "stock",
      side: "buy",
      quantity: 100,
      entryPrice: 32,
      theoreticalPrice: null,
      manualPriceOverride: null,
      strike: null,
      expirationDays: null,
      volatility: null,
    },
  ],
};

describe("runMonteCarloSimulation", () => {
  it("generates deterministic results for the same seed", () => {
    const input = {
      portfolio: stockOnlyPortfolio,
      initialPrice: 32,
      durationDays: 30,
      driftAnnual: 0.08,
      volatilityAnnual: 0.25,
      riskFreeRate: 0.105,
      simulationCount: 20,
      seed: 42,
    };

    expect(runMonteCarloSimulation(input)).toEqual(runMonteCarloSimulation(input));
  });

  it("returns one result per simulation with final result, final price and worst point", () => {
    const result = runMonteCarloSimulation({
      portfolio: stockOnlyPortfolio,
      initialPrice: 32,
      durationDays: 30,
      driftAnnual: 0.08,
      volatilityAnnual: 0.25,
      riskFreeRate: 0.105,
      simulationCount: 10,
      seed: 7,
    });

    expect(result.runs).toHaveLength(10);
    expect(result.runs[0]).toEqual({
      id: 0,
      finalResult: expect.any(Number),
      finalUnderlyingPrice: expect.any(Number),
      worstResult: expect.any(Number),
      worstDay: expect.any(Number),
    });
    expect(result.runs.every((run) => run.finalUnderlyingPrice > 0)).toBe(true);
    expect(result.parameters).toMatchObject({
      initialPrice: 32,
      durationDays: 30,
      simulationCount: 10,
      seed: 7,
    });
  });

  it("supports a covered call without requiring product-code changes", () => {
    const coveredCall: Portfolio = {
      ...stockOnlyPortfolio,
      legs: [
        stockOnlyPortfolio.legs[0],
        {
          id: "call-1",
          assetClass: "call",
          side: "sell",
          quantity: 100,
          entryPrice: 0.43,
          theoreticalPrice: 0.43,
          manualPriceOverride: 0.43,
          strike: 34,
          expirationDays: 30,
          volatility: 0.28,
        },
      ],
    };

    const result = runMonteCarloSimulation({
      portfolio: coveredCall,
      initialPrice: 32,
      durationDays: 30,
      driftAnnual: 0.12,
      volatilityAnnual: 0.28,
      riskFreeRate: 0.105,
      simulationCount: 25,
      seed: 99,
    });

    expect(result.runs).toHaveLength(25);
    expect(result.runs.some((run) => run.finalResult !== 0)).toBe(true);
  });

  it("supports a protective put and a simple option spread", () => {
    const protectivePut: Portfolio = {
      ...stockOnlyPortfolio,
      legs: [
        stockOnlyPortfolio.legs[0],
        {
          id: "put-1",
          assetClass: "put",
          side: "buy",
          quantity: 100,
          entryPrice: 0.7,
          theoreticalPrice: 0.7,
          manualPriceOverride: 0.7,
          strike: 30,
          expirationDays: 30,
          volatility: 0.3,
        },
      ],
    };
    const callSpread: Portfolio = {
      ...stockOnlyPortfolio,
      legs: [
        {
          id: "call-buy",
          assetClass: "call",
          side: "buy",
          quantity: 100,
          entryPrice: 1.3,
          theoreticalPrice: 1.3,
          manualPriceOverride: 1.3,
          strike: 32,
          expirationDays: 30,
          volatility: 0.28,
        },
        {
          id: "call-sell",
          assetClass: "call",
          side: "sell",
          quantity: 100,
          entryPrice: 0.45,
          theoreticalPrice: 0.45,
          manualPriceOverride: 0.45,
          strike: 36,
          expirationDays: 30,
          volatility: 0.28,
        },
      ],
    };

    expect(
      runMonteCarloSimulation({
        portfolio: protectivePut,
        initialPrice: 32,
        durationDays: 30,
        driftAnnual: -0.08,
        volatilityAnnual: 0.35,
        riskFreeRate: 0.105,
        simulationCount: 10,
        seed: 12,
      }).runs,
    ).toHaveLength(10);
    expect(
      runMonteCarloSimulation({
        portfolio: callSpread,
        initialPrice: 32,
        durationDays: 30,
        driftAnnual: 0.08,
        volatilityAnnual: 0.28,
        riskFreeRate: 0.105,
        simulationCount: 10,
        seed: 13,
      }).runs,
    ).toHaveLength(10);
  });

  it("validates inputs before running", () => {
    expect(() =>
      runMonteCarloSimulation({
        portfolio: stockOnlyPortfolio,
        initialPrice: 0,
        durationDays: 30,
        driftAnnual: 0.08,
        volatilityAnnual: 0.25,
        riskFreeRate: 0.105,
        simulationCount: 10,
        seed: 42,
      }),
    ).toThrow("Initial price must be greater than zero.");
    expect(() =>
      runMonteCarloSimulation({
        portfolio: stockOnlyPortfolio,
        initialPrice: 32,
        durationDays: 0,
        driftAnnual: 0.08,
        volatilityAnnual: 0.25,
        riskFreeRate: 0.105,
        simulationCount: 10,
        seed: 42,
      }),
    ).toThrow("Duration days must be greater than zero.");
    expect(() =>
      runMonteCarloSimulation({
        portfolio: stockOnlyPortfolio,
        initialPrice: 32,
        durationDays: 30,
        driftAnnual: 0.08,
        volatilityAnnual: -0.1,
        riskFreeRate: 0.105,
        simulationCount: 10,
        seed: 42,
      }),
    ).toThrow("Volatility must be greater than or equal to zero.");
    expect(() =>
      runMonteCarloSimulation({
        portfolio: stockOnlyPortfolio,
        initialPrice: 32,
        durationDays: 30,
        driftAnnual: 0.08,
        volatilityAnnual: 0.25,
        riskFreeRate: 0.105,
        simulationCount: 0,
        seed: 42,
      }),
    ).toThrow("Simulation count must be greater than zero.");
  });
});
