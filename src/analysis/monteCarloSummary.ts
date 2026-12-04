import type { MonteCarloRunResult } from "../simulation/monteCarlo";

export type MonteCarloStatus =
  | "empty"
  | "favorable"
  | "balanced"
  | "risk_elevated"
  | "concentrated";

export interface MonteCarloSummaryInput {
  simulationCount: number;
  runs: MonteCarloRunResult[];
  binCount?: number;
}

export interface MonteCarloHistogramBin {
  min: number;
  max: number;
  count: number;
  probability: number;
}

export interface MonteCarloSummary {
  simulationCount: number;
  profitProbability: number;
  lossProbability: number;
  neutralProbability: number;
  averageResult: number;
  medianResult: number;
  percentile5: number;
  percentile95: number;
  bestResult: number;
  worstResult: number;
  averageFinalUnderlyingPrice: number;
  histogramBins: MonteCarloHistogramBin[];
  status: MonteCarloStatus;
  reading: string;
}

export function buildMonteCarloSummary(input: MonteCarloSummaryInput): MonteCarloSummary {
  const runs = input.runs;
  const results = runs.map((run) => run.finalResult).sort((a, b) => a - b);
  const simulationCount = runs.length;

  if (simulationCount === 0) {
    return {
      simulationCount: input.simulationCount,
      profitProbability: 0,
      lossProbability: 0,
      neutralProbability: 0,
      averageResult: 0,
      medianResult: 0,
      percentile5: 0,
      percentile95: 0,
      bestResult: 0,
      worstResult: 0,
      averageFinalUnderlyingPrice: 0,
      histogramBins: [],
      status: "empty",
      reading: "Monte a estrategia para estimar a distribuicao de resultados.",
    };
  }

  const profitCount = results.filter((value) => value > 0).length;
  const lossCount = results.filter((value) => value < 0).length;
  const neutralCount = simulationCount - profitCount - lossCount;
  const averageResult = roundCurrency(mean(results));
  const medianResult = roundCurrency(calculatePercentile(results, 0.5));
  const percentile5 = roundCurrency(calculatePercentile(results, 0.05));
  const percentile95 = roundCurrency(calculatePercentile(results, 0.95));
  const bestResult = roundCurrency(results[results.length - 1]);
  const worstResult = roundCurrency(results[0]);
  const averageFinalUnderlyingPrice = roundCurrency(
    mean(runs.map((run) => run.finalUnderlyingPrice)),
  );
  const summaryWithoutReading = {
    simulationCount,
    profitProbability: roundRatio(profitCount / simulationCount),
    lossProbability: roundRatio(lossCount / simulationCount),
    neutralProbability: roundRatio(neutralCount / simulationCount),
    averageResult,
    medianResult,
    percentile5,
    percentile95,
    bestResult,
    worstResult,
    averageFinalUnderlyingPrice,
    histogramBins: buildHistogram(results, input.binCount ?? 12),
  };
  const status = classifySummary(summaryWithoutReading);

  return {
    ...summaryWithoutReading,
    status,
    reading: buildReading({
      simulationCount,
      profitProbability: summaryWithoutReading.profitProbability,
      percentile5,
      percentile95,
      status,
    }),
  };
}

export function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const clampedPercentile = Math.min(1, Math.max(0, percentile));
  const index = (sorted.length - 1) * clampedPercentile;
  const lowerIndex = Math.floor(index);
  const upperIndex = Math.ceil(index);

  if (lowerIndex === upperIndex) {
    return sorted[lowerIndex];
  }

  const weight = index - lowerIndex;
  return sorted[lowerIndex] * (1 - weight) + sorted[upperIndex] * weight;
}

function buildHistogram(values: number[], binCount: number): MonteCarloHistogramBin[] {
  if (values.length === 0) {
    return [];
  }

  const safeBinCount = Math.max(1, Math.floor(binCount));
  const min = values[0];
  const max = values[values.length - 1];
  const width = max === min ? 1 : (max - min) / safeBinCount;
  const bins = Array.from({ length: safeBinCount }, (_, index) => ({
    min: roundCurrency(min + width * index),
    max: roundCurrency(index === safeBinCount - 1 ? max : min + width * (index + 1)),
    count: 0,
    probability: 0,
  }));

  for (const value of values) {
    const index =
      max === min ? 0 : Math.min(safeBinCount - 1, Math.floor((value - min) / width));
    bins[index].count += 1;
  }

  return bins.map((bin) => ({
    ...bin,
    probability: roundRatio(bin.count / values.length),
  }));
}

function classifySummary(summary: {
  profitProbability: number;
  lossProbability: number;
  percentile5: number;
  percentile95: number;
}): MonteCarloStatus {
  if (
    summary.lossProbability >= 0.55 ||
    (summary.percentile5 < 0 && summary.percentile95 <= 0)
  ) {
    return "risk_elevated";
  }

  if (
    summary.profitProbability >= 0.6 &&
    summary.percentile5 < 0 &&
    summary.percentile95 > 0
  ) {
    return "favorable";
  }

  if (summary.percentile5 >= 0 || summary.percentile95 <= 0) {
    return "concentrated";
  }

  return "balanced";
}

function buildReading({
  simulationCount,
  profitProbability,
  percentile5,
  percentile95,
  status,
}: {
  simulationCount: number;
  profitProbability: number;
  percentile5: number;
  percentile95: number;
  status: MonteCarloStatus;
}): string {
  const base = `Em ${simulationCount.toLocaleString("pt-BR")} simulacoes sinteticas, a estrategia terminou positiva em ${formatPercent(profitProbability)} dos caminhos. A faixa ruim ficou perto de ${formatCurrency(percentile5)} e a faixa boa perto de ${formatCurrency(percentile95)}.`;

  if (status === "risk_elevated") {
    return `${base} Use esta leitura para revisar risco e premissas, nao como recomendacao.`;
  }

  if (status === "favorable") {
    return `${base} Use esta leitura como estudo de probabilidade, nao como recomendacao.`;
  }

  return `${base} Compare com outros cenarios antes de concluir o estudo.`;
}

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((total, value) => total + value, 0) / values.length;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundRatio(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(value)
    .replace(/\u00a0/g, " ");
}

function formatPercent(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(value)
    .replace(/\u00a0/g, " ");
}
