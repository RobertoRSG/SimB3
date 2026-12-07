import { describe, expect, it } from "vitest";
import type { Portfolio } from "../domain/types";
import type { ExerciseComparisonResult, ExerciseComparisonRow } from "../pricing/exerciseComparison";
import { buildExpirationSummary } from "../analysis/expirationSummary";

const basePortfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: "sim-1",
  name: "Carteira",
  createdAt: "2026-05-12T00:00:00.000Z",
  updatedAt: "2026-05-12T00:00:00.000Z",
  legs: [],
};

describe("buildExpirationSummary", () => {
  it("explains when the portfolio has no options", () => {
    const summary = buildExpirationSummary(
      {
        ...basePortfolio,
        legs: [
          {
            id: "leg-stock",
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
      },
      null,
    );

    expect(summary).toEqual({
      hasOptions: false,
      nearestExpirationDays: null,
      optionLegCount: 0,
      soldOptionCount: 0,
      exerciseVsCloseText: null,
      summaryText: "A carteira não possui opções; vencimento e exercício não afetam esta estrutura.",
    });
  });

  it("summarizes nearest expiration, sold options, and positive close difference", () => {
    const exerciseComparison = exerciseComparisonResult({
      rows: [{}],
      totals: { exerciseValue: 100, closeValue: 130, difference: 30 },
    });

    const summary = buildExpirationSummary(
      {
        ...basePortfolio,
        legs: [
          optionLeg("call-sell", "call", "sell", 30),
          optionLeg("put-buy", "put", "buy", 45),
        ],
      },
      exerciseComparison,
    );

    expect(summary).toEqual({
      hasOptions: true,
      nearestExpirationDays: 30,
      optionLegCount: 2,
      soldOptionCount: 1,
      exerciseVsCloseText:
        "No ponto temporal atual, o encerramento teórico está R$ 30,00 acima do exercício teórico.",
      summaryText:
        "A carteira possui 2 opções, com vencimento mais próximo em 30 dias. Há 1 opção vendida que pode gerar obrigação teórica se ficar dentro do dinheiro.",
    });
  });

  it("explains equivalence when exercise and close totals match", () => {
    const summary = buildExpirationSummary(
      {
        ...basePortfolio,
        legs: [optionLeg("call-buy", "call", "buy", 30)],
      },
      exerciseComparisonResult({
        rows: [{}],
        totals: { exerciseValue: 100, closeValue: 100, difference: 0 },
      }),
    );

    expect(summary.exerciseVsCloseText).toBe(
      "No ponto temporal atual, encerramento teórico e exercício teórico estão equivalentes.",
    );
  });

  it("omits exercise comparison text when comparison has no rows", () => {
    const summary = buildExpirationSummary(
      {
        ...basePortfolio,
        legs: [optionLeg("call-buy", "call", "buy", 30)],
      },
      exerciseComparisonResult({
        rows: [],
        totals: { exerciseValue: 100, closeValue: 130, difference: 30 },
      }),
    );

    expect(summary.exerciseVsCloseText).toBeNull();
  });

  it("ignores invalid expiration values when finding nearest expiration", () => {
    const summary = buildExpirationSummary(
      {
        ...basePortfolio,
        legs: [
          { ...optionLeg("call-invalid", "call", "buy", 30), expirationDays: null },
          optionLeg("put-valid", "put", "sell", 60),
        ],
      },
      null,
    );

    expect(summary.nearestExpirationDays).toBe(60);
  });

  it("ignores negative expiration values when finding nearest expiration", () => {
    const summary = buildExpirationSummary(
      {
        ...basePortfolio,
        legs: [
          optionLeg("call-expired", "call", "buy", -5),
          optionLeg("put-valid", "put", "sell", 60),
        ],
      },
      null,
    );

    expect(summary.nearestExpirationDays).toBe(60);
  });
});

function optionLeg(
  id: string,
  assetClass: "call" | "put",
  side: "buy" | "sell",
  expirationDays: number,
): Portfolio["legs"][number] {
  return {
    id,
    assetClass,
    side,
    quantity: 100,
    entryPrice: 0.5,
    theoreticalPrice: 0.5,
    manualPriceOverride: null,
    strike: assetClass === "call" ? 34 : 30,
    expirationDays,
    volatility: 0.28,
  };
}

function exerciseComparisonResult(
  result: Pick<ExerciseComparisonResult, "totals"> & {
    rows: Array<Partial<ExerciseComparisonRow>>;
  },
): ExerciseComparisonResult {
  return {
    totals: result.totals,
    rows: result.rows.map((row, index) => {
      const baseRow: ExerciseComparisonRow = {
        legId: `leg-${index}`,
        assetClass: "call",
        side: "buy",
        quantity: 100,
        strike: 34,
        expirationDay: 30,
        exerciseValue: 100,
        closeValue: 130,
        difference: 30,
      };

      return { ...baseRow, ...row };
    }),
  };
}
