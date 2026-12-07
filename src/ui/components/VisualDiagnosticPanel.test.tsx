import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { StudyDiagnostic } from "../../analysis/studyDiagnostic";
import { VisualDiagnosticPanel } from "./VisualDiagnosticPanel";

const diagnostic: StudyDiagnostic = {
  totalResult: 600,
  returnPercent: 0.12,
  monthlyProjectedReturn: 0.12,
  annualProjectedReturn: 2.96,
  maxDrawdown: { amount: 200, percent: 0.04, day: 10 },
  bestPoint: { portfolioId: "portfolio-1", day: 30, value: 5600, pnl: 600 },
  worstPoint: { portfolioId: "portfolio-1", day: 10, value: 4800, pnl: -200 },
  reinvestment: {
    reinvestableProfit: 600,
    referencePrice: 32,
    additionalQuantity: 18,
    remainingCash: 24,
    initialQuantity: 100,
    finalQuantity: 118,
  },
  conclusion: {
    status: "validated",
    title: "Validada no cenário",
    interpretation: "A estratégia gerou retorno positivo com risco dentro do limite informado.",
    recommendedStudyAction: "continue_study",
  },
};

describe("VisualDiagnosticPanel", () => {
  it("renders large diagnostic metrics and reinvestment capacity", () => {
    const markup = renderToStaticMarkup(<VisualDiagnosticPanel diagnostic={diagnostic} />);

    expect(markup).toContain("Resultado total");
    expect(markup).toContain("R$ 600,00");
    expect(markup).toContain("Rentabilidade");
    expect(markup).toContain("12,00%");
    expect(markup).toContain("Retorno mensal projetado");
    expect(markup).toContain("Ativos acumuláveis");
    expect(markup).toContain("+18");
    expect(markup).toContain("Validada no cenário");
  });
});
