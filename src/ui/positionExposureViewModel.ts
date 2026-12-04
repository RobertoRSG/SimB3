import type { Leg, Portfolio } from "../domain/types";

export interface PositionExposureViewModel {
  stockExposure: number;
  premiumsPaid: number;
  premiumsReceived: number;
  netPremium: number;
  netInitialCashImpact: number;
  nearestExpirationDays: number | null;
  optionLegCount: number;
}

export function buildPositionExposureViewModel(portfolio: Portfolio): PositionExposureViewModel {
  let stockExposure = 0;
  let premiumsPaid = 0;
  let premiumsReceived = 0;
  let optionLegCount = 0;
  const optionExpirations: number[] = [];

  for (const leg of portfolio.legs) {
    if (leg.assetClass === "stock" || leg.assetClass === "etf") {
      const legValue = leg.quantity * leg.entryPrice;

      stockExposure += leg.side === "buy" ? legValue : -legValue;
      continue;
    }

    const legValue = leg.quantity * getOptionPremium(leg);

    optionLegCount += 1;

    if (leg.side === "buy") {
      premiumsPaid += legValue;
    } else {
      premiumsReceived += legValue;
    }

    if (leg.expirationDays !== null) {
      optionExpirations.push(leg.expirationDays);
    }
  }

  stockExposure = roundCurrency(stockExposure);
  premiumsPaid = roundCurrency(premiumsPaid);
  premiumsReceived = roundCurrency(premiumsReceived);
  const netPremium = roundCurrency(premiumsReceived - premiumsPaid);

  return {
    stockExposure,
    premiumsPaid,
    premiumsReceived,
    netPremium,
    netInitialCashImpact: roundCurrency(stockExposure - netPremium),
    nearestExpirationDays:
      optionExpirations.length > 0 ? Math.min(...optionExpirations) : null,
    optionLegCount,
  };
}

function getOptionPremium(leg: Leg): number {
  return leg.manualPriceOverride ?? leg.theoreticalPrice ?? leg.entryPrice;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
