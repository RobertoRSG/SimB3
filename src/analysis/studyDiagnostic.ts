import type { PortfolioValuationPoint } from "../domain/types";

export type StudyConclusionStatus = "validated" | "promising" | "adjust" | "rejected";

export interface StudyDiagnosticInput {
  capitalUsed: number;
  periodDays: number;
  valuationPoints: PortfolioValuationPoint[];
  reinvestmentPrice: number;
  initialAssetQuantity: number;
  maxAcceptableLoss: number;
}

export interface DrawdownMetric {
  amount: number;
  percent: number | null;
  day: number | null;
}

export interface ReinvestmentMetric {
  reinvestableProfit: number;
  referencePrice: number;
  additionalQuantity: number;
  remainingCash: number;
  initialQuantity: number;
  finalQuantity: number;
}

export interface StudyConclusion {
  status: StudyConclusionStatus;
  title: string;
  interpretation: string;
  recommendedStudyAction:
    | "continue_study"
    | "adjust_assumptions"
    | "compare_scenario"
    | "reject_in_scenario";
}

export interface StudyDiagnostic {
  totalResult: number;
  returnPercent: number | null;
  monthlyProjectedReturn: number | null;
  annualProjectedReturn: number | null;
  maxDrawdown: DrawdownMetric;
  bestPoint: PortfolioValuationPoint | null;
  worstPoint: PortfolioValuationPoint | null;
  reinvestment: ReinvestmentMetric;
  conclusion: StudyConclusion;
}

export function buildStudyDiagnostic(input: StudyDiagnosticInput): StudyDiagnostic {
  const valuationPoints = sanitizeValuationPoints(input.valuationPoints);
  const lastPoint = valuationPoints[valuationPoints.length - 1] ?? null;
  const totalResult = roundCurrency(lastPoint?.pnl ?? 0);
  const returnPercent = calculateReturn(totalResult, input.capitalUsed);
  const monthlyProjectedReturn = projectReturn(returnPercent, input.periodDays, 30);
  const annualProjectedReturn = projectReturn(returnPercent, input.periodDays, 365);
  const maxDrawdown = calculateMaxDrawdown(valuationPoints, input.capitalUsed);
  const bestPoint = findBestPoint(valuationPoints);
  const worstPoint = findWorstPoint(valuationPoints);
  const reinvestment = calculateReinvestment({
    totalResult,
    reinvestmentPrice: input.reinvestmentPrice,
    initialAssetQuantity: input.initialAssetQuantity,
  });

  return {
    totalResult,
    returnPercent,
    monthlyProjectedReturn,
    annualProjectedReturn,
    maxDrawdown,
    bestPoint,
    worstPoint,
    reinvestment,
    conclusion: buildConclusion({
      totalResult,
      returnPercent,
      maxDrawdownAmount: maxDrawdown.amount,
      maxAcceptableLoss: input.maxAcceptableLoss,
    }),
  };
}

function sanitizeValuationPoints(
  valuationPoints: PortfolioValuationPoint[],
): PortfolioValuationPoint[] {
  return valuationPoints.map((point) => ({
    ...point,
    value: safeDisplayNumber(point.value),
    pnl: safeDisplayNumber(point.pnl),
  }));
}

function calculateReturn(totalResult: number, capitalUsed: number): number | null {
  if (!Number.isFinite(totalResult) || !Number.isFinite(capitalUsed) || capitalUsed <= 0) {
    return null;
  }

  return totalResult / capitalUsed;
}

function projectReturn(
  returnPercent: number | null,
  periodDays: number,
  targetDays: number,
): number | null {
  if (
    returnPercent === null ||
    !Number.isFinite(returnPercent) ||
    !Number.isFinite(periodDays) ||
    periodDays <= 0 ||
    returnPercent <= -1
  ) {
    return null;
  }

  return Math.pow(1 + returnPercent, targetDays / periodDays) - 1;
}

