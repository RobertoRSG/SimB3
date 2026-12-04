import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import { formatCurrency } from "./formatters";

export interface PendingOrdersViewModel {
  orders: PendingOrderRowViewModel[];
}

export interface PendingOrderRowViewModel {
  id: string;
  ticker: string;
  sideLabel: string;
  quantityLabel: string;
  limitLabel: string;
  statusLabel: string;
  reservationLabel: string;
  createdDayLabel: string;
  filledLabel: string;
  canCancel: boolean;
}

export function buildPendingOrdersViewModel({
  accountId,
  simulationId,
  pendingOrders,
}: {
  accountId: string;
  simulationId: string;
  pendingOrders: SimulatedPendingOrder[];
}): PendingOrdersViewModel {
  return {
    orders: pendingOrders
      .filter(
        (order) => order.accountId === accountId && order.simulationId === simulationId,
      )
      .sort(compareOrders)
      .map(toRow),
  };
}

function toRow(order: SimulatedPendingOrder): PendingOrderRowViewModel {
  return {
    id: order.id,
    ticker: order.ticker,
    sideLabel: order.side === "buy" ? "Compra" : "Venda",
    quantityLabel: formatNumber(order.quantity),
    limitLabel: formatCurrency(order.limitPrice),
    statusLabel: formatStatus(order.status),
    reservationLabel:
      order.side === "buy"
        ? `Reservado ${formatCurrency(order.reservedCash)}`
        : `Bloqueado ${formatNumber(order.blockedQuantity)}`,
    createdDayLabel: `Dia ${order.createdDay}`,
    filledLabel:
      order.filledDay === null || order.filledPrice === null
        ? "-"
        : `Dia ${order.filledDay} a ${formatCurrency(order.filledPrice)}`,
    canCancel: order.status === "pending",
  };
}

function compareOrders(left: SimulatedPendingOrder, right: SimulatedPendingOrder): number {
  const statusRank = statusOrder(left.status) - statusOrder(right.status);
  return (
    statusRank ||
    right.createdDay - left.createdDay ||
    right.createdAt.localeCompare(left.createdAt) ||
    left.id.localeCompare(right.id)
  );
}

function statusOrder(status: SimulatedPendingOrder["status"]): number {
  if (status === "pending") return 0;
  if (status === "filled") return 1;
  if (status === "cancelled") return 2;
  return 3;
}

function formatStatus(status: SimulatedPendingOrder["status"]): string {
  if (status === "pending") return "Pendente";
  if (status === "filled") return "Executada";
  if (status === "cancelled") return "Cancelada";
  return "Descartada";
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 6 }).format(value);
}
