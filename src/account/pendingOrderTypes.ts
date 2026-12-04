import type { AccountPositionClass, SimulatedOrderSide } from "./accountTypes";

export type PendingOrderKind = "limit";
export type PendingOrderStatus =
  | "pending"
  | "filled"
  | "cancelled"
  | "discarded";

export interface SimulatedPendingOrder {
  id: string;
  simulationId: string;
  accountId: string;
  kind: PendingOrderKind;
  side: SimulatedOrderSide;
  ticker: string;
  assetClass: AccountPositionClass;
  quantity: number;
  limitPrice: number;
  reservedCash: number;
  blockedQuantity: number;
  status: PendingOrderStatus;
  createdDay: number;
  createdAt: string;
  updatedAt: string;
  filledDay: number | null;
  filledPrice: number | null;
  filledOrderId: string | null;
  filledSegmentId: string | null;
  filledCandleId: string | null;
  cancelledAt: string | null;
  discardedAt: string | null;
}

export interface CreatePendingLimitOrderInput {
  id: string;
  simulationId: string;
  accountId: string;
  side: SimulatedOrderSide;
  ticker: string;
  assetClass: AccountPositionClass;
  quantity: number;
  limitPrice: number;
  currentDay: number;
  createdAt: string;
}

export function pendingOrderId(
  accountId: string,
  day: number,
  ticker: string,
  side: SimulatedOrderSide,
): string {
  return `pending:${accountId}:${day}:${ticker}:${side}`;
}

export function createPendingLimitOrder(
  input: CreatePendingLimitOrderInput,
): SimulatedPendingOrder {
  validatePositiveFinite(
    input.quantity,
    "Pending order quantity must be greater than zero.",
  );
  validatePositiveFinite(
    input.limitPrice,
    "Pending order limit price must be greater than zero.",
  );

  const limitPrice = roundCurrency(input.limitPrice);
  const quantity = input.quantity;
  const reservedCash = input.side === "buy" ? roundCurrency(quantity * limitPrice) : 0;
  const blockedQuantity = input.side === "sell" ? quantity : 0;

  return {
    id: input.id,
    simulationId: input.simulationId,
    accountId: input.accountId,
    kind: "limit",
    side: input.side,
    ticker: input.ticker,
    assetClass: input.assetClass,
    quantity,
    limitPrice,
    reservedCash,
    blockedQuantity,
    status: "pending",
    createdDay: input.currentDay,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
    filledDay: null,
    filledPrice: null,
    filledOrderId: null,
    filledSegmentId: null,
    filledCandleId: null,
    cancelledAt: null,
    discardedAt: null,
  };
}

function validatePositiveFinite(value: number, message: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(message);
  }
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
