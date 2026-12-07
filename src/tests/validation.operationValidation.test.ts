import { describe, expect, it } from "vitest";
import type { Portfolio, TradeThesis } from "../domain/types";
import { validateOperation } from "../validation/operationValidation";

const thesis: TradeThesis = {
  id: "thesis-1",
  simulationId: "sim-1",
  direction: "bullish",
  intensity: "moderate",
  horizonDays: 30,
  targetPrice: 34,
  invalidationPrice: 30,
  availableCapital: 4000,
  maxAcceptableLoss: 500,
  notes: "Alta moderada",
  createdAt: "2026-05-13T00:00:00.000Z",
  updatedAt: "2026-05-13T00:00:00.000Z",
};

const stockOnly: Portfolio = {
  id: "portfolio-1",
  simulationId: "sim-1",
  name: "Compra simples",
  createdAt: "2026-05-13T00:00:00.000Z",
  updatedAt: "2026-05-13T00:00:00.000Z",
  legs: [
    {
      id: "leg-1",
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

describe("validateOperation", () => {
  it("validates target, invalidation, capital and risk for a candidate operation", () => {
    const result = validateOperation({
      thesis,
      portfolio: stockOnly,
      currentPrice: 32,
    });

    expect(result.thesisFit).toBe("good");
    expect(result.riskFit).toBe("good");
    expect(result.capitalFit).toBe("good");
    expect(result.metrics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "Resultado no alvo", value: 200, status: "ok" }),
        expect.objectContaining({ label: "Resultado na invalidação", value: -200, status: "ok" }),
        expect.objectContaining({ label: "Capital necessário", value: 3200, status: "ok" }),
      ]),
    );
    expect(result.scenarioResults).toHaveLength(7);
    expect(result.summary).toContain("coerente");
  });

  it("marks a bullish thesis with inverted target geometry as invalid", () => {
    const result = validateOperation({
      thesis: { ...thesis, targetPrice: 30, invalidationPrice: 34 },
      portfolio: stockOnly,
      currentPrice: 32,
    });

    expect(result.thesisFit).toBe("invalid");
  });

  it("marks a bearish thesis with inverted target geometry as invalid", () => {
    const result = validateOperation({
      thesis: {
        ...thesis,
        direction: "bearish",
        targetPrice: 34,
        invalidationPrice: 30,
      },
      portfolio: stockOnly,
      currentPrice: 32,
    });

    expect(result.thesisFit).toBe("invalid");
  });

  it("does not classify a directional stock trade as a good sideways fit", () => {
    const result = validateOperation({
      thesis: {
        ...thesis,
        direction: "sideways",
        targetPrice: 32,
        invalidationPrice: 32,
      },
      portfolio: stockOnly,
      currentPrice: 32,
    });

    expect(result.thesisFit).not.toBe("good");
  });

  it("marks uncovered short call risk as invalid with a finite loss limit", () => {
    const shortCall: Portfolio = {
      ...stockOnly,
      name: "Call vendida descoberta",
      legs: [
        {
          id: "leg-call",
          assetClass: "call",
          side: "sell",
          quantity: 100,
          entryPrice: 0.4,
          theoreticalPrice: 0.4,
          manualPriceOverride: null,
          strike: 34,
          expirationDays: 30,
          volatility: 0.28,
        },
      ],
    };

    const result = validateOperation({
      thesis,
      portfolio: shortCall,
      currentPrice: 32,
    });

    expect(result.riskFit).toBe("invalid");
    expect(result.warnings).toContain(
      "Venda de call descoberta detectada: a perda teórica pode ser ilimitada.",
    );
  });

  it("does not mark protected call spreads as unlimited risk", () => {
    const callSpread: Portfolio = {
      ...stockOnly,
      name: "Trava de alta",
      legs: [
        {
          id: "leg-long-call",
          assetClass: "call",
          side: "buy",
          quantity: 100,
          entryPrice: 0.7,
          theoreticalPrice: 0.7,
          manualPriceOverride: null,
          strike: 33,
          expirationDays: 30,
          volatility: 0.28,
        },
        {
          id: "leg-short-call",
          assetClass: "call",
          side: "sell",
          quantity: 100,
          entryPrice: 0.4,
          theoreticalPrice: 0.4,
          manualPriceOverride: null,
          strike: 34,
          expirationDays: 30,
          volatility: 0.28,
        },
      ],
    };

    const result = validateOperation({
      thesis,
      portfolio: callSpread,
      currentPrice: 32,
    });

    expect(result.riskFit).not.toBe("invalid");
    expect(result.warnings).not.toContain(
      "Venda de call descoberta detectada: a perda teórica pode ser ilimitada.",
    );

    const higherStrikeProtection = validateOperation({
      thesis,
      portfolio: {
        ...callSpread,
        legs: callSpread.legs.map((leg) =>
          leg.id === "leg-long-call" ? { ...leg, strike: 36 } : leg,
        ),
      },
      currentPrice: 32,
    });

    expect(higherStrikeProtection.riskFit).not.toBe("invalid");
    expect(higherStrikeProtection.warnings).not.toContain(
      "Venda de call descoberta detectada: a perda teórica pode ser ilimitada.",
    );
  });

  it("distinguishes partial and weak risk/capital breaches", () => {
    const partialRisk = validateOperation({
      thesis: { ...thesis, maxAcceptableLoss: 180, availableCapital: 3000 },
      portfolio: stockOnly,
      currentPrice: 32,
    });
    const weakRisk = validateOperation({
      thesis: { ...thesis, maxAcceptableLoss: 100, availableCapital: 2500 },
      portfolio: stockOnly,
      currentPrice: 32,
    });

    expect(partialRisk.riskFit).toBe("partial");
    expect(partialRisk.capitalFit).toBe("partial");
    expect(weakRisk.riskFit).toBe("weak");
    expect(weakRisk.capitalFit).toBe("weak");
  });
});
