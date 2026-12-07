import type { Leg, Portfolio, TradeThesis } from "../domain/types";
import { calculateInitialCost, calculatePortfolioPayoff } from "../pricing/portfolio";
import { buildValidationScenarios } from "./validationScenarios";
import type {
  OperationValidationResult,
  ValidationLevel,
  ValidationMetricStatus,
  ValidationScenarioResult,
} from "./validationTypes";

interface ValidateOperationInput {
  thesis: TradeThesis;
  portfolio: Portfolio;
  currentPrice: number;
}

interface EvaluateThesisFitInput {
  thesis: TradeThesis;
  currentPrice: number;
  targetPayoff: number;
  invalidationPayoff: number;
  currentPayoff: number;
  strongBullishPayoff: number;
  strongBearishPayoff: number;
}

export function validateOperation({
  thesis,
  portfolio,
  currentPrice,
}: ValidateOperationInput): OperationValidationResult {
  const initialCost = calculateInitialCost(portfolio);
  const currentPayoff = calculatePortfolioPayoff(portfolio, currentPrice);
  const targetPayoff = calculatePortfolioPayoff(portfolio, thesis.targetPrice);
  const invalidationPayoff = calculatePortfolioPayoff(portfolio, thesis.invalidationPrice);
  const riskReward = calculateRiskReward(targetPayoff, invalidationPayoff);
  const scenarios = buildValidationScenarios(thesis, currentPrice);
  const scenarioResults = scenarios.map((scenario) => {
    const payoff = calculatePortfolioPayoff(portfolio, scenario.underlyingPrice);

    return {
      ...scenario,
      payoff,
      interpretation: interpretScenarioPayoff(payoff),
    };
  });
  const hasUnlimitedLossRisk = hasUncoveredShortCallRisk(portfolio.legs);

  const thesisFit = evaluateThesisFit({
    thesis,
    currentPrice,
    targetPayoff,
    invalidationPayoff,
    currentPayoff,
    strongBullishPayoff: payoffForScenario(scenarioResults, "strong_bullish"),
    strongBearishPayoff: payoffForScenario(scenarioResults, "strong_bearish"),
  });
  const riskFit = evaluateRiskFit(
    invalidationPayoff,
    thesis.maxAcceptableLoss,
    hasUnlimitedLossRisk,
  );
  const capitalFit = evaluateCapitalFit(initialCost, thesis.availableCapital);
  const warnings = [
    "Validação para estudo: não recomenda execução, compra, venda, exercício ou encerramento.",
    "Os cálculos não consideram liquidez real, fila, slippage, custos ou impostos.",
  ];

  if (hasUnlimitedLossRisk) {
    warnings.push("Venda de call descoberta detectada: a perda teórica pode ser ilimitada.");
  }

  return {
    thesisFit,
    riskFit,
    capitalFit,
    summary: buildSummary(thesisFit, riskFit, capitalFit),
    metrics: [
      metric(
        "Resultado no alvo",
        targetPayoff,
        targetPayoff > 0 ? "ok" : "danger",
        "Resultado estimado se a tese atingir o alvo informado.",
      ),
      metric(
        "Resultado na invalidação",
        invalidationPayoff,
        Math.abs(Math.min(invalidationPayoff, 0)) <= thesis.maxAcceptableLoss ? "ok" : "danger",
        "Resultado estimado se a tese for invalidada.",
      ),
      metric(
        "Capital necessário",
        initialCost,
        initialCost <= thesis.availableCapital ? "ok" : "danger",
        "Custo inicial estimado da operação candidata.",
      ),
      metric(
        "Relação risco/retorno",
        riskReward,
        riskReward >= 1 ? "ok" : "attention",
        "Compara ganho no alvo com perda na invalidação.",
      ),
    ],
    scenarioResults,
    warnings,
    nextChecks: [
      "Compare contra compra simples do ativo.",
      "Teste uma alternativa com proteção.",
      "Revise liquidez e spread antes de qualquer decisão real.",
    ],
  };
}

