import type {
  MonteCarloHistogramBin,
  MonteCarloSummary,
} from "../analysis/monteCarloSummary";
import { formatCurrency, formatPercent } from "./formatters";

export const MIN_MONTE_CARLO_SIMULATIONS = 100;
export const DEFAULT_MONTE_CARLO_SIMULATIONS = 1000;
export const MAX_MONTE_CARLO_SIMULATIONS = 10000;
export const DEFAULT_MONTE_CARLO_SEED = 42;

export interface MonteCarloParametersViewModel {
  simulationCount: number;
  seed: number;
  driftAnnual: number;
  volatilityAnnual: number;
  durationDays: number;
}

export interface MonteCarloViewModelInput {
  summary: MonteCarloSummary;
  parameters: MonteCarloParametersViewModel;
}

export interface MonteCarloCardViewModel {
  label: string;
  value: string;
  tone: "positive" | "negative" | "neutral";
}

export interface MonteCarloViewModel {
  state: "ready" | "empty" | "invalid";
  title: string;
  subtitle: string;
  cards: MonteCarloCardViewModel[];
  reading: string;
  parameterSummary: string;
  histogramBins: MonteCarloHistogramBin[];
  markers: {
    zero: number;
    median: number;
    percentile5: number;
    percentile95: number;
  };
  emptyMessage: string | null;
}

export function buildMonteCarloDefaults({
  durationDays,
  driftAnnual,
  volatilityAnnual,
}: {
  durationDays: number;
  driftAnnual: number;
  volatilityAnnual: number;
}): MonteCarloParametersViewModel {
  return {
    simulationCount: DEFAULT_MONTE_CARLO_SIMULATIONS,
    seed: DEFAULT_MONTE_CARLO_SEED,
    driftAnnual,
    volatilityAnnual,
    durationDays,
  };
}

export function buildMonteCarloViewModel({
  summary,
  parameters,
}: MonteCarloViewModelInput): MonteCarloViewModel {
  const base = {
    title: "Probabilidade da estrategia",
    subtitle: "Simulações sintéticas para estudar resultado provável e risco.",
    cards: buildCards(summary),
    reading: summary.reading,
    parameterSummary: buildParameterSummary(parameters),
    histogramBins: summary.histogramBins,
    markers: {
      zero: 0,
      median: summary.medianResult,
      percentile5: summary.percentile5,
      percentile95: summary.percentile95,
    },
  };

  if (parameters.simulationCount < MIN_MONTE_CARLO_SIMULATIONS) {
    return {
      ...base,
      state: "invalid",
      emptyMessage: "Use pelo menos 100 simulacoes para uma leitura probabilistica minima.",
    };
  }

  if (summary.status === "empty" || summary.histogramBins.length === 0) {
    return {
      ...base,
      state: "empty",
      emptyMessage: "Monte a estrategia para estimar a distribuicao de resultados.",
    };
  }

  return {
    ...base,
    state: "ready",
    emptyMessage: null,
  };
}

function buildCards(summary: MonteCarloSummary): MonteCarloCardViewModel[] {
  return [
    { label: "Prob. lucro", value: formatPercent(summary.profitProbability), tone: "positive" },
    { label: "Prob. prejuizo", value: formatPercent(summary.lossProbability), tone: "negative" },
    {
      label: "Resultado medio",
      value: formatCurrency(summary.averageResult),
      tone: toneForValue(summary.averageResult),
    },
    {
      label: "Faixa ruim",
      value: formatCurrency(summary.percentile5),
      tone: toneForValue(summary.percentile5),
    },
    {
      label: "Faixa boa",
      value: formatCurrency(summary.percentile95),
      tone: toneForValue(summary.percentile95),
    },
  ];
}

function buildParameterSummary(parameters: MonteCarloParametersViewModel): string {
  return `${parameters.simulationCount.toLocaleString("pt-BR")} simulacoes, ${parameters.durationDays} dias, drift ${formatPercent(parameters.driftAnnual)}, vol. ${formatPercent(parameters.volatilityAnnual)}, seed ${parameters.seed}`;
}

function toneForValue(value: number): MonteCarloCardViewModel["tone"] {
  if (value > 0) return "positive";
  if (value < 0) return "negative";
  return "neutral";
}
