import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { StrategyAnalysis } from "../../analysis/analysisTypes";
import { StrategyAnalysisPanel } from "./StrategyAnalysisPanel";

const analysis: StrategyAnalysis = {
  summary:
    "Esta carteira acompanha diretamente o movimento do ativo: tende a ganhar com alta e perder com queda.",
  metrics: {
    initialCost: 3200,
    payoffAtCurrentPrice: 0,
    maxGain: { kind: "unlimited", value: null },
    maxLoss: { kind: "finite", value: -1600 },
    breakevens: [32],
    riskProfile: "unlimited",
  },
  zones: {
    profit: ["Lucro estimado acima de R$ 32,00 no intervalo analisado."],
    loss: ["Prejuizo estimado abaixo de R$ 32,00 no intervalo analisado."],
    neutral: ["Equilibrio proximo de R$ 32,00."],
  },
  expirationSummary: {
    hasOptions: false,
    nearestExpirationDays: null,
    optionLegCount: 0,
    soldOptionCount: 0,
    exerciseVsCloseText: null,
    summaryText:
      "A carteira nao possui opcoes; vencimento e exercicio nao afetam esta estrutura.",
  },
  warnings: [
    "Analise sintetica: nao considera custos, impostos, liquidez, dividendos ou dados reais de mercado.",
  ],
  suggestedAppActions: ["Compare esta carteira com uma estrutura protegida."],
};

describe("StrategyAnalysisPanel", () => {
  it("renders the strategy reading, metrics, and analysis sections", () => {
    const markup = renderToStaticMarkup(<StrategyAnalysisPanel analysis={analysis} />);

    expect(markup).toContain("Analise");
    expect(markup).toContain("Leitura da estrategia");
    expect(markup).toContain("Custo inicial");
    expect(markup).toContain("R$ 3.200,00");
    expect(markup).toContain("Resultado no preco atual");
    expect(markup).toContain("Ganho maximo");
    expect(markup).toContain("Ilimitado");
    expect(markup).toContain("Perda maxima");
    expect(markup).toContain("Ponto de equilibrio");
    expect(markup).toContain("Perfil de risco");
    expect(markup).toContain("Ilimitado");
    expect(markup).toContain("Zonas de preco");
    expect(markup).toContain("Vencimento e exercicio");
    expect(markup).toContain("Alertas");
    expect(markup).toContain("Proximas acoes no app");
  });
});
