import { describe, expect, it } from "vitest";
import type { StrategyAnalysis } from "../analysis/analysisTypes";
import { buildGuidedReviewSteps } from "../guidance/guidedReview";

const analysis: StrategyAnalysis = {
  summary:
    "Esta carteira combina compra do ativo com venda de call, limitando parte do ganho em alta.",
  metrics: {
    initialCost: 3000,
    payoffAtCurrentPrice: 120,
    maxGain: { kind: "finite", value: 500 },
    maxLoss: { kind: "finite", value: -2500 },
    breakevens: [30],
    riskProfile: "range-bound",
  },
  zones: {
    profit: ["Lucro estimado acima de R$ 30,00 no intervalo analisado."],
    loss: ["Prejuízo estimado abaixo de R$ 30,00 no intervalo analisado."],
    neutral: ["Equilíbrio próximo de R$ 30,00."],
  },
  expirationSummary: {
    hasOptions: true,
    nearestExpirationDays: 30,
    optionLegCount: 1,
    soldOptionCount: 1,
    exerciseVsCloseText:
      "No ponto temporal atual, o encerramento teórico está R$ 20,00 acima do exercício teórico.",
    summaryText:
      "A carteira possui 1 opção, com vencimento mais próximo em 30 dias. Há 1 opção vendida que pode gerar obrigação teórica se ficar dentro do dinheiro.",
  },
  warnings: [
    "Venda de opção pode gerar obrigação teórica no vencimento.",
    "Análise sintética: não considera custos, impostos, liquidez, dividendos ou dados reais de mercado.",
  ],
  suggestedAppActions: [
    "Compare esta carteira com uma estrutura protegida.",
    "Teste cenários sintéticos de alta, queda e lateralizacao.",
  ],
};

describe("buildGuidedReviewSteps", () => {
  it("returns ordered steps overview, payoff, expiration, risk, and next from a strategy analysis", () => {
    const steps = buildGuidedReviewSteps(analysis);

    expect(steps.map((step) => step.id)).toEqual([
      "overview",
      "payoff",
      "expiration",
      "risk",
      "next",
    ]);
    expect(steps).toEqual([
      {
        id: "overview",
        title: "O que existe na carteira?",
        body: analysis.summary,
      },
      {
        id: "payoff",
        title: "Onde ela ganha ou perde?",
        body: [
          ...analysis.zones.profit,
          ...analysis.zones.loss,
          ...analysis.zones.neutral,
        ].join(" "),
      },
      {
        id: "expiration",
        title: "O que acontece no vencimento?",
        body: [
          analysis.expirationSummary.summaryText,
          analysis.expirationSummary.exerciseVsCloseText,
        ]
          .filter(Boolean)
          .join(" "),
      },
      {
        id: "risk",
        title: "Quais riscos merecem atenção?",
        body: analysis.warnings.join(" "),
      },
      {
        id: "next",
        title: "O que testar agora?",
        body: analysis.suggestedAppActions.join(" "),
      },
    ]);
  });
});