function evaluateThesisFit({
  thesis,
  currentPrice,
  targetPayoff,
  invalidationPayoff,
  currentPayoff,
  strongBullishPayoff,
  strongBearishPayoff,
}: EvaluateThesisFitInput): ValidationLevel {
  if (!hasValidThesisGeometry(thesis, currentPrice)) return "invalid";
  if (targetPayoff < 0) return "invalid";

  if (thesis.direction === "sideways") {
    const worstStrongMovePayoff = Math.min(strongBullishPayoff, strongBearishPayoff);
    if (currentPayoff > 0 && Math.abs(Math.min(worstStrongMovePayoff, 0)) <= currentPayoff) {
      return "good";
    }
    if (currentPayoff >= 0) return "partial";
    return "weak";
  }

  if (targetPayoff >= Math.abs(Math.min(invalidationPayoff, 0))) return "good";
  if (targetPayoff > 0) return "partial";
  return "weak";
}

function hasValidThesisGeometry(thesis: TradeThesis, currentPrice: number): boolean {
  if (thesis.direction === "bullish") {
    return thesis.targetPrice > currentPrice && thesis.invalidationPrice < currentPrice;
  }

  if (thesis.direction === "bearish") {
    return thesis.targetPrice < currentPrice && thesis.invalidationPrice > currentPrice;
  }

  return true;
}

function evaluateRiskFit(
  invalidationPayoff: number,
  maxAcceptableLoss: number,
  hasUnlimitedLossRisk: boolean,
): ValidationLevel {
  if (hasUnlimitedLossRisk) return "invalid";

  const loss = Math.abs(Math.min(invalidationPayoff, 0));
  if (loss <= maxAcceptableLoss) return "good";
  if (loss <= maxAcceptableLoss * 1.2) return "partial";
  return "weak";
}

function evaluateCapitalFit(initialCost: number, availableCapital: number): ValidationLevel {
  if (!Number.isFinite(initialCost)) return "invalid";
  if (initialCost <= availableCapital) return "good";
  if (initialCost <= availableCapital * 1.1) return "partial";
  return "weak";
}

function calculateRiskReward(targetPayoff: number, invalidationPayoff: number): number {
  const loss = Math.abs(Math.min(invalidationPayoff, 0));
  if (loss === 0) return targetPayoff > 0 ? Infinity : 0;
  return Math.round((targetPayoff / loss) * 100) / 100;
}

function payoffForScenario(
  scenarioResults: ValidationScenarioResult[],
  kind: ValidationScenarioResult["kind"],
): number {
  return scenarioResults.find((scenario) => scenario.kind === kind)?.payoff ?? 0;
}

function hasUncoveredShortCallRisk(legs: Leg[]): boolean {
  const longUnderlyingQuantity = legs
    .filter((leg) => (leg.assetClass === "stock" || leg.assetClass === "etf") && leg.side === "buy")
    .reduce((total, leg) => total + leg.quantity, 0);
  let availableCover = longUnderlyingQuantity;
  const shortCalls = legs
    .filter((leg) => leg.assetClass === "call" && leg.side === "sell")
    .sort((left, right) => (left.strike ?? 0) - (right.strike ?? 0));
  const longCalls = legs
    .filter((leg) => leg.assetClass === "call" && leg.side === "buy")
    .map((leg) => ({ remainingQuantity: leg.quantity }));

  for (const shortCall of shortCalls) {
    let uncoveredQuantity = Math.max(shortCall.quantity - availableCover, 0);
    availableCover = Math.max(availableCover - shortCall.quantity, 0);

    for (const longCall of longCalls) {
      if (uncoveredQuantity <= 0) break;
      if (longCall.remainingQuantity <= 0) continue;

      const coveredByLongCall = Math.min(uncoveredQuantity, longCall.remainingQuantity);
      longCall.remainingQuantity -= coveredByLongCall;
      uncoveredQuantity -= coveredByLongCall;
    }

    if (uncoveredQuantity > 0) return true;
  }

  return false;
}

function metric(
  label: string,
  value: number | string,
  status: ValidationMetricStatus,
  explanation: string,
) {
  return { label, value, status, explanation };
}

function interpretScenarioPayoff(payoff: number): string {
  if (payoff > 0) return "Resultado positivo neste cenário.";
  if (payoff < 0) return "Resultado negativo neste cenário.";
  return "Resultado próximo de zero neste cenário.";
}

function buildSummary(
  thesisFit: ValidationLevel,
  riskFit: ValidationLevel,
  capitalFit: ValidationLevel,
): string {
  if (thesisFit === "good" && riskFit === "good" && capitalFit === "good") {
    return "A operação parece coerente com a tese e os limites informados, dentro das premissas do estudo.";
  }

  return "A operação exige revisão: algum ponto de tese, risco ou capital ficou parcial, fraco ou inválido.";
}