function calculateMaxDrawdown(
  valuationPoints: PortfolioValuationPoint[],
  capitalUsed: number,
): DrawdownMetric {
  let peakPnl: number | null = null;
  let maxDrawdown = 0;
  let maxDrawdownDay: number | null = null;

  for (const point of valuationPoints) {
    if (peakPnl === null || point.pnl > peakPnl) {
      peakPnl = point.pnl;
    }

    const drawdown = roundCurrency((peakPnl ?? point.pnl) - point.pnl);

    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
      maxDrawdownDay = point.day;
    }
  }

  return {
    amount: maxDrawdown,
    percent: Number.isFinite(capitalUsed) && capitalUsed > 0 ? maxDrawdown / capitalUsed : null,
    day: maxDrawdownDay,
  };
}

function findBestPoint(
  valuationPoints: PortfolioValuationPoint[],
): PortfolioValuationPoint | null {
  return valuationPoints.reduce<PortfolioValuationPoint | null>((best, point) => {
    if (!best || point.pnl > best.pnl) {
      return point;
    }

    return best;
  }, null);
}

function findWorstPoint(
  valuationPoints: PortfolioValuationPoint[],
): PortfolioValuationPoint | null {
  return valuationPoints.reduce<PortfolioValuationPoint | null>((worst, point) => {
    if (!worst || point.pnl < worst.pnl) {
      return point;
    }

    return worst;
  }, null);
}

function calculateReinvestment({
  totalResult,
  reinvestmentPrice,
  initialAssetQuantity,
}: {
  totalResult: number;
  reinvestmentPrice: number;
  initialAssetQuantity: number;
}): ReinvestmentMetric {
  const reinvestableProfit = Number.isFinite(totalResult) ? Math.max(totalResult, 0) : 0;
  const referencePrice =
    Number.isFinite(reinvestmentPrice) && reinvestmentPrice > 0 ? reinvestmentPrice : 0;
  const initialQuantity = Number.isFinite(initialAssetQuantity) ? initialAssetQuantity : 0;
  const additionalQuantity =
    referencePrice > 0 ? Math.floor(reinvestableProfit / referencePrice) : 0;
  const remainingCash = roundCurrency(reinvestableProfit - additionalQuantity * referencePrice);

  return {
    reinvestableProfit,
    referencePrice,
    additionalQuantity,
    remainingCash,
    initialQuantity,
    finalQuantity: initialQuantity + additionalQuantity,
  };
}

function buildConclusion({
  totalResult,
  returnPercent,
  maxDrawdownAmount,
  maxAcceptableLoss,
}: {
  totalResult: number;
  returnPercent: number | null;
  maxDrawdownAmount: number;
  maxAcceptableLoss: number;
}): StudyConclusion {
  if (totalResult < 0) {
    return {
      status: "rejected",
      title: "Resultado negativo neste cenário",
      interpretation: "O estudo não gerou resultado positivo neste cenário.",
      recommendedStudyAction: "reject_in_scenario",
    };
  }

  if (totalResult === 0) {
    return {
      status: "rejected",
      title: "Resultado neutro neste cenário",
      interpretation: "O estudo encerrou sem resultado direcional neste cenário.",
      recommendedStudyAction: "reject_in_scenario",
    };
  }

  if (maxAcceptableLoss > 0 && maxDrawdownAmount > maxAcceptableLoss) {
    return {
      status: "adjust",
      title: "Resultado positivo com risco elevado",
      interpretation: "O estudo teve lucro, mas o recuo superou a perda aceitável.",
      recommendedStudyAction: "adjust_assumptions",
    };
  }

  if (returnPercent !== null && returnPercent >= 0.05) {
    return {
      status: "validated",
      title: "Resultado positivo relevante",
      interpretation: "O estudo teve retorno positivo relevante no cenário analisado.",
      recommendedStudyAction: "continue_study",
    };
  }

  return {
    status: "promising",
    title: "Resultado positivo moderado",
    interpretation: "O estudo teve lucro, mas ainda pede comparação com outros cenários.",
    recommendedStudyAction: "compare_scenario",
  };
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function safeDisplayNumber(value: number): number {
  return Number.isFinite(value) ? value : 0;
}
