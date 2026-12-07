import type { SimulatedAccount } from "./accountTypes";
import type { SimulatedPendingOrder } from "./pendingOrderTypes";

export interface OrderReservationSummary {
  reservedCash: number;
  freeCash: number;
  blockedQuantityByTicker: Record<string, number>;
  availableQuantityByTicker: Record<string, number>;
}

export function calculateOrderReservations({
  account,
  pendingOrders,
}: {
  account: SimulatedAccount;
  pendingOrders: SimulatedPendingOrder[];
}): OrderReservationSummary {
  const activeOrders = pendingOrders.filter(
    (order) =>
      order.accountId === account.id &&
      order.simulationId === account.simulationId &&
      order.status === "pending",
  );
  const reservedCash = roundCurrency(
    activeOrders.reduce((total, order) => total + order.reservedCash, 0),
  );
  const blockedQuantityByTicker: Record<string, number> = {};

  for (const order of activeOrders) {
    if (order.blockedQuantity > 0) {
      blockedQuantityByTicker[order.ticker] = roundQuantity(
        (blockedQuantityByTicker[order.ticker] ?? 0) + order.blockedQuantity,
      );
    }
  }

  const availableQuantityByTicker: Record<string, number> = {};
  for (const position of account.positions) {
    availableQuantityByTicker[position.ticker] = roundQuantity(
      (availableQuantityByTicker[position.ticker] ?? 0) + position.quantity,
    );
  }
  for (const [ticker, quantity] of Object.entries(availableQuantityByTicker)) {
    const blocked = blockedQuantityByTicker[ticker] ?? 0;
    availableQuantityByTicker[ticker] = roundQuantity(
      Math.max(0, quantity - blocked),
    );
  }

  return {
    reservedCash,
    freeCash: roundCurrency(account.cashBalance - reservedCash),
    blockedQuantityByTicker,
    availableQuantityByTicker,
  };
}

export function requireAvailableCashForOrder({
  account,
  pendingOrders,
  grossValue,
}: {
  account: SimulatedAccount;
  pendingOrders: SimulatedPendingOrder[];
  grossValue: number;
}): void {
  const reservations = calculateOrderReservations({ account, pendingOrders });

  if (roundCurrency(grossValue) > reservations.freeCash) {
    throw new Error("Saldo livre insuficiente.");
  }
}

export function requireAvailableQuantityForOrder({
  account,
  pendingOrders,
  ticker,
  quantity,
}: {
  account: SimulatedAccount;
  pendingOrders: SimulatedPendingOrder[];
  ticker: string;
  quantity: number;
}): void {
  const reservations = calculateOrderReservations({ account, pendingOrders });
  const availableQuantity = reservations.availableQuantityByTicker[ticker] ?? 0;

  if (quantity > availableQuantity) {
    throw new Error("Quantidade disponível insuficiente.");
  }
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundQuantity(value: number): number {
  return Math.round((value + Number.EPSILON) * 1_000_000) / 1_000_000;
}
