import type { DailyAccountSnapshot, SimulatedAccount } from "./accountTypes";
import type { SimulatedPendingOrder } from "./pendingOrderTypes";
import { updateAccountPricesForDay } from "./accountSimulation";
import {
  calculateAccountEquity,
  calculatePositionsValue,
} from "./accountValuation";

export function createDailyAccountSnapshot({
  account,
  day,
  segmentId,
  closingPrices,
  pendingOrders = [],
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  day: number;
  segmentId: string | null;
  closingPrices: Record<string, number>;
  pendingOrders?: SimulatedPendingOrder[];
  createdAt?: string;
}): DailyAccountSnapshot {
  validateProvidedClosingPrices(closingPrices);

  const valuedAccount = updateAccountPricesForDay({
    account,
    day,
    pricesByTicker: closingPrices,
    updatedAt: createdAt,
  });
  const positionsValue = calculatePositionsValue(valuedAccount);
  const equity = calculateAccountEquity(valuedAccount);
  const resultBeforeFinalRounding = equity - valuedAccount.initialCapital;
  const absoluteResult = roundCurrency(resultBeforeFinalRounding);

  return {
    id: `${account.id}:${day}`,
    segmentId,
    simulationId: account.simulationId,
    accountId: account.id,
    day,
    cashBalance: valuedAccount.cashBalance,
    positionsValue,
    equity,
    absoluteResult,
    returnPercent: roundRatio(
      valuedAccount.initialCapital === 0
        ? 0
        : resultBeforeFinalRounding / valuedAccount.initialCapital,
    ),
    positionCount: valuedAccount.positions.length,
    closingPrices: { ...closingPrices },
    positions: valuedAccount.positions.map(cloneNormalizedSnapshotPosition),
    pendingOrders: (pendingOrders ?? []).map((order) => ({ ...order })),
    createdAt,
  };
}

export function restoreAccountFromSnapshot(
  account: SimulatedAccount,
  snapshot: DailyAccountSnapshot,
): SimulatedAccount {
  if (snapshot.accountId !== account.id) {
    throw new Error("Snapshot does not belong to the selected account.");
  }

  if (snapshot.simulationId !== account.simulationId) {
    throw new Error("Snapshot does not belong to the selected simulation.");
  }

  for (const position of snapshot.positions) {
    if (position.accountId !== account.id) {
      throw new Error(
        `Snapshot position ${position.id} does not belong to the selected account.`,
      );
    }

    validateSnapshotPositionMetadata(position);
  }

  return {
    ...account,
    cashBalance: snapshot.cashBalance,
    currentDay: snapshot.day,
    positions: snapshot.positions.map(cloneNormalizedSnapshotPosition),
    updatedAt: snapshot.createdAt,
  };
}

function validateSnapshotPositionMetadata(
  position: SimulatedAccount["positions"][number],
): void {
  const optionMetadata = [
    position.optionContractId,
    position.underlyingTicker,
    position.strike,
    position.expirationDay,
  ];

  if (position.assetClass === "call" || position.assetClass === "put") {
    const hasValidContractId =
      typeof position.optionContractId === "string" &&
      position.optionContractId.trim().length > 0;
    const hasValidUnderlying =
      typeof position.underlyingTicker === "string" &&
      position.underlyingTicker.trim().length > 0;
    const hasValidStrike =
      typeof position.strike === "number" &&
      Number.isFinite(position.strike) &&
      position.strike > 0;
    const hasValidExpiration =
      typeof position.expirationDay === "number" &&
      Number.isSafeInteger(position.expirationDay) &&
      position.expirationDay >= 0;

    if (
      !hasValidContractId ||
      !hasValidUnderlying ||
      !hasValidStrike ||
      !hasValidExpiration
    ) {
      throw new Error(
        `Snapshot option position ${position.id} has invalid option metadata.`,
      );
    }

    return;
  }

  if (optionMetadata.some((value) => value !== null && value !== undefined)) {
    throw new Error(
      `Snapshot ${position.assetClass} position ${position.id} must not carry option metadata.`,
    );
  }
}

function cloneNormalizedSnapshotPosition(
  position: SimulatedAccount["positions"][number],
): SimulatedAccount["positions"][number] {
  if (position.assetClass === "call" || position.assetClass === "put") {
    return { ...position };
  }

  return {
    ...position,
    optionContractId: position.optionContractId ?? null,
    underlyingTicker: position.underlyingTicker ?? null,
    strike: position.strike ?? null,
    expirationDay: position.expirationDay ?? null,
  };
}

function validateProvidedClosingPrices(closingPrices: Record<string, number>): void {
  for (const [ticker, price] of Object.entries(closingPrices)) {
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(
        `Closing price for ${ticker} must be a finite number greater than zero.`,
      );
    }
  }
}

function roundCurrency(value: number): number {
  return Math.round((value + Math.sign(value) * Number.EPSILON) * 100) / 100;
}

function roundRatio(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}
