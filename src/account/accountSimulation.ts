import type { SimulatedAccount } from "./accountTypes";

export function updateAccountPricesForDay({
  account,
  day,
  pricesByTicker,
  updatedAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  day: number;
  pricesByTicker: Record<string, number>;
  updatedAt?: string;
}): SimulatedAccount {
  if (!Number.isInteger(day) || day < 0) {
    throw new Error("Simulation day must be zero or greater.");
  }

  return {
    ...account,
    currentDay: day,
    updatedAt,
    positions: account.positions.map((position) => ({
      ...position,
      lastPrice: roundCurrency(pricesByTicker[position.ticker] ?? position.lastPrice),
      updatedAtDay: day,
    })),
  };
}

function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) {
    return value;
  }

  return Math.round((value + Math.sign(value) * Number.EPSILON) * 100) / 100;
}
