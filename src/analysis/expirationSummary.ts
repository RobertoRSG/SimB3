import type { Portfolio } from "../domain/types";
import type { ExerciseComparisonResult } from "../pricing/exerciseComparison";
import { formatCurrency } from "../ui/formatters";
import type { StrategyExpirationSummary } from "./analysisTypes";

export function buildExpirationSummary(
  portfolio: Portfolio,
  exerciseComparison: ExerciseComparisonResult | null,
): StrategyExpirationSummary {
  const optionLegs = portfolio.legs.filter(
    (leg) => leg.assetClass === "call" || leg.assetClass === "put",
  );

  if (optionLegs.length === 0) {
    return {
      hasOptions: false,
      nearestExpirationDays: null,
      optionLegCount: 0,
      soldOptionCount: 0,
      exerciseVsCloseText: null,
      summaryText:
        "A carteira nao possui opcoes; vencimento e exercicio nao afetam esta estrutura.",
    };
  }

  const validExpirations = optionLegs
    .map((leg) => leg.expirationDays)
    .filter(
      (value): value is number =>
        typeof value === "number" && Number.isFinite(value) && value >= 0,
    );
  const nearestExpirationDays =
    validExpirations.length > 0 ? Math.min(...validExpirations) : null;
  const soldOptionCount = optionLegs.filter((leg) => leg.side === "sell").length;

  return {
    hasOptions: true,
    nearestExpirationDays,
    optionLegCount: optionLegs.length,
    soldOptionCount,
    exerciseVsCloseText: buildExerciseVsCloseText(exerciseComparison),
    summaryText: buildSummaryText(optionLegs.length, nearestExpirationDays, soldOptionCount),
  };
}

function buildSummaryText(
  optionLegCount: number,
  nearestExpirationDays: number | null,
  soldOptionCount: number,
): string {
  const optionLabel = optionLegCount === 1 ? "1 opcao" : `${optionLegCount} opcoes`;
  const expirationText =
    nearestExpirationDays === null
      ? "sem vencimento valido informado"
      : `com vencimento mais proximo em ${nearestExpirationDays} dias`;

  if (soldOptionCount === 0) {
    return `A carteira possui ${optionLabel}, ${expirationText}. Não há opcoes vendidas nesta estrutura.`;
  }

  const soldLabel = soldOptionCount === 1 ? "1 opcao vendida" : `${soldOptionCount} opcoes vendidas`;

  return `A carteira possui ${optionLabel}, ${expirationText}. Ha ${soldLabel} que pode gerar obrigacao teorica se ficar dentro do dinheiro.`;
}

function buildExerciseVsCloseText(
  exerciseComparison: ExerciseComparisonResult | null,
): string | null {
  if (!exerciseComparison || exerciseComparison.rows.length === 0) {
    return null;
  }

  const difference = exerciseComparison.totals.difference;

  if (difference === 0) {
    return "No ponto temporal atual, encerramento teorico e exercicio teorico estao equivalentes.";
  }

  const direction = difference > 0 ? "acima" : "abaixo";

  return `No ponto temporal atual, o encerramento teorico esta ${formatCurrency(
    Math.abs(difference),
  )} ${direction} do exercicio teorico.`;
}
