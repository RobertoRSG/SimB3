import { describe, expect, it } from "vitest";
import type { PortfolioValuationPoint } from "../domain/types";
import { buildStudyDiagnostic } from "../analysis/studyDiagnostic";

const valuations: PortfolioValuationPoint[] = [
  { portfolioId: "portfolio-1", day: 0, value: 5000, pnl: 0 },
  { portfolioId: "portfolio-1", day: 10, value: 4800, pnl: -200 },
  { portfolioId: "portfolio-1", day: 20, value: 5400, pnl: 400 },
  { portfolioId: "portfolio-1", day: 30, value: 5600, pnl: 600 },
];

describe("buildStudyDiagnostic", () => {
  it("calculates return, projected returns, drawdown, and reinvestment capacity", () => {
    const diagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: valuations,
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });

    expect(diagnostic.totalResult).toBe(600);
    expect(diagnostic.returnPercent).toBeCloseTo(0.12, 6);
    expect(diagnostic.monthlyProjectedReturn).toBeCloseTo(0.12, 6);
    expect(diagnostic.annualProjectedReturn).toBeCloseTo(Math.pow(1.12, 365 / 30) - 1, 6);
    expect(diagnostic.maxDrawdown.amount).toBe(200);
    expect(diagnostic.maxDrawdown.percent).toBeCloseTo(0.04, 6);
    expect(diagnostic.reinvestment.additionalQuantity).toBe(18);
    expect(diagnostic.reinvestment.remainingCash).toBe(24);
    expect(diagnostic.reinvestment.finalQuantity).toBe(118);
    expect(diagnostic.conclusion.status).toBe("validated");
    expect(diagnostic.conclusion.title).toBe("Resultado positivo relevante");
  });

  it("does not project returns when capital or period is invalid", () => {
    const diagnostic = buildStudyDiagnostic({
      capitalUsed: 0,
      periodDays: 0,
      valuationPoints: valuations,
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });

    expect(diagnostic.returnPercent).toBeNull();
    expect(diagnostic.monthlyProjectedReturn).toBeNull();
    expect(diagnostic.annualProjectedReturn).toBeNull();
  });

  it("does not project returns when period is not finite", () => {
    const nanPeriodDiagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: Number.NaN,
      valuationPoints: valuations,
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });
    const infinitePeriodDiagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: Infinity,
      valuationPoints: valuations,
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });

    expect(nanPeriodDiagnostic.returnPercent).toBeCloseTo(0.12, 6);
    expect(nanPeriodDiagnostic.monthlyProjectedReturn).toBeNull();
    expect(nanPeriodDiagnostic.annualProjectedReturn).toBeNull();
    expect(infinitePeriodDiagnostic.returnPercent).toBeCloseTo(0.12, 6);
    expect(infinitePeriodDiagnostic.monthlyProjectedReturn).toBeNull();
    expect(infinitePeriodDiagnostic.annualProjectedReturn).toBeNull();
  });

  it("does not calculate returns from non-finite capital and normalizes final pnl", () => {
    const infiniteCapitalDiagnostic = buildStudyDiagnostic({
      capitalUsed: Infinity,
      periodDays: 30,
      valuationPoints: valuations,
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });
    const infinitePnlDiagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: [
        { portfolioId: "portfolio-1", day: 0, value: 5000, pnl: 0 },
        { portfolioId: "portfolio-1", day: 30, value: Infinity, pnl: Infinity },
      ],
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });

    expect(infiniteCapitalDiagnostic.returnPercent).toBeNull();
    expect(infiniteCapitalDiagnostic.monthlyProjectedReturn).toBeNull();
    expect(infiniteCapitalDiagnostic.annualProjectedReturn).toBeNull();
    expect(infinitePnlDiagnostic.totalResult).toBe(0);
    expect(infinitePnlDiagnostic.returnPercent).toBe(0);
    expect(infinitePnlDiagnostic.monthlyProjectedReturn).toBe(0);
    expect(infinitePnlDiagnostic.annualProjectedReturn).toBe(0);
    expect(infinitePnlDiagnostic.reinvestment.additionalQuantity).toBe(0);
  });

  it("normalizes non-finite pnl values for public diagnostic outputs", () => {
    const diagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: [
        { portfolioId: "portfolio-1", day: 0, value: 5000, pnl: 0 },
        { portfolioId: "portfolio-1", day: 10, value: 5100, pnl: 100 },
        { portfolioId: "portfolio-1", day: 20, value: Number.NaN, pnl: Number.NaN },
        { portfolioId: "portfolio-1", day: 30, value: Infinity, pnl: Infinity },
      ],
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });

    expect(diagnostic.totalResult).toBe(0);
    expect(diagnostic.returnPercent).toBe(0);
    expect(diagnostic.monthlyProjectedReturn).toBe(0);
    expect(diagnostic.annualProjectedReturn).toBe(0);
    expect(diagnostic.maxDrawdown.amount).toBe(100);
    expect(Number.isFinite(diagnostic.maxDrawdown.amount)).toBe(true);
    expect(diagnostic.maxDrawdown.percent).toBeCloseTo(0.02, 6);
    expect(diagnostic.bestPoint?.day).toBe(10);
    expect(diagnostic.bestPoint?.pnl).toBe(100);
    expect(diagnostic.worstPoint?.day).toBe(0);
    expect(diagnostic.worstPoint?.pnl).toBe(0);
    expect(diagnostic.conclusion.status).toBe("rejected");
    expect(diagnostic.conclusion.title).toBe("Resultado neutro neste cenario");
  });

  it("normalizes invalid reinvestment display values", () => {
    const invalidPriceDiagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: valuations,
      reinvestmentPrice: Number.NaN,
      initialAssetQuantity: Infinity,
      maxAcceptableLoss: 1000,
    });
    const nonPositivePriceDiagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: valuations,
      reinvestmentPrice: -32,
      initialAssetQuantity: Number.NaN,
      maxAcceptableLoss: 1000,
    });

    expect(invalidPriceDiagnostic.reinvestment.referencePrice).toBe(0);
    expect(invalidPriceDiagnostic.reinvestment.initialQuantity).toBe(0);
    expect(invalidPriceDiagnostic.reinvestment.additionalQuantity).toBe(0);
    expect(invalidPriceDiagnostic.reinvestment.remainingCash).toBe(600);
    expect(invalidPriceDiagnostic.reinvestment.finalQuantity).toBe(0);
    expect(Number.isFinite(invalidPriceDiagnostic.reinvestment.finalQuantity)).toBe(true);
    expect(nonPositivePriceDiagnostic.reinvestment.referencePrice).toBe(0);
    expect(nonPositivePriceDiagnostic.reinvestment.initialQuantity).toBe(0);
    expect(nonPositivePriceDiagnostic.reinvestment.finalQuantity).toBe(0);
  });

  it("does not accumulate additional assets when result is negative", () => {
    const diagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: [
        { portfolioId: "portfolio-1", day: 0, value: 5000, pnl: 0 },
        { portfolioId: "portfolio-1", day: 30, value: 4700, pnl: -300 },
      ],
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });

    expect(diagnostic.reinvestment.reinvestableProfit).toBe(0);
    expect(diagnostic.reinvestment.additionalQuantity).toBe(0);
    expect(diagnostic.reinvestment.finalQuantity).toBe(100);
    expect(diagnostic.conclusion.status).toBe("rejected");
    expect(diagnostic.conclusion.title).toBe("Resultado negativo neste cenario");
  });

  it("uses neutral analytical language when the result is exactly zero", () => {
    const diagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: [
        { portfolioId: "portfolio-1", day: 0, value: 5000, pnl: 0 },
        { portfolioId: "portfolio-1", day: 30, value: 5000, pnl: 0 },
      ],
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });

    expect(diagnostic.totalResult).toBe(0);
    expect(diagnostic.conclusion.status).toBe("rejected");
    expect(diagnostic.conclusion.title).toBe("Resultado neutro neste cenario");
    expect(diagnostic.conclusion.recommendedStudyAction).toBe("reject_in_scenario");
  });

  it("uses analytical titles for positive results with elevated risk and moderate returns", () => {
    const elevatedRiskDiagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: [
        { portfolioId: "portfolio-1", day: 0, value: 5000, pnl: 0 },
        { portfolioId: "portfolio-1", day: 10, value: 5600, pnl: 600 },
        { portfolioId: "portfolio-1", day: 20, value: 5100, pnl: 100 },
        { portfolioId: "portfolio-1", day: 30, value: 5400, pnl: 400 },
      ],
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 300,
    });
    const moderateDiagnostic = buildStudyDiagnostic({
      capitalUsed: 5000,
      periodDays: 30,
      valuationPoints: [
        { portfolioId: "portfolio-1", day: 0, value: 5000, pnl: 0 },
        { portfolioId: "portfolio-1", day: 30, value: 5150, pnl: 150 },
      ],
      reinvestmentPrice: 32,
      initialAssetQuantity: 100,
      maxAcceptableLoss: 1000,
    });

    expect(elevatedRiskDiagnostic.conclusion.status).toBe("adjust");
    expect(elevatedRiskDiagnostic.conclusion.title).toBe("Resultado positivo com risco elevado");
    expect(elevatedRiskDiagnostic.conclusion.recommendedStudyAction).toBe("adjust_assumptions");
    expect(moderateDiagnostic.conclusion.status).toBe("promising");
    expect(moderateDiagnostic.conclusion.title).toBe("Resultado positivo moderado");
    expect(moderateDiagnostic.conclusion.recommendedStudyAction).toBe("compare_scenario");
  });
});
