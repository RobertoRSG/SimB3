import type { CatalogAsset } from "../catalog/assetCatalog";
import { createLocalId } from "../domain/ids";
import { calculateAccountEquity } from "./accountValuation";
import type {
  SimulatedAccount,
  SimulatedOrder,
  SimulatedOrderSide,
  SimulatedPosition,
  TimelineEvent,
} from "./accountTypes";
import {
  requireAvailableCashForOrder,
  requireAvailableQuantityForOrder,
} from "./orderReservation";
import type { SimulatedPendingOrder } from "./pendingOrderTypes";

export interface ApplySimulatedOrderInput {
  account: SimulatedAccount;
  asset: CatalogAsset;
  side: SimulatedOrderSide;
  quantity: number;
  price: number;
  pendingOrders?: SimulatedPendingOrder[];
  createdAt?: string;
}

export interface ApplySimulatedOrderResult {
  account: SimulatedAccount;
  order: SimulatedOrder;
  event: TimelineEvent;
}

export function applySimulatedOrder(
  input: ApplySimulatedOrderInput,
): ApplySimulatedOrderResult {
  validatePositiveFinite(
    input.quantity,
    "Order quantity must be greater than zero.",
  );
  validatePositiveFinite(input.price, "Order price must be greater than zero.");

  const createdAt = input.createdAt ?? new Date().toISOString();
  const roundedPrice = roundCurrency(input.price);
  const grossValue = roundCurrency(input.quantity * roundedPrice);
  const pendingOrders = input.pendingOrders ?? [];

  if (pendingOrders.length > 0 && input.side === "buy") {
    requireAvailableCashForOrder({
      account: input.account,
      pendingOrders,
      grossValue,
    });
  } else if (pendingOrders.length > 0) {
    requireAvailableQuantityForOrder({
      account: input.account,
      pendingOrders,
      ticker: input.asset.ticker,
      quantity: input.quantity,
    });
  }

  const order: SimulatedOrder = {
    id: createLocalId("order"),
    simulationId: input.account.simulationId,
    accountId: input.account.id,
    day: input.account.currentDay,
    side: input.side,
    ticker: input.asset.ticker,
    assetClass: input.asset.class,
    quantity: input.quantity,
    price: roundedPrice,
    grossValue,
    optionContractId: null,
    createdAt,
  };

  const account =
    input.side === "buy"
      ? applyBuyOrder(
          input.account,
          input.asset,
          input.quantity,
          roundedPrice,
          grossValue,
          createdAt,
        )
      : applySellOrder(
          input.account,
          input.asset.ticker,
          input.quantity,
          roundedPrice,
          grossValue,
          createdAt,
        );
  const event = createOrderEvent(
    account,
    order,
    input.side === "buy" ? -grossValue : grossValue,
  );

  return { account, order, event };
}

function applyBuyOrder(
  account: SimulatedAccount,
  asset: CatalogAsset,
  quantity: number,
  price: number,
  grossValue: number,
  updatedAt: string,
): SimulatedAccount {
  if (grossValue > account.cashBalance) {
    throw new Error("Insufficient cash for simulated buy order.");
  }

  const { targetPositions, otherPositions } = splitPositionsByTicker(
    account.positions,
    asset.ticker,
  );
  const positions = targetPositions.length > 0
    ? [
        ...otherPositions,
        increasePosition(
          mergePositions(targetPositions),
          quantity,
          price,
          account.currentDay,
        ),
      ]
    : [
        ...otherPositions,
        createPosition(account, asset, quantity, price),
      ];

  return {
    ...account,
    cashBalance: roundCurrency(account.cashBalance - grossValue),
    positions,
    updatedAt,
  };
}

function applySellOrder(
  account: SimulatedAccount,
  ticker: string,
  quantity: number,
  price: number,
  grossValue: number,
  updatedAt: string,
): SimulatedAccount {
  const { targetPositions, otherPositions } = splitPositionsByTicker(
    account.positions,
    ticker,
  );
  const aggregateQuantity = sumQuantity(targetPositions);

  if (targetPositions.length === 0 || quantity > aggregateQuantity) {
    throw new Error("Cannot sell more than the simulated position.");
  }

  const remainingQuantity = aggregateQuantity - quantity;
  const positions = isZero(remainingQuantity)
    ? otherPositions
    : [
        ...otherPositions,
        {
          ...mergePositions(targetPositions),
          quantity: remainingQuantity,
          lastPrice: price,
          updatedAtDay: account.currentDay,
          optionContractId: null,
          underlyingTicker: null,
          strike: null,
          expirationDay: null,
        },
      ];

  return {
    ...account,
    cashBalance: roundCurrency(account.cashBalance + grossValue),
    positions,
    updatedAt,
  };
}

