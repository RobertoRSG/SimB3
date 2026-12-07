import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Portfolio, Simulation } from "../domain/types";
import { SCENARIO_PRESETS } from "../simulation/scenarioPresets";
import { buildScenarioMatrix } from "../analysis/scenarioMatrix";

const forbiddenRecommendationWords = [
  "Aprovada",
  "Rejeitada",
  "Vale a pena",
  "Operar",
  "Não operar",
  "Não operar",
];

const simulation: Simulation = {
  id: "simulation-1",
  name: "Matriz de cenários",
  createdAt: "2026-05-08T00:00:00.000Z",
  updatedAt: "2026-05-08T00:00:00.000Z",
  baseAsset: {
    ticker: "PETR4",
    name: "PETR4 sintética",
    initialPrice: 32,
  },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: null,
  portfolioIds: ["portfolio-stock"],
  runIds: [],
  journalEntryIds: [],
};

const stockOnlyPortfolio: Portfolio = {
  id: "portfolio-stock",
  simulationId: "simulation-1",
  name: "PETR4 sintética comprada",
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
  createdAt: "2026-05-08T00:00:00.000Z",
  updatedAt: "2026-05-08T00:00:00.000Z",
};

describe("buildScenarioMatrix", () => {
  it("does not depend on UI helpers", () => {
    const source = readFileSync(new URL("../analysis/scenarioMatrix.ts", import.meta.url), "utf8");

    expect(source).not.toContain("../ui/");
  });

  it("summarizes every synthetic scenario for the same portfolio", () => {
    const matrix = buildScenarioMatrix({
      simulation,
      portfolio: stockOnlyPortfolio,
      maxAcceptableLoss: 1000,
    });

    expect(matrix.portfolioId).toBe("portfolio-stock");
    expect(matrix.baseAssetTicker).toBe("PETR4");
    expect(matrix.rows).toHaveLength(SCENARIO_PRESETS.length);
    expect(matrix.summary.totalScenarios).toBe(SCENARIO_PRESETS.length);
    expect(matrix.rows.map((row) => row.scenarioId)).toEqual(
      SCENARIO_PRESETS.map((scenario) => scenario.id),
    );
    expect(new Set(matrix.rows.map((row) => row.scenarioName)).size).toBe(
      SCENARIO_PRESETS.length,
    );
    expect(matrix.rows.every((row) => Number.isFinite(row.finalResult))).toBe(true);
    expect(matrix.rows.every((row) => Number.isFinite(row.finalUnderlyingPrice))).toBe(true);
  });

  it("uses the selected study duration for every matrix scenario", () => {
    const defaultMatrix = buildScenarioMatrix({
      simulation,
      portfolio: stockOnlyPortfolio,
      maxAcceptableLoss: 0,
    });
    const matrix = buildScenarioMatrix({
      simulation,
      portfolio: stockOnlyPortfolio,
      durationDays: 180,
      maxAcceptableLoss: 0,
    });
    const defaultGradualUp = defaultMatrix.rows.find(
      (row) => row.scenarioId === "scenario-gradual_up",
    );
    const extendedGradualUp = matrix.rows.find(
      (row) => row.scenarioId === "scenario-gradual_up",
    );

    expect(matrix.rows).toHaveLength(SCENARIO_PRESETS.length);
    expect(matrix.rows.every((row) => Number.isFinite(row.finalResult))).toBe(true);
    expect(matrix.rows.every((row) => Number.isFinite(row.finalUnderlyingPrice))).toBe(true);
    expect(extendedGradualUp?.finalUnderlyingPrice).not.toBe(
      defaultGradualUp?.finalUnderlyingPrice,
    );
  });

  it("identifies best, worst, and largest drawdown scenarios", () => {
    const matrix = buildScenarioMatrix({
      simulation,
      portfolio: stockOnlyPortfolio,
      maxAcceptableLoss: 1000,
    });
    const bestRow = matrix.rows.reduce((best, row) =>
      row.finalResult > best.finalResult ? row : best,
    );
    const worstRow = matrix.rows.reduce((worst, row) =>
      row.finalResult < worst.finalResult ? row : worst,
    );
    const largestDrawdownRow = matrix.rows.reduce((largest, row) =>
      row.maxDrawdownAmount > largest.maxDrawdownAmount ? row : largest,
    );

    expect(matrix.summary.bestScenario).toEqual(bestRow);
    expect(matrix.summary.worstScenario).toEqual(worstRow);
    expect(matrix.summary.largestDrawdownScenario).toEqual(largestDrawdownRow);
    expect(matrix.summary.positiveScenarios + matrix.summary.negativeScenarios).toBeGreaterThan(0);
    expect(
      matrix.summary.positiveScenarios +
        matrix.summary.negativeScenarios +
        matrix.summary.neutralScenarios,
    ).toBe(SCENARIO_PRESETS.length);
  });

  it("uses analytical language instead of recommendation language", () => {
    const matrix = buildScenarioMatrix({
      simulation,
      portfolio: stockOnlyPortfolio,
      maxAcceptableLoss: 1000,
    });
    const generatedCopy = [
      matrix.summary.dominantPattern,
      matrix.summary.summaryText,
      ...matrix.rows.flatMap((row) => [row.statusLabel, row.interpretation]),
    ].join(" ");

    expect(matrix.rows.map((row) => row.statusLabel)).toContain("Resultado positivo no cenário");
    expect(matrix.rows.map((row) => row.statusLabel)).toContain("Resultado negativo no cenário");
    expect(generatedCopy).toContain("cenário");
    expect(hasRecommendationLanguage(generatedCopy)).toBe(false);
  });

  it("formats currency inside scenario interpretation with Brazilian separators", () => {
    const matrix = buildScenarioMatrix({
      simulation,
      portfolio: stockOnlyPortfolio,
      maxAcceptableLoss: 1000,
    });
    const generatedCopy = [
      matrix.summary.summaryText,
      ...matrix.rows.map((row) => row.interpretation),
    ].join(" ");

    expect(generatedCopy).toMatch(/R\$ -?\d{1,3}(?:\.\d{3})*,\d{2}/);
    expect(generatedCopy).not.toMatch(/R\$ -?\d+\.\d{2}/);
  });

  it("recommendation language guard catches case and accent variants", () => {
    expect(hasRecommendationLanguage("operar")).toBe(true);
    expect(hasRecommendationLanguage("REJEITADA")).toBe(true);
    expect(hasRecommendationLanguage("não operar")).toBe(true);
    expect(hasRecommendationLanguage("não operar")).toBe(true);
  });
});

function hasRecommendationLanguage(copy: string): boolean {
  const normalizedCopy = normalizeLanguage(copy);

  return forbiddenRecommendationWords.some((forbiddenWord) =>
    normalizedCopy.includes(normalizeLanguage(forbiddenWord)),
  );
}

function normalizeLanguage(copy: string): string {
  return copy
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
