import { describe, expect, it } from "vitest";
import type { MonteCarloSummary } from "../analysis/monteCarloSummary";
import {
  buildMonteCarloDefaults,
  buildMonteCarloViewModel,
  type MonteCarloViewModelInput,
} from "../ui/monteCarloViewModel";

const summary: MonteCarloSummary = {
  simulationCount: 1000,
  profitProbability: 0.62,
  lossProbability: 0.35,
  neutralProbability: 0.03,
  averageResult: 180.5,
  medianResult: 120,
  percentile5: -420,
  percentile95: 680,
  bestResult: 1100,
  worstResult: -900,
  averageFinalUnderlyingPrice: 35.4,
  histogramBins: [
    { min: -500, max: 0, count: 350, probability: 0.35 },
    { min: 0, max: 500, count: 500, probability: 0.5 },
    { min: 500, max: 1000, count: 150, probability: 0.15 },
  ],
  status: "favorable",
  reading:
    "Em 1.000 simulações sintéticas, a estratégia terminou positiva em 62,00% dos caminhos.",
};

const input: MonteCarloViewModelInput = {
  summary,
  parameters: {
    simulationCount: 1000,
    seed: 42,
    driftAnnual: 0.08,
    volatilityAnnual: 0.28,
    durationDays: 30,
  },
};

describe("buildMonteCarloDefaults", () => {
  it("uses scenario and simulation values as simple defaults", () => {
    expect(
      buildMonteCarloDefaults({
        durationDays: 45,
        driftAnnual: 0.1,
        volatilityAnnual: 0.32,
      }),
    ).toEqual({
      simulationCount: 1000,
      seed: 42,
      driftAnnual: 0.1,
      volatilityAnnual: 0.32,
      durationDays: 45,
    });
  });
});

describe("buildMonteCarloViewModel", () => {
  it("formats the headline cards and parameters", () => {
    const viewModel = buildMonteCarloViewModel(input);

    expect(viewModel.state).toBe("ready");
    expect(viewModel.cards).toEqual([
      { label: "Prob. lucro", value: "62,00%", tone: "positive" },
      { label: "Prob. prejuízo", value: "35,00%", tone: "negative" },
      { label: "Resultado médio", value: "R$ 180,50", tone: "positive" },
      { label: "Faixa ruim", value: "-R$ 420,00", tone: "negative" },
      { label: "Faixa boa", value: "R$ 680,00", tone: "positive" },
    ]);
    expect(viewModel.parameterSummary).toContain("1.000 simulações");
    expect(viewModel.parameterSummary).toContain("30 dias");
    expect(viewModel.parameterSummary).toContain("vol. 28,00%");
  });

  it("returns an empty state when there are no runs", () => {
    const viewModel = buildMonteCarloViewModel({
      ...input,
      summary: { ...summary, simulationCount: 0, histogramBins: [], status: "empty" },
    });

    expect(viewModel.state).toBe("empty");
    expect(viewModel.emptyMessage).toBe(
      "Monte a estratégia para estimar a distribuição de resultados.",
    );
  });

  it("returns invalid state when simulation count is below the minimum", () => {
    const viewModel = buildMonteCarloViewModel({
      ...input,
      parameters: { ...input.parameters, simulationCount: 50 },
    });

    expect(viewModel.state).toBe("invalid");
    expect(viewModel.emptyMessage).toBe(
      "Use pelo menos 100 simulações para uma leitura probabilística mínima.",
    );
  });
});
