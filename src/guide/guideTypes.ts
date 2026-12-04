export type GuideCategoryId = "settings" | "simulator" | "calculations" | "limitations";

export type GuideSurface = "v2-market" | "v2-options" | "v2-risk" | "v1-legacy" | "shared";

export type GuideSettingId = "risk-free-rate" | "asset-volatility-annual" | "asset-drift-annual";

export type GuideTopicId =
  | "risk-free-rate"
  | "asset-volatility-annual"
  | "asset-drift-annual"
  | "synthetic-market"
  | "market-candle-ohlc"
  | "scenario-shocks"
  | "seed-reproducibility"
  | "reserved-future"
  | "playback-controls"
  | "timeline-checkpoints-resume"
  | "incremental-persistence"
  | "project-export-import"
  | "account-equity-result"
  | "allocation-weight"
  | "daily-result-drawdown"
  | "synthetic-book-volume"
  | "order-reservations"
  | "limit-order-execution"
  | "option-chain"
  | "option-theoretical-market-price"
  | "option-intrinsic-time-value"
  | "option-delta-theta"
  | "option-moneyness"
  | "option-coverage"
  | "option-exercise-expiration"
  | "operational-risk-paths"
  | "common-factor-dependence"
  | "risk-loss-bands"
  | "risk-percentiles-p5"
  | "expected-shortfall"
  | "survival-corridor"
  | "pending-orders-risk-exclusion"
  | "portfolio-initial-cost-payoff"
  | "breakeven-max-gain-loss"
  | "temporal-simulation"
  | "scenario-comparison"
  | "v1-monte-carlo"
  | "exercise-vs-close"
  | "return-projections-drawdown"
  | "run-history-provenance"
  | "synthetic-study-limitations"
  | "model-omissions"
  | "not-investment-advice";

export const GUIDE_TOPIC_IDS: readonly GuideTopicId[] = [
  "risk-free-rate",
  "asset-volatility-annual",
  "asset-drift-annual",
  "synthetic-market",
  "market-candle-ohlc",
  "scenario-shocks",
  "seed-reproducibility",
  "reserved-future",
  "playback-controls",
  "timeline-checkpoints-resume",
  "incremental-persistence",
  "project-export-import",
  "account-equity-result",
  "allocation-weight",
  "daily-result-drawdown",
  "synthetic-book-volume",
  "order-reservations",
  "limit-order-execution",
  "option-chain",
  "option-theoretical-market-price",
  "option-intrinsic-time-value",
  "option-delta-theta",
  "option-moneyness",
  "option-coverage",
  "option-exercise-expiration",
  "operational-risk-paths",
  "common-factor-dependence",
  "risk-loss-bands",
  "risk-percentiles-p5",
  "expected-shortfall",
  "survival-corridor",
  "pending-orders-risk-exclusion",
  "portfolio-initial-cost-payoff",
  "breakeven-max-gain-loss",
  "temporal-simulation",
  "scenario-comparison",
  "v1-monte-carlo",
  "exercise-vs-close",
  "return-projections-drawdown",
  "run-history-provenance",
  "synthetic-study-limitations",
  "model-omissions",
  "not-investment-advice",
];

