import type { Portfolio, ScenarioKind, Simulation } from "../domain/types";
import { calculateInitialCost } from "../pricing/portfolio";
import { buildPayoffPortfolio } from "../pricing/portfolioNormalization";
import { SCENARIO_PRESETS } from "../simulation/scenarioPresets";
import { generateScenarioPath } from "../simulation/pathGenerator";
import { simulatePortfolioOverPath } from "../simulation/temporalSimulation";
import { buildStudyDiagnostic } from "./studyDiagnostic";

export interface ScenarioMatrixInput {
  simulation: Simulation;
  portfolio: Portfolio;
  durationDays?: number;
  maxAcceptableLoss?: number;
}

export interface ScenarioMatrixRow {
  scenarioId: string;
  scenarioName: string;
  scenarioBehavior: string;
  finalResult: number;
  returnPercent: number | null;
  maxDrawdownAmount: number;
  maxDrawdownPercent: number | null;
  bestPnl: number;
  worstPnl: number;
  finalUnderlyingPrice: number;
  statusLabel: string;
  interpretation: string;
}

export interface ScenarioMatrixSummary {
  totalScenarios: number;
  positiveScenarios: number;
  negativeScenarios: number;
  neutralScenarios: number;
  bestScenario: ScenarioMatrixRow | null;
  worstScenario: ScenarioMatrixRow | null;
  largestDrawdownScenario: ScenarioMatrixRow | null;
  dominantPattern: string;
  summaryText: string;
}

export interface ScenarioMatrixViewModel {
  portfolioId: string;
  portfolioName: string;
  baseAssetTicker: string;
  baseAssetName: string;
  rows: ScenarioMatrixRow[];
  summary: ScenarioMatrixSummary;
}

export function buildScenarioMatrix(input: ScenarioMatrixInput): ScenarioMatrixViewModel {
  const payoffPortfolio = buildPayoffPortfolio(input.portfolio);
  const capitalUsed = Math.abs(calculateInitialCost(payoffPortfolio));
  const rows = SCENARIO_PRESETS.map((scenario) => {
    const effectiveScenario = {
      ...scenario,
      durationDays: input.durationDays ?? scenario.durationDays,
    };
    const pricePath = generateScenarioPath(
      input.simulation.baseAsset.initialPrice,
      effectiveScenario,
    );
    const valuations = simulatePortfolioOverPath(
      payoffPortfolio,
      pricePath,
      input.simulation.riskFreeRate,
    );
    const finalPricePoint = pricePath[pricePath.length - 1];
    const diagnostic = buildStudyDiagnostic({
      capitalUsed,
      periodDays: effectiveScenario.durationDays,
      valuationPoints: valuations,
      reinvestmentPrice: finalPricePoint?.underlyingPrice ?? input.simulation.baseAsset.initialPrice,
      initialAssetQuantity: calculateInitialAssetQuantity(payoffPortfolio),
      maxAcceptableLoss: input.maxAcceptableLoss ?? 0,
    });
    const bestPnl = diagnostic.bestPoint?.pnl ?? 0;
    const worstPnl = diagnostic.worstPoint?.pnl ?? 0;

    return {
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      scenarioBehavior: describeScenarioBehavior(scenario.kind),
      finalResult: diagnostic.totalResult,
      returnPercent: diagnostic.returnPercent,
      maxDrawdownAmount: diagnostic.maxDrawdown.amount,
      maxDrawdownPercent: diagnostic.maxDrawdown.percent,
      bestPnl,
      worstPnl,
      finalUnderlyingPrice:
        finalPricePoint?.underlyingPrice ?? input.simulation.baseAsset.initialPrice,
      ...buildAnalyticalCopy({
        finalResult: diagnostic.totalResult,
        maxDrawdownAmount: diagnostic.maxDrawdown.amount,
        bestPnl,
        worstPnl,
      }),
    };
  });

  return {
    portfolioId: input.portfolio.id,
    portfolioName: input.portfolio.name,
    baseAssetTicker: input.simulation.baseAsset.ticker,
    baseAssetName: input.simulation.baseAsset.name,
    rows,
    summary: buildSummary(rows),
  };
}

function calculateInitialAssetQuantity(portfolio: Portfolio): number {
  return portfolio.legs.reduce((total, leg) => {
    if (leg.assetClass !== "stock" && leg.assetClass !== "etf") {
      return total;
    }

    return total + leg.quantity * (leg.side === "buy" ? 1 : -1);
  }, 0);
}

function describeScenarioBehavior(kind: ScenarioKind): string {
  switch (kind) {
    case "gradual_up":
      return "Alta gradual do ativo sintético";
    case "explosive_up":
      return "Alta rápida com choque positivo";
    case "gradual_down":
      return "Queda gradual do ativo sintético";
    case "sharp_drop":
      return "Queda brusca com choque negativo";
    case "calm_sideways":
      return "Lateralidade com baixa volatilidade";
    case "volatile_sideways":
      return "Lateralidade com volatilidade elevada";
    case "crisis_recovery":
      return "Estresse inicial seguido de recuperação";
    case "vol_crush":
      return "Redução de volatilidade implícita";
  }
}

