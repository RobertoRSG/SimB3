import type { Portfolio, PortfolioValuationPoint, Simulation, TradeThesis } from "../domain/types";
import { calculateInitialCost } from "../pricing/portfolio";
import { buildStudyDiagnostic } from "../analysis/studyDiagnostic";
import type { StudyDiagnostic } from "../analysis/studyDiagnostic";
import { getGuidedScenarioMetadata } from "../simulation/guidedScenarioMetadata";
import type { GuidedScenarioMetadata } from "../simulation/guidedScenarioMetadata";
import type { TemporalRunViewModel } from "./runViewModel";

const DEFAULT_GUIDED_SCENARIO_ID = "scenario-calm_sideways";

export interface StudyReplayViewModel {
  bestPoint: PortfolioValuationPoint | null;
  worstPoint: PortfolioValuationPoint | null;
  finalPoint: PortfolioValuationPoint | null;
}

export interface StudyViewModel {
  studyName: string;
  strategyName: string;
  scenario: GuidedScenarioMetadata;
  thesis: TradeThesis;
  diagnostic: StudyDiagnostic;
  replay: StudyReplayViewModel;
  syntheticWarning: string;
}

export function buildStudyViewModel({
  simulation,
  portfolio,
  thesis,
  temporalRun,
  initialAssetQuantity,
}: {
  simulation: Simulation;
  portfolio: Portfolio;
  thesis: TradeThesis;
  temporalRun: TemporalRunViewModel;
  initialAssetQuantity: number;
}): StudyViewModel {
  const scenario = getGuidedScenarioMetadataOrDefault(simulation.scenarioId);
  const finalPricePoint = temporalRun.pricePath[temporalRun.pricePath.length - 1] ?? null;
  const finalValuationPoint =
    temporalRun.portfolioValuations[temporalRun.portfolioValuations.length - 1] ?? null;
  const finalPrice =
    finalPricePoint?.underlyingPrice ?? simulation.baseAsset.initialPrice;
  const diagnostic = buildStudyDiagnostic({
    capitalUsed: Math.abs(calculateInitialCost(portfolio)),
    periodDays: finalPricePoint?.day ?? simulation.durationDays,
    valuationPoints: temporalRun.portfolioValuations,
    reinvestmentPrice: finalPrice,
    initialAssetQuantity,
    maxAcceptableLoss: thesis.maxAcceptableLoss,
  });

  return {
    studyName: simulation.name,
    strategyName: portfolio.name,
    scenario,
    thesis,
    diagnostic,
    replay: {
      bestPoint: diagnostic.bestPoint,
      worstPoint: diagnostic.worstPoint,
      finalPoint: sanitizeValuationPoint(finalValuationPoint),
    },
    syntheticWarning: scenario.disclaimer,
  };
}

function getGuidedScenarioMetadataOrDefault(
  scenarioId: string | null,
): GuidedScenarioMetadata {
  if (!scenarioId) {
    return getGuidedScenarioMetadata(DEFAULT_GUIDED_SCENARIO_ID);
  }

  try {
    return getGuidedScenarioMetadata(scenarioId);
  } catch {
    return getGuidedScenarioMetadata(DEFAULT_GUIDED_SCENARIO_ID);
  }
}

function sanitizeValuationPoint(
  point: PortfolioValuationPoint | null,
): PortfolioValuationPoint | null {
  if (!point) {
    return null;
  }

  return {
    ...point,
    value: safeDisplayNumber(point.value),
    pnl: safeDisplayNumber(point.pnl),
  };
}

function safeDisplayNumber(value: number): number {
  return Number.isFinite(value) ? value : 0;
}
