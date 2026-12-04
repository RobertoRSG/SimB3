import type { CatalogAsset } from "../catalog/assetCatalog";
import type { MarketCandle } from "../simulation/marketSegmentTypes";
import type { SimulatedAccount, SimulatedOrder, TimelineEvent } from "./accountTypes";
import { applySimulatedOrder } from "./orderSimulator";
import type { SimulatedPendingOrder } from "./pendingOrderTypes";

export interface LimitOrderExecutionResult {
  account: SimulatedAccount;
  pendingOrders: SimulatedPendingOrder[];
  filledOrders: SimulatedPendingOrder[];
  simulatedOrders: SimulatedOrder[];
  timelineEvents: TimelineEvent[];
  shouldPausePlayback: boolean;
}

export function executePendingLimitOrdersForDay({
  account,
  pendingOrders,
  candles,
  assets,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  pendingOrders: SimulatedPendingOrder[];
  candles: MarketCandle[];
  assets: readonly CatalogAsset[];
  createdAt?: string;
}): LimitOrderExecutionResult {
  let nextAccount = cloneAccount(account);
  const candleByTicker = new Map(
    candles
      .filter(
        (candle) =>
          candle.accountId === account.id && candle.simulationId === account.simulationId,
      )
      .map((candle) => [candle.ticker, candle]),
  );
  const assetByTicker = new Map(assets.map((asset) => [asset.ticker, asset]));
  const nextPendingOrders = pendingOrders.map(clonePendingOrder);
  const executionOrder = nextPendingOrders
    .map((order, index) => ({ order, index }))
    .sort((left, right) => comparePendingOrders(left.order, right.order));
  const filledOrders: SimulatedPendingOrder[] = [];
  const simulatedOrders: SimulatedOrder[] = [];
  const timelineEvents: TimelineEvent[] = [];

  for (const { order, index } of executionOrder) {
    if (order.status !== "pending") continue;
    if (order.accountId !== account.id || order.simulationId !== account.simulationId) {
      continue;
    }

    const candle = candleByTicker.get(order.ticker);
    if (!candle) continue;

    const executionPrice = getLimitExecutionPrice(order, candle);
    if (executionPrice === null) continue;

    const asset = assetByTicker.get(order.ticker);
    if (!asset) {
      throw new Error(`Missing catalog asset for pending order ticker ${order.ticker}.`);
    }

    const applied = applySimulatedOrder({
      account: nextAccount,
      asset,
      side: order.side,
      quantity: order.quantity,
      price: executionPrice,
      pendingOrders: nextPendingOrders.filter((candidate) => candidate.id !== order.id),
      createdAt,
    });
    const filledOrder: SimulatedPendingOrder = {
      ...order,
      status: "filled",
      updatedAt: createdAt,
      filledDay: candle.day,
      filledPrice: executionPrice,
      filledOrderId: applied.order.id,
      filledSegmentId: candle.segmentId,
      filledCandleId: candle.id,
    };
    const filledEvent: TimelineEvent = {
      ...applied.event,
      kind: "limit_order_filled",
      label: order.side === "buy" ? "Compra limitada executada" : "Venda limitada executada",
      detail:
        order.side === "buy"
          ? `Compra limitada de ${order.quantity} ${order.ticker} a ${executionPrice.toFixed(2)}.`
          : `Venda limitada de ${order.quantity} ${order.ticker} a ${executionPrice.toFixed(2)}.`,
      metadata: {
        ...applied.event.metadata,
        pendingOrderId: order.id,
        limitPrice: order.limitPrice,
        candleId: candle.id,
        segmentId: candle.segmentId,
      },
    };

    nextAccount = applied.account;
    nextPendingOrders[index] = filledOrder;
    filledOrders.push(filledOrder);
    simulatedOrders.push(applied.order);
    timelineEvents.push(filledEvent);
  }

  return {
    account: nextAccount,
    pendingOrders: nextPendingOrders,
    filledOrders,
    simulatedOrders,
    timelineEvents,
    shouldPausePlayback: filledOrders.length > 0,
  };
}

export function getLimitExecutionPrice(
  order: SimulatedPendingOrder,
  candle: MarketCandle,
): number | null {
  if (order.side === "buy") {
    if (candle.open <= order.limitPrice) return candle.open;
    if (candle.low <= order.limitPrice) return order.limitPrice;
    return null;
  }

  if (candle.open >= order.limitPrice) return candle.open;
  if (candle.high >= order.limitPrice) return order.limitPrice;
  return null;
}

function comparePendingOrders(
  left: SimulatedPendingOrder,
  right: SimulatedPendingOrder,
): number {
  return (
    left.createdDay - right.createdDay ||
    left.createdAt.localeCompare(right.createdAt) ||
    left.id.localeCompare(right.id)
  );
}

function cloneAccount(account: SimulatedAccount): SimulatedAccount {
  return {
    ...account,
    positions: account.positions.map((position) => ({ ...position })),
  };
}

function clonePendingOrder(order: SimulatedPendingOrder): SimulatedPendingOrder {
  return { ...order };
}
