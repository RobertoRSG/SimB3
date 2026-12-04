export type AnalysisBoundKind = "finite" | "unlimited" | "unknown";
export type StrategyRiskProfile = "limited" | "unlimited" | "range-bound" | "undefined";

export interface AnalysisBound {
  kind: AnalysisBoundKind;
  value: number | null;
}

export interface StrategyAnalysisMetrics {
  initialCost: number;
  payoffAtCurrentPrice: number;
  maxGain: AnalysisBound;
  maxLoss: AnalysisBound;
  breakevens: number[];
  riskProfile: StrategyRiskProfile;
}

export interface StrategyAnalysisZones {
  profit: string[];
  loss: string[];
  neutral: string[];
}

export interface StrategyExpirationSummary {
  hasOptions: boolean;
  nearestExpirationDays: number | null;
  optionLegCount: number;
  soldOptionCount: number;
  exerciseVsCloseText: string | null;
  summaryText: string;
}

export interface StrategyAnalysis {
  summary: string;
  metrics: StrategyAnalysisMetrics;
  zones: StrategyAnalysisZones;
  expirationSummary: StrategyExpirationSummary;
  warnings: string[];
  suggestedAppActions: string[];
}
