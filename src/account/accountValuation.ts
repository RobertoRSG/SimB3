import type { SimulatedAccount, SimulatedPosition } from "./accountTypes";

export interface AccountAllocationRow {
  ticker: string;
  name: string;
  sector: string;
  value: number;
  percent: number;
}

export function calculatePositionValue(position: SimulatedPosition): number {
  return roundCurrency(position.quantity * position.lastPrice);
}

export function calculatePositionsValue(account: SimulatedAccount): number {
  return roundCurrency(
    account.positions.reduce(
      (total, position) => total + calculatePositionValue(position),
      0,
    ),
  );
}

export function calculateAccountEquity(account: SimulatedAccount): number {
  return roundCurrency(
    roundCurrency(account.cashBalance) + calculatePositionsValue(account),
  );
}

export function calculateAccountAllocation(
  account: SimulatedAccount,
): AccountAllocationRow[] {
  const equity = calculateAccountEquity(account);
  const rows = account.positions.map((position) => {
    const value = calculatePositionValue(position);

    return {
      ticker: position.ticker,
      name: position.name,
      sector: position.sector,
      value,
      percent: calculateAllocationPercent(value, equity),
    };
  });

  if (account.cashBalance > 0) {
    const value = roundCurrency(account.cashBalance);
    rows.push({
      ticker: "CAIXA",
      name: "Saldo em caixa",
      sector: "Caixa",
      value,
      percent: calculateAllocationPercent(value, equity),
    });
  }

  return rows;
}

function calculateAllocationPercent(value: number, equity: number): number {
  if (equity === 0) {
    return 0;
  }

  return roundRatio(value / equity);
}

function roundCurrency(value: number): number {
  return roundDecimal(value, 2);
}

function roundRatio(value: number): number {
  return roundDecimal(value, 4);
}

function roundDecimal(value: number, decimals: number): number {
  if (!Number.isFinite(value)) {
    return value;
  }

  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor);

  return rounded / factor;
}
