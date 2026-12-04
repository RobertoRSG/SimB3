import type { StrategyAnalysis } from "../analysis/analysisTypes";
import type { GuidedReviewStep } from "./guidanceTypes";

export function buildGuidedReviewSteps(analysis: StrategyAnalysis): GuidedReviewStep[] {
  return [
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
      title: "Quais riscos merecem atencao?",
      body: analysis.warnings.join(" "),
    },
    {
      id: "next",
      title: "O que testar agora?",
      body: analysis.suggestedAppActions.join(" "),
    },
  ];
}
