import type { TradeThesis } from "../domain/types";
import type { ValidationScenario } from "./validationTypes";

export function buildValidationScenarios(
  thesis: TradeThesis,
  currentPrice: number,
): ValidationScenario[] {
  const halfDay = Math.max(1, Math.round(thesis.horizonDays / 2));
  const halfwayPrice = roundCurrency((currentPrice + thesis.targetPrice) / 2);

  return [
    {
      kind: "target",
      label: "Tese correta",
      underlyingPrice: thesis.targetPrice,
      day: thesis.horizonDays,
    },
    {
      kind: "invalidation",
      label: "Tese invalidada",
      underlyingPrice: thesis.invalidationPrice,
      day: thesis.horizonDays,
    },
    {
      kind: "sideways",
      label: "Ativo lateral",
      underlyingPrice: currentPrice,
      day: thesis.horizonDays,
    },
    {
      kind: "strong_bullish",
      label: "Alta forte",
      underlyingPrice: roundCurrency(currentPrice * 1.15),
      day: thesis.horizonDays,
    },
    {
      kind: "strong_bearish",
      label: "Queda forte",
      underlyingPrice: roundCurrency(currentPrice * 0.85),
      day: thesis.horizonDays,
    },
    {
      kind: "half_time",
      label: "Meio do caminho",
      underlyingPrice: halfwayPrice,
      day: halfDay,
    },
    {
      kind: "expiration",
      label: "Vencimento",
      underlyingPrice: thesis.targetPrice,
      day: thesis.horizonDays,
    },
  ];
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
