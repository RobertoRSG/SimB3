import {
  buildScenarioMatrix,
  type ScenarioMatrixViewModel,
} from "../analysis/scenarioMatrix";
import type { Leg, Portfolio, Simulation } from "../domain/types";
import {
  buildPositionExposureViewModel,
  type PositionExposureViewModel,
} from "./positionExposureViewModel";
import type { TemporalRunViewModel } from "./runViewModel";
import { normalizeSimulationDuration } from "./simulationDuration";
import type { StudyViewModel } from "./studyViewModel";

export interface SimplifiedWorkspaceViewModel {
  header: {
    studyName: string;
    assetTicker: string;
    initialPrice: number;
    strategyName: string;
    scenarioName: string;
    durationDays: number;
    dataStatus: string;
  };
  metrics: {
    totalResult: number;
    returnPercent: number | null;
    maxDrawdownAmount: number;
    maxDrawdownPercent: number | null;
    monthlyProjectedReturn: number | null;
    annualProjectedReturn: number | null;
    additionalAssets: number;
  };
  insight: {
    status: string;
    title: string;
    interpretation: string;
  };
  scenario: {
    title: string;
    context: string;
    usefulFor: string;
    syntheticWarning: string;
  };
  mainChart: {
    scenarioName: string;
    pricePath: TemporalRunViewModel["pricePath"];
    portfolioValuations: TemporalRunViewModel["portfolioValuations"];
    bestPoint: StudyViewModel["replay"]["bestPoint"];
    worstPoint: StudyViewModel["replay"]["worstPoint"];
    finalPoint: StudyViewModel["replay"]["finalPoint"];
  };
  scenarioMatrix: ScenarioMatrixViewModel;
  positionExposure: PositionExposureViewModel;
  positions: SimplifiedPositionRow[];
}

export interface SimplifiedPositionRow {
  id: string;
  assetLabel: string;
  operationLabel: string;
  quantity: number;
  usedPrice: number;
  usedPriceLabel: string;
  strike: number | null;
  expirationDays: number | null;
  volatility: number | null;
  theoreticalPrice: number | null;
}

export function buildSimplifiedWorkspaceViewModel({
  simulation,
  portfolio,
  study,
  temporalRun,
}: {
  simulation: Simulation;
  portfolio: Portfolio;
  study: StudyViewModel;
  temporalRun: TemporalRunViewModel;
}): SimplifiedWorkspaceViewModel {
  const finalPricePoint = temporalRun.pricePath[temporalRun.pricePath.length - 1];
  const scenarioMatrixDurationDays = normalizeSimulationDuration(
    simulation.durationDays,
    finalPricePoint?.day ?? simulation.durationDays,
  );
  const scenarioMatrixInput = {
    simulation,
    portfolio,
    durationDays: scenarioMatrixDurationDays,
    maxAcceptableLoss: study.thesis.maxAcceptableLoss,
  };

  return {
    header: {
      studyName: simulation.name,
      assetTicker: simulation.baseAsset.ticker,
      initialPrice: simulation.baseAsset.initialPrice,
      strategyName: portfolio.name,
      scenarioName: study.scenario.title,
      durationDays: simulation.durationDays,
      dataStatus: "Simulacao local com dados sinteticos",
    },
    metrics: {
      totalResult: study.diagnostic.totalResult,
      returnPercent: study.diagnostic.returnPercent,
      maxDrawdownAmount: study.diagnostic.maxDrawdown.amount,
      maxDrawdownPercent: study.diagnostic.maxDrawdown.percent,
      monthlyProjectedReturn: study.diagnostic.monthlyProjectedReturn,
      annualProjectedReturn: study.diagnostic.annualProjectedReturn,
      additionalAssets: study.diagnostic.reinvestment.additionalQuantity,
    },
    insight: {
      status: study.diagnostic.conclusion.status,
      title: buildInsightTitle(study.diagnostic.totalResult),
      interpretation: study.diagnostic.conclusion.interpretation,
    },
    scenario: {
      title: study.scenario.title,
      context: study.scenario.context,
      usefulFor: study.scenario.usefulFor,
      syntheticWarning: study.syntheticWarning,
    },
    mainChart: {
      scenarioName: temporalRun.scenarioName,
      pricePath: temporalRun.pricePath,
      portfolioValuations: temporalRun.portfolioValuations,
      bestPoint: study.replay.bestPoint,
      worstPoint: study.replay.worstPoint,
      finalPoint: study.replay.finalPoint,
    },
    scenarioMatrix: buildScenarioMatrix(scenarioMatrixInput),
    positionExposure: buildPositionExposureViewModel(portfolio),
    positions: portfolio.legs.map(toPositionRow),
  };
}

function buildInsightTitle(totalResult: number): string {
  if (totalResult > 0) {
    return "Resultado positivo neste cenario";
  }

  if (totalResult < 0) {
    return "Resultado negativo neste cenario";
  }

  return "Resultado neutro neste cenario";
}

function toPositionRow(leg: Leg): SimplifiedPositionRow {
  const isOption = leg.assetClass === "call" || leg.assetClass === "put";
  const assetLabelByClass: Record<Leg["assetClass"], string> = {
    stock: "Acao",
    etf: "ETF",
    call: "Call",
    put: "Put",
  };

  return {
    id: leg.id,
    assetLabel: assetLabelByClass[leg.assetClass],
    operationLabel: leg.side === "buy" ? "Compra" : "Venda",
    quantity: leg.quantity,
    usedPrice: leg.manualPriceOverride ?? leg.entryPrice,
    usedPriceLabel: isOption
      ? leg.side === "buy"
        ? "Premio pago"
        : "Premio recebido"
      : "Preco usado",
    strike: leg.strike,
    expirationDays: leg.expirationDays,
    volatility: leg.volatility,
    theoreticalPrice: leg.theoreticalPrice,
  };
}
