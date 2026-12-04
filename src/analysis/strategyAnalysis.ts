import type { Portfolio } from "../domain/types";
import type { ExerciseComparisonResult } from "../pricing/exerciseComparison";
import {
  calculateInitialCost,
  calculatePortfolioPayoff,
  type PayoffPoint,
} from "../pricing/portfolio";
import type { StrategyAnalysis } from "./analysisTypes";
import { buildExpirationSummary } from "./expirationSummary";
import { buildPayoffDiagnostics } from "./payoffDiagnostics";
import { buildStrategyNarrative } from "./strategyNarrative";

export interface BuildStrategyAnalysisInput {
  portfolio: Portfolio;
  currentPrice: number;
  payoffSeries: PayoffPoint[];
  exerciseComparison: ExerciseComparisonResult | null;
}

export function buildStrategyAnalysis({
  portfolio,
  currentPrice,
  payoffSeries,
  exerciseComparison,
}: BuildStrategyAnalysisInput): StrategyAnalysis {
  const diagnostics = buildPayoffDiagnostics(payoffSeries, currentPrice);
  const expirationSummary = buildExpirationSummary(portfolio, exerciseComparison);
  const narrative = buildStrategyNarrative({ portfolio, expirationSummary });

  return {
    summary: narrative.summary,
    metrics: {
      initialCost: calculateInitialCost(portfolio),
      payoffAtCurrentPrice: calculatePortfolioPayoff(portfolio, currentPrice),
      maxGain: diagnostics.maxGain,
      maxLoss: diagnostics.maxLoss,
      breakevens: diagnostics.breakevens,
      riskProfile: diagnostics.riskProfile,
    },
    zones: diagnostics.zones,
    expirationSummary,
    warnings: narrative.warnings,
    suggestedAppActions: narrative.suggestedAppActions,
  };
}
