import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OperationValidationResult } from "../../validation/validationTypes";
import { OperationValidationPanel } from "./OperationValidationPanel";

const result: OperationValidationResult = {
  thesisFit: "good",
  riskFit: "good",
  capitalFit: "good",
  summary: "A operação parece coerente com a tese e os limites informados.",
  metrics: [
    {
      label: "Resultado no alvo",
      value: 200,
      status: "ok",
      explanation: "Resultado estimado se a tese atingir o alvo.",
    },
  ],
  scenarioResults: [
    {
      kind: "target",
      label: "Tese correta",
      underlyingPrice: 34,
      day: 30,
      payoff: 200,
      interpretation: "Resultado positivo neste cenário.",
    },
  ],
  warnings: ["Validação para estudo."],
  nextChecks: ["Compare contra compra simples do ativo."],
};

describe("OperationValidationPanel", () => {
  it("renders decision-oriented validation content", () => {
    const markup = renderToStaticMarkup(<OperationValidationPanel result={result} />);

    expect(markup).toContain("Validação da operação");
    expect(markup).toContain("Adequação à tese");
    expect(markup).toContain("Risco dentro do limite");
    expect(markup).toContain("Capital necessário");
    expect(markup).toContain("Cenários de validação");
    expect(markup).toContain("Resultado no alvo");
    expect(markup).toContain("Avisos");
    expect(markup).toContain("Próximas checagens");
  });
});
