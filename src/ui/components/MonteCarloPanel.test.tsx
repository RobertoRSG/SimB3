import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { MonteCarloViewModel } from "../monteCarloViewModel";
import { MonteCarloPanel, normalizeMonteCarloNumberInput } from "./MonteCarloPanel";

const readyViewModel: MonteCarloViewModel = {
  state: "ready",
  title: "Probabilidade da estrategia",
  subtitle: "Simulacoes sinteticas para estudar resultado provavel e risco.",
  cards: [
    { label: "Prob. lucro", value: "62,00%", tone: "positive" },
    { label: "Prob. prejuizo", value: "35,00%", tone: "negative" },
    { label: "Resultado medio", value: "R$ 180,50", tone: "positive" },
    { label: "Faixa ruim", value: "-R$ 420,00", tone: "negative" },
    { label: "Faixa boa", value: "R$ 680,00", tone: "positive" },
  ],
  reading:
    "Em 1.000 simulacoes sinteticas, a estrategia terminou positiva em 62,00% dos caminhos.",
  parameterSummary: "1.000 simulacoes, 30 dias, drift 8,00%, vol. 28,00%, seed 42",
  histogramBins: [
    { min: -500, max: 0, count: 350, probability: 0.35 },
    { min: 0, max: 500, count: 500, probability: 0.5 },
  ],
  markers: { zero: 0, median: 120, percentile5: -420, percentile95: 680 },
  emptyMessage: null,
};

describe("MonteCarloPanel", () => {
  it("renders probability cards, reading and histogram shell", () => {
    const markup = renderToStaticMarkup(
      <MonteCarloPanel viewModel={readyViewModel} onOpenGuideTopic={vi.fn()} />,
    );

    expect(markup).toContain("Probabilidade da estrategia");
    expect(markup).toContain("Simulacoes sinteticas");
    expect(markup).toContain("Prob. lucro");
    expect(markup).toContain("62,00%");
    expect(markup).toContain("Prob. prejuizo");
    expect(markup).toContain("Resultado medio");
    expect(markup).toContain("Faixa ruim");
    expect(markup).toContain("Faixa boa");
    expect(markup).toContain("1.000 simulacoes");
    expect(markup).toContain("monte-carlo-histogram");
    expect(markup).toContain("v1-monte-carlo");
    expectNoRecommendationLanguage(markup);
  });

  it("renders simple editable Monte Carlo assumptions when parameters are provided", () => {
    const markup = renderToStaticMarkup(
      <MonteCarloPanel
        viewModel={readyViewModel}
        parameters={{
          simulationCount: 1000,
          seed: 42,
          driftAnnual: 0.08,
          volatilityAnnual: 0.28,
          durationDays: 30,
        }}
        onParametersChange={() => undefined}
      />,
    );

    expect(markup).toContain("Premissas do Monte Carlo");
    expect(markup).toContain("Simulações");
    expect(markup).toContain("Seed");
    expect(markup).toContain("Drift anual");
    expect(markup).toContain("Volatilidade anual");
    expect(markup).toContain("Dias");
  });

  it("normalizes numeric inputs before they reach the simulation engine", () => {
    expect(normalizeMonteCarloNumberInput("", 100, 10000, true)).toBeNull();
    expect(normalizeMonteCarloNumberInput("0", 100, 10000, true)).toBe(100);
    expect(normalizeMonteCarloNumberInput("20000", 100, 10000, true)).toBe(10000);
    expect(normalizeMonteCarloNumberInput("30.7", 1, undefined, true)).toBe(31);
  });

  it("renders empty and invalid states without chart", () => {
    const markup = renderToStaticMarkup(
      <MonteCarloPanel
        viewModel={{
          ...readyViewModel,
          state: "empty",
          histogramBins: [],
          emptyMessage: "Monte a estrategia para estimar a distribuicao de resultados.",
        }}
      />,
    );

    expect(markup).toContain("Monte a estrategia para estimar a distribuicao de resultados.");
    expect(markup).not.toContain("monte-carlo-histogram");
  });
});

function expectNoRecommendationLanguage(markup: string): void {
  const forbidden = [
    "compre",
    "venda agora",
    "recomendamos",
    "garantido",
    "lucro certo",
    "vale a pena",
  ];

  for (const term of forbidden) {
    expect(markup.toLowerCase()).not.toContain(term);
  }
}
