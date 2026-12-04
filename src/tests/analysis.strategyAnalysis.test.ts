import { describe, expect, it } from "vitest";
import type { Portfolio } from "../domain/types";
import { buildStrategyAnalysis } from "../analysis/strategyAnalysis";
import { buildPayoffPriceRange, calculatePortfolioPayoffSeries } from "../pricing/portfolio";

const stockOnly: Portfolio = {
  id: "portfolio-stock",
  simulationId: "sim-1",
  name: "Compra simples",
  createdAt: "2026-05-12T00:00:00.000Z",
  updatedAt: "2026-05-12T00:00:00.000Z",
  legs: [
    {
      id: "stock",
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

const coveredCall: Portfolio = {
  ...stockOnly,
  id: "portfolio-covered-call",
  name: "Venda coberta",
  legs: [
    stockOnly.legs[0],
    {
      id: "short-call",
      assetClass: "call",
      side: "sell",
      quantity: 100,
      entryPrice: 0.5,
      theoreticalPrice: 0.5,
      manualPriceOverride: null,
      strike: 34,
      expirationDays: 30,
      volatility: 0.28,
    },
  ],
};

describe("buildStrategyAnalysis", () => {
  it("builds a didactic analysis for a stock-only portfolio", () => {
    const priceRange = buildPayoffPriceRange(32);
    const payoffSeries = calculatePortfolioPayoffSeries(stockOnly, priceRange);
    const analysis = buildStrategyAnalysis({
      portfolio: stockOnly,
      currentPrice: 32,
      payoffSeries,
      exerciseComparison: null,
    });

    expect(analysis.summary).toBe(
      "Esta carteira acompanha diretamente o movimento do ativo: tende a ganhar com alta e perder com queda.",
    );
    expect(analysis.metrics.initialCost).toBe(3200);
    expect(analysis.metrics.payoffAtCurrentPrice).toBe(0);
    expect(analysis.expirationSummary.hasOptions).toBe(false);
    expect(analysis.warnings).toContain(
      "Analise sintetica: nao considera custos, impostos, liquidez, dividendos ou dados reais de mercado.",
    );
  });

  it("builds a covered-call narrative with option warnings", () => {
    const priceRange = buildPayoffPriceRange(32);
    const payoffSeries = calculatePortfolioPayoffSeries(coveredCall, priceRange);
    const analysis = buildStrategyAnalysis({
      portfolio: coveredCall,
      currentPrice: 32,
      payoffSeries,
      exerciseComparison: {
        rows: [],
        totals: { exerciseValue: 0, closeValue: 0, difference: 0 },
      },
    });

    expect(analysis.summary).toBe(
      "Esta estrategia combina ativo comprado com opcao vendida: pode reduzir parte da perda pelo premio, mas limita ganhos acima do strike.",
    );
    expect(analysis.expirationSummary.hasOptions).toBe(true);
    expect(analysis.expirationSummary.soldOptionCount).toBe(1);
    expect(analysis.warnings).toContain(
      "Venda de opcao detectada: pode haver obrigacao teorica no vencimento.",
    );
  });
});
