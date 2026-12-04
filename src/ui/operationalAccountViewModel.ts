import type { SimulatedAccount } from "../account/accountTypes";
import {
  calculateAccountAllocation,
  calculateAccountEquity,
  calculatePositionValue,
} from "../account/accountValuation";
import { formatCurrency, formatNumber, formatPercent } from "./formatters";

export interface OperationalAccountViewModel {
  title: string;
  dayLabel: string;
  initialCapital: string;
  cashBalance: string;
  equity: string;
  result: {
    value: string;
    percent: string;
    positive: boolean;
  };
  allocation: Array<{
    ticker: string;
    name: string;
    value: string;
    percent: string;
  }>;
  positions: Array<{
    id: string;
    ticker: string;
    name: string;
    sector: string;
    quantity: string;
    averagePrice: string;
    lastPrice: string;
    value: string;
    allocation: string;
  }>;
}

export function buildOperationalAccountViewModel(
  account: SimulatedAccount,
): OperationalAccountViewModel {
  const allocation = calculateAccountAllocation(account);
  const equity = calculateAccountEquity(account);
  const resultValue = equity - account.initialCapital;
  const resultPercent =
    account.initialCapital !== 0 ? resultValue / account.initialCapital : 0;

  return {
    title: account.name,
    dayLabel: `Dia ${account.currentDay}`,
    initialCapital: formatCurrency(account.initialCapital),
    cashBalance: formatCurrency(account.cashBalance),
    equity: formatCurrency(equity),
    result: {
      value: formatCurrency(resultValue),
      percent: `${resultPercent < 0 ? "-" : "+"}${formatPercent(Math.abs(resultPercent))}`,
      positive: resultValue >= 0,
    },
    allocation: allocation.map((row) => ({
      ticker: row.ticker,
      name: row.name,
      value: formatCurrency(row.value),
      percent: formatPercent(row.percent),
    })),
    positions: account.positions.map((position) => {
      const value = calculatePositionValue(position);

      return {
        id: position.id,
        ticker: position.ticker,
        name: position.name,
        sector: position.sector,
        quantity: formatNumber(position.quantity),
        averagePrice: formatCurrency(position.averagePrice),
        lastPrice: formatCurrency(position.lastPrice),
        value: formatCurrency(value),
        allocation: formatPercent(equity === 0 ? 0 : value / equity),
      };
    }),
  };
}
