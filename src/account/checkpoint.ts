import { createLocalId } from "../domain/ids";
import {
  calculateAccountEquity,
  calculatePositionsValue,
} from "./accountValuation";
import type { AccountCheckpoint, SimulatedAccount } from "./accountTypes";

export interface CheckpointComparison {
  fromDay: number;
  toDay: number;
  equityChange: number;
  equityChangePercent: number | null;
  cashChange: number;
  positionCountChange: number;
}

export function createAccountCheckpoint({
  account,
  name,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  name: string;
  createdAt?: string;
}): AccountCheckpoint {
  const normalizedName = name.trim();

  if (!normalizedName) {
    throw new Error("Checkpoint name is required.");
  }

  return {
    id: createLocalId("checkpoint"),
    simulationId: account.simulationId,
    accountId: account.id,
    day: account.currentDay,
    name: normalizedName,
    cashBalance: roundCurrency(account.cashBalance),
    equity: calculateAccountEquity(account),
    positionsValue: calculatePositionsValue(account),
    positionCount: account.positions.length,
    createdAt,
  };
}

export function compareCheckpoints(
  first: AccountCheckpoint,
  second: AccountCheckpoint,
): CheckpointComparison {
  return {
    fromDay: first.day,
    toDay: second.day,
    equityChange: roundCurrency(second.equity - first.equity),
    equityChangePercent:
      first.equity === 0
        ? null
        : roundRatio((second.equity - first.equity) / first.equity),
    cashChange: roundCurrency(second.cashBalance - first.cashBalance),
    positionCountChange: second.positionCount - first.positionCount,
  };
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
  const sign = Math.sign(value) || 1;
  const scaled = Math.abs(value) * factor;
  const tolerance = Number.EPSILON * Math.max(1, scaled);
  const rounded = Math.round(scaled + tolerance);

  if (rounded === 0) {
    return 0;
  }

  return (sign * rounded) / factor;
}
