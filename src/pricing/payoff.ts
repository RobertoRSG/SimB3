import type { Leg } from "../domain/types";

export function getLegPremium(leg: Leg): number {
  return leg.manualPriceOverride ?? leg.theoreticalPrice ?? leg.entryPrice;
}

export function calculateLegPayoff(leg: Leg, finalUnderlyingPrice: number): number {
  const direction = leg.side === "buy" ? 1 : -1;
  const premium = getLegPremium(leg);

  if (leg.assetClass === "stock" || leg.assetClass === "etf") {
    return (finalUnderlyingPrice - leg.entryPrice) * leg.quantity * direction;
  }

  if (leg.strike === null) {
    throw new Error("Option legs require strike to calculate payoff.");
  }

  const intrinsic =
    leg.assetClass === "call"
      ? Math.max(finalUnderlyingPrice - leg.strike, 0)
      : Math.max(leg.strike - finalUnderlyingPrice, 0);

  return (intrinsic - premium) * leg.quantity * direction;
}
