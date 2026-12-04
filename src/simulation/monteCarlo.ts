import type { Portfolio, PortfolioValuationPoint } from "../domain/types";
import type { PricePoint } from "./scenarioTypes";
import { simulatePortfolioOverPath } from "./temporalSimulation";

const MIN_PRICE = 0.01;

export interface MonteCarloInput {
  portfolio: Portfolio;
  initialPrice: number;
  durationDays: number;
  driftAnnual: number;
  volatilityAnnual: number;
  riskFreeRate: number;
  simulationCount: number;
  seed: number;
}

export interface MonteCarloRunResult {
  id: number;
  finalResult: number;
  finalUnderlyingPrice: number;
  worstResult: number;
  worstDay: number;
}

export interface MonteCarloResult {
  parameters: Omit<MonteCarloInput, "portfolio"> & {
    portfolioId: string;
  };
  runs: MonteCarloRunResult[];
}

export function runMonteCarloSimulation(input: MonteCarloInput): MonteCarloResult {
  validateMonteCarloInput(input);

  const random = createSeededRandom(input.seed);
  const runs: MonteCarloRunResult[] = [];

  for (let index = 0; index < input.simulationCount; index += 1) {
    const path = generateMonteCarloPath(input, random);
    const valuations = simulatePortfolioOverPath(
      input.portfolio,
      path,
      input.riskFreeRate,
    );
    runs.push(toRunResult(index, path, valuations));
  }

  return {
    parameters: {
      portfolioId: input.portfolio.id,
      initialPrice: input.initialPrice,
      durationDays: input.durationDays,
      driftAnnual: input.driftAnnual,
      volatilityAnnual: input.volatilityAnnual,
      riskFreeRate: input.riskFreeRate,
      simulationCount: input.simulationCount,
      seed: input.seed,
    },
    runs,
  };
}

function validateMonteCarloInput(input: MonteCarloInput): void {
  if (!Number.isFinite(input.initialPrice) || input.initialPrice <= 0) {
    throw new Error("Initial price must be greater than zero.");
  }

  if (!Number.isInteger(input.durationDays) || input.durationDays <= 0) {
    throw new Error("Duration days must be greater than zero.");
  }

  if (!Number.isFinite(input.driftAnnual)) {
    throw new Error("Drift must be finite.");
  }

  if (!Number.isFinite(input.volatilityAnnual) || input.volatilityAnnual < 0) {
    throw new Error("Volatility must be greater than or equal to zero.");
  }

  if (!Number.isInteger(input.simulationCount) || input.simulationCount <= 0) {
    throw new Error("Simulation count must be greater than zero.");
  }

  if (!Number.isFinite(input.riskFreeRate)) {
    throw new Error("Risk-free rate must be finite.");
  }

  if (!Number.isFinite(input.seed)) {
    throw new Error("Seed must be finite.");
  }
}

function generateMonteCarloPath(
  input: MonteCarloInput,
  random: () => number,
): PricePoint[] {
  const path: PricePoint[] = [
    {
      day: 0,
      underlyingPrice: roundTo(input.initialPrice, 2),
      volatilityAnnual: roundTo(input.volatilityAnnual, 6),
    },
  ];
  const dailyDrift = input.driftAnnual / 365;
  const dailyVolatility = input.volatilityAnnual / Math.sqrt(365);
  let price = input.initialPrice;

  for (let day = 1; day <= input.durationDays; day += 1) {
    const shock = randomNormal(random);
    price *= Math.exp(
      dailyDrift - 0.5 * dailyVolatility ** 2 + dailyVolatility * shock,
    );
    price = Math.max(MIN_PRICE, price);

    path.push({
      day,
      underlyingPrice: roundTo(price, 2),
      volatilityAnnual: roundTo(input.volatilityAnnual, 6),
    });
  }

  return path;
}

function toRunResult(
  id: number,
  path: PricePoint[],
  valuations: PortfolioValuationPoint[],
): MonteCarloRunResult {
  const finalValuation = valuations[valuations.length - 1] ?? {
    day: 0,
    pnl: 0,
  };
  const worstValuation = valuations.reduce(
    (worst, point) => (point.pnl < worst.pnl ? point : worst),
    valuations[0] ?? finalValuation,
  );
  const finalPrice = path[path.length - 1]?.underlyingPrice ?? 0;

  return {
    id,
    finalResult: roundCurrency(finalValuation.pnl),
    finalUnderlyingPrice: roundTo(finalPrice, 2),
    worstResult: roundCurrency(worstValuation.pnl),
    worstDay: worstValuation.day,
  };
}

function createSeededRandom(seed: number): () => number {
  let state = Math.trunc(seed) >>> 0;

  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function randomNormal(random: () => number): number {
  const u1 = Math.max(random(), Number.EPSILON);
  const u2 = random();

  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