function createPosition(
  account: SimulatedAccount,
  asset: CatalogAsset,
  quantity: number,
  price: number,
): SimulatedPosition {
  return {
    id: createLocalId("position"),
    accountId: account.id,
    ticker: asset.ticker,
    name: asset.name,
    assetClass: asset.class,
    sector: asset.sector,
    quantity,
    averagePrice: price,
    lastPrice: price,
    volatilityAnnual: asset.volatilityAnnual,
    driftAnnual: asset.driftAnnual,
    openedAtDay: account.currentDay,
    updatedAtDay: account.currentDay,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
  };
}

function increasePosition(
  position: SimulatedPosition,
  quantity: number,
  price: number,
  currentDay: number,
): SimulatedPosition {
  const totalQuantity = position.quantity + quantity;
  const averagePrice = roundCurrency(
    (position.quantity * position.averagePrice + quantity * price) / totalQuantity,
  );

  return {
    ...position,
    quantity: totalQuantity,
    averagePrice,
    lastPrice: price,
    updatedAtDay: currentDay,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
  };
}

function splitPositionsByTicker(
  positions: SimulatedPosition[],
  ticker: string,
): {
  targetPositions: SimulatedPosition[];
  otherPositions: SimulatedPosition[];
} {
  return positions.reduce(
    (groups, position) => {
      const positionCopy = { ...position };

      if (position.ticker === ticker) {
        groups.targetPositions.push(positionCopy);
      } else {
        groups.otherPositions.push(positionCopy);
      }

      return groups;
    },
    {
      targetPositions: [] as SimulatedPosition[],
      otherPositions: [] as SimulatedPosition[],
    },
  );
}

function mergePositions(positions: SimulatedPosition[]): SimulatedPosition {
  const [firstPosition] = positions;
  const quantity = sumQuantity(positions);
  const averagePrice = calculateWeightedAveragePrice(positions, quantity);

  return {
    ...firstPosition,
    quantity,
    averagePrice,
  };
}

function sumQuantity(positions: SimulatedPosition[]): number {
  return positions.reduce((total, position) => total + position.quantity, 0);
}

function calculateWeightedAveragePrice(
  positions: SimulatedPosition[],
  totalQuantity: number,
): number {
  if (isZero(totalQuantity)) {
    return 0;
  }

  return roundCurrency(
    positions.reduce(
      (total, position) => total + position.quantity * position.averagePrice,
      0,
    ) / totalQuantity,
  );
}

function createOrderEvent(
  account: SimulatedAccount,
  order: SimulatedOrder,
  cashImpact: number,
): TimelineEvent {
  return {
    id: createLocalId("event"),
    simulationId: account.simulationId,
    accountId: account.id,
    day: account.currentDay,
    kind: "order_executed",
    label: order.side === "buy" ? "Compra simulada executada" : "Venda simulada executada",
    detail:
      order.side === "buy"
        ? `Compra simulada de ${order.quantity} ${order.ticker} a ${order.price.toFixed(2)}.`
        : `Venda simulada de ${order.quantity} ${order.ticker} a ${order.price.toFixed(2)}.`,
    cashImpact,
    portfolioValueAfter: calculateAccountEquity(account),
    createdAt: order.createdAt,
    metadata: {
      ticker: order.ticker,
      side: order.side,
      quantity: order.quantity,
      price: order.price,
      grossValue: order.grossValue,
    },
  };
}

function validatePositiveFinite(value: number, message: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(message);
  }
}

function roundCurrency(value: number): number {
  return roundDecimal(value, 2);
}

function roundDecimal(value: number, decimals: number): number {
  if (!Number.isFinite(value)) {
    return value;
  }

  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor);

  return rounded / factor;
}

function isZero(value: number): boolean {
  return Math.abs(value) <= Number.EPSILON;
}