export type GuideMetricId =
  | "risk-free-rate-input"
  | "asset-volatility-annual-input"
  | "asset-drift-annual-input"
  | "synthetic-market-price"
  | "order-ticket-price"
  | "candle-open-price"
  | "candle-high-price"
  | "candle-low-price"
  | "candle-close-price"
  | "candle-effective-volatility-annual"
  | "account-cash-balance"
  | "account-initial-capital"
  | "account-equity"
  | "account-result-absolute"
  | "account-result-percent"
  | "position-current-value"
  | "position-allocation-weight"
  | "account-day-result-absolute"
  | "account-day-result-percent"
  | "account-return-percent"
  | "account-worst-drop-absolute"
  | "account-worst-drop-percent"
  | "quote-daily-change-percent"
  | "quote-day-minimum-price"
  | "quote-day-maximum-price"
  | "book-best-bid-price"
  | "book-best-ask-price"
  | "book-bid-depth-percent"
  | "book-ask-depth-percent"
  | "synthetic-volume"
  | "limit-order-price"
  | "pending-order-reserved-cash"
  | "pending-order-blocked-quantity"
  | "pending-order-status"
  | "pending-order-created-day"
  | "pending-order-filled-day"
  | "pending-order-filled-price"
  | "limit-order-gap-execution"
  | "limit-order-touch-execution"
  | "pending-order-cancellation"
  | "option-market-price"
  | "option-theoretical-price"
  | "option-market-theoretical-difference"
  | "option-intrinsic-value"
  | "option-time-value"
  | "option-delta"
  | "option-theta"
  | "option-average-delta"
  | "option-volatility-annual"
  | "option-moneyness"
  | "option-net-position"
  | "option-expiration-day"
  | "option-days-to-expiration"
  | "option-coverage-status"
  | "option-uncovered-count"
  | "option-order-total"
  | "risk-horizon-days"
  | "risk-simulation-count"
  | "risk-seed"
  | "risk-loss-threshold-5"
  | "risk-loss-threshold-10"
  | "risk-loss-threshold-20"
  | "risk-touch-probability"
  | "risk-terminal-below-probability"
  | "risk-recovery-rate"
  | "risk-median-first-touch-day"
  | "risk-terminal-p5"
  | "risk-expected-shortfall-5"
  | "risk-median-minimum-equity"
  | "risk-median-minimum-loss"
  | "risk-median-final-equity"
  | "risk-median-final-result"
  | "risk-survival-corridor-p5-p95"
  | "risk-terminal-histogram"
  | "v1-portfolio-initial-cost"
  | "v1-portfolio-payoff-current-price"
  | "v1-portfolio-current-result"
  | "v1-portfolio-leg-count"
  | "v1-payoff-expiration-price"
  | "v1-payoff-result"
  | "v1-portfolio-max-gain"
  | "v1-portfolio-max-loss"
  | "v1-portfolio-breakevens"
  | "v1-portfolio-risk-profile"
  | "v1-temporal-underlying-price"
  | "v1-temporal-portfolio-value"
  | "v1-temporal-portfolio-pnl"
  | "v1-temporal-final-result"
  | "v1-temporal-min-result"
  | "v1-temporal-max-result"
  | "v1-replay-selected-day"
  | "v1-replay-underlying-price"
  | "v1-replay-portfolio-value"
  | "v1-replay-pnl"
  | "v1-replay-return-percent"
  | "v1-replay-leg-value"
  | "v1-replay-leg-pnl"
  | "v1-replay-expiration-days"
  | "v1-replay-strike"
  | "v1-scenario-positive-count"
  | "v1-scenario-negative-count"
  | "v1-scenario-neutral-count"
  | "v1-scenario-dominant-pattern"
  | "v1-scenario-final-result"
  | "v1-scenario-return-percent"
  | "v1-scenario-max-drawdown-amount"
  | "v1-scenario-max-drawdown-percent"
  | "v1-monte-carlo-simulation-count"
  | "v1-monte-carlo-seed"
  | "v1-monte-carlo-drift-annual"
  | "v1-monte-carlo-volatility-annual"
  | "v1-monte-carlo-duration-days"
  | "v1-monte-carlo-profit-probability"
  | "v1-monte-carlo-loss-probability"
  | "v1-monte-carlo-average-result"
  | "v1-monte-carlo-median-result"
  | "v1-monte-carlo-percentile-5"
  | "v1-monte-carlo-percentile-95"
  | "v1-monte-carlo-histogram-count"
  | "v1-exercise-value"
  | "v1-theoretical-close-value"
  | "v1-exercise-close-difference"
  | "v1-study-total-result"
  | "v1-study-return-percent"
  | "v1-study-monthly-projected-return"
  | "v1-study-annual-projected-return"
  | "v1-study-max-drawdown-amount"
  | "v1-study-max-drawdown-percent"
  | "v1-study-reinvestable-profit"
  | "v1-study-reinvestment-reference-price"
  | "v1-study-additional-assets"
  | "v1-study-reinvestment-remaining-cash"
  | "v1-study-initial-asset-quantity"
  | "v1-study-final-asset-quantity"
  | "v1-run-base-asset"
  | "v1-run-initial-price"
  | "v1-run-risk-free-rate"
  | "v1-run-temporal-point-count"
  | "v1-run-final-result"
  | "v1-run-min-result"
  | "v1-run-max-result";

export type GuideTopicSection = "understand" | "calculations";

export type GuideTopicRouteMap = Record<GuideTopicId, GuideTopicSection>;

export interface GuideExample {
  title: string;
  steps: string[];
  conclusion: string;
}

export interface GuideCalculation {
  formula: string;
  variables: Array<{ symbol: string; meaning: string; unit: string }>;
  notes: string[];
}

export interface GuideEditorialBlocks {
  inPlainWords: string;
  whyItAppears: string;
  whatChanges: string;
  example: GuideExample;
  calculation: GuideCalculation;
  limitations: string[];
}

export interface GuideTopic {
  id: GuideTopicId;
  category: GuideCategoryId;
  title: string;
  summary: string;
  searchTerms: string[];
  surfaces: GuideSurface[];
  settings: GuideSettingId[];
  metrics: GuideMetricId[];
  relatedTopicIds: GuideTopicId[];
  blocks: GuideEditorialBlocks;
}

export interface GuideMetricInventoryItem {
  id: GuideMetricId;
  label: string;
  surface: GuideSurface;
  topicId: GuideTopicId;
}
