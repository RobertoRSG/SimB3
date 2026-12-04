export type GuidedReviewStepId = "overview" | "payoff" | "expiration" | "risk" | "next";

export interface GuidedReviewStep {
  id: GuidedReviewStepId;
  title: string;
  body: string;
}
