import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { StudyViewModel } from "../studyViewModel";
import { GuidedStudyPanel } from "./GuidedStudyPanel";

const study = {
  studyName: "Estudo PETR4 sintetica",
  strategyName: "Carteira teste",
  scenario: {
    scenarioId: "scenario-crisis_recovery",
    title: "Choque de mercado tipo Covid",
    context: "Ambiente inspirado em queda forte seguida de recuperacao parcial.",
    expectedBehavior: "Preco cai com forca, volatilidade sobe e o caminho tenta se recuperar.",
    marketBehavior: "Preco cai com forca, volatilidade sobe e o caminho tenta se recuperar.",
    volatilityRead: "Volatilidade sobe no estresse e ajuda a revelar drawdown teorico.",
    usefulFor: "Testar drawdown.",
    eventMarker: "Choque negativo no inicio do periodo.",
    disclaimer: "Cenario sintetico inspirado em contextos reais. Não usa dados históricos reais nesta versao.",
  },
  syntheticWarning: "Cenario sintetico inspirado em contextos reais. Não usa dados históricos reais nesta versao.",
  diagnostic: {
    totalResult: 320,
    returnPercent: 0.1,
    monthlyProjectedReturn: 0.1,
    annualProjectedReturn: 2.1,
    maxDrawdown: { amount: 80, percent: 0.025, day: 8 },
    bestPoint: null,
    worstPoint: null,
    reinvestment: {
      reinvestableProfit: 320,
      referencePrice: 35,
      additionalQuantity: 9,
      remainingCash: 5,
      initialQuantity: 100,
      finalQuantity: 109,
    },
    conclusion: {
      status: "validated",
      title: "Validada no cenario",
      interpretation: "A estrategia gerou retorno positivo.",
      recommendedStudyAction: "continue_study",
    },
  },
  replay: { bestPoint: null, worstPoint: null, finalPoint: null },
  thesis: {} as StudyViewModel["thesis"],
} satisfies StudyViewModel;

describe("GuidedStudyPanel", () => {
  it("summarizes the study, scenario, conclusion, and synthetic warning", () => {
    const markup = renderToStaticMarkup(<GuidedStudyPanel study={study} />);

    expect(markup).toContain("Estudo PETR4 sintetica");
    expect(markup).toContain("Carteira teste");
    expect(markup).toContain("Choque de mercado tipo Covid");
    expect(markup).toContain("Validada no cenario");
    expect(markup).toContain("Não usa dados históricos reais");
  });
});