function buildAnalyticalCopy({
  finalResult,
  maxDrawdownAmount,
  bestPnl,
  worstPnl,
}: {
  finalResult: number;
  maxDrawdownAmount: number;
  bestPnl: number;
  worstPnl: number;
}): Pick<ScenarioMatrixRow, "statusLabel" | "interpretation"> {
  if (finalResult > 0) {
    return {
      statusLabel:
        maxDrawdownAmount > 0
          ? "Resultado positivo com oscilação"
          : "Resultado positivo no cenário",
      interpretation: `O cenário encerrou com resultado positivo de ${formatCurrency(finalResult)}, com melhor ponto em ${formatCurrency(bestPnl)} e pior ponto em ${formatCurrency(worstPnl)}.`,
    };
  }

  if (finalResult < 0) {
    return {
      statusLabel: "Resultado negativo no cenário",
      interpretation: `O cenário encerrou com resultado negativo de ${formatCurrency(finalResult)}, com recuo máximo observado de ${formatCurrency(maxDrawdownAmount)}.`,
    };
  }

  return {
    statusLabel: "Resultado neutro no cenário",
    interpretation: "O cenário encerrou próximo de zero, sem resultado direcional relevante.",
  };
}

function buildSummary(rows: ScenarioMatrixRow[]): ScenarioMatrixSummary {
  const positiveScenarios = rows.filter((row) => row.finalResult > 0).length;
  const negativeScenarios = rows.filter((row) => row.finalResult < 0).length;
  const neutralScenarios = rows.length - positiveScenarios - negativeScenarios;
  const bestScenario = findBy(
    rows,
    (candidate, current) => candidate.finalResult > current.finalResult,
  );
  const worstScenario = findBy(
    rows,
    (candidate, current) => candidate.finalResult < current.finalResult,
  );
  const largestDrawdownScenario = findBy(
    rows,
    (candidate, current) => candidate.maxDrawdownAmount > current.maxDrawdownAmount,
  );
  const dominantPattern = describeDominantPattern({
    positiveScenarios,
    negativeScenarios,
    neutralScenarios,
  });

  return {
    totalScenarios: rows.length,
    positiveScenarios,
    negativeScenarios,
    neutralScenarios,
    bestScenario,
    worstScenario,
    largestDrawdownScenario,
    dominantPattern,
    summaryText: buildSummaryText({
      positiveScenarios,
      negativeScenarios,
      neutralScenarios,
      bestScenario,
      worstScenario,
      largestDrawdownScenario,
    }),
  };
}

function findBy(
  rows: ScenarioMatrixRow[],
  isPreferred: (candidate: ScenarioMatrixRow, current: ScenarioMatrixRow) => boolean,
): ScenarioMatrixRow | null {
  return rows.reduce<ScenarioMatrixRow | null>((selected, row) => {
    if (!selected || isPreferred(row, selected)) {
      return row;
    }

    return selected;
  }, null);
}

function describeDominantPattern({
  positiveScenarios,
  negativeScenarios,
  neutralScenarios,
}: {
  positiveScenarios: number;
  negativeScenarios: number;
  neutralScenarios: number;
}): string {
  if (positiveScenarios > negativeScenarios && positiveScenarios > neutralScenarios) {
    return "Predomínio de resultados positivos nos cenários sintéticos.";
  }

  if (negativeScenarios > positiveScenarios && negativeScenarios > neutralScenarios) {
    return "Predomínio de resultados negativos nos cenários sintéticos.";
  }

  if (neutralScenarios > positiveScenarios && neutralScenarios > negativeScenarios) {
    return "Predomínio de resultados neutros nos cenários sintéticos.";
  }

  return "Distribuição mista de resultados nos cenários sintéticos.";
}

function buildSummaryText({
  positiveScenarios,
  negativeScenarios,
  neutralScenarios,
  bestScenario,
  worstScenario,
  largestDrawdownScenario,
}: {
  positiveScenarios: number;
  negativeScenarios: number;
  neutralScenarios: number;
  bestScenario: ScenarioMatrixRow | null;
  worstScenario: ScenarioMatrixRow | null;
  largestDrawdownScenario: ScenarioMatrixRow | null;
}): string {
  return [
    `${positiveScenarios} cenários positivos, ${negativeScenarios} negativos e ${neutralScenarios} neutros.`,
    bestScenario
      ? `Melhor resultado em ${bestScenario.scenarioName}: ${formatCurrency(bestScenario.finalResult)}.`
      : null,
    worstScenario
      ? `Pior resultado em ${worstScenario.scenarioName}: ${formatCurrency(worstScenario.finalResult)}.`
      : null,
    largestDrawdownScenario
      ? `Maior oscilação negativa em ${largestDrawdownScenario.scenarioName}: ${formatCurrency(largestDrawdownScenario.maxDrawdownAmount)}.`
      : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" ");
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  })
    .format(value)
    .replace(/\u00a0/g, " ");
}
