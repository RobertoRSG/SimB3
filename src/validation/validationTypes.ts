export type ValidationLevel = "good" | "partial" | "weak" | "invalid";

export type ValidationScenarioKind =
  | "target"
  | "invalidation"
  | "sideways"
  | "strong_bullish"
  | "strong_bearish"
  | "half_time"
  | "expiration";

export interface ValidationScenario {
  kind: ValidationScenarioKind;
  label: string;
  underlyingPrice: number;
  day: number;
}

export type ValidationMetricStatus = "ok" | "attention" | "danger" | "neutral";

export interface OperationValidationMetric {
  label: string;
  value: number | string;
  status: ValidationMetricStatus;
  explanation: string;
}

export interface ValidationScenarioResult extends ValidationScenario {
  payoff: number;
  interpretation: string;
}

export interface OperationValidationResult {
  thesisFit: ValidationLevel;
  riskFit: ValidationLevel;
  capitalFit: ValidationLevel;
  summary: string;
  metrics: OperationValidationMetric[];
  scenarioResults: ValidationScenarioResult[];
  warnings: string[];
  nextChecks: string[];
}
