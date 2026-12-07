import { calculateAccountEquity } from "../account/accountValuation";
import { requireAvailableCashForOrder } from "../account/orderReservation";
import type {
  SimulatedAccount,
  SimulatedOrder,
  SimulatedOrderSide,
  SimulatedPosition,
  TimelineEvent,
} from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import { createLocalId } from "../domain/ids";
import type { OptionContract, OptionQuote } from "./optionTypes";

type IdFactory = (prefix: string) => string;

interface PreparedOptionOrder {
  priceCents: number;
  grossCents: number;
  cashImpactCents: number;
  resultingCashCents: number;
  signedQuantity: number;
  nextQuantity: number;
  nextAveragePriceCents: number;
}

export interface ApplyOptionMarketOrderInput {
  account: SimulatedAccount;
  pendingOrders: SimulatedPendingOrder[];
  contract: OptionContract;
  quote: OptionQuote;
  side: SimulatedOrderSide;
  quantity: number;
  createdAt?: string;
  idFactory?: IdFactory;
}

export interface ApplyOptionMarketOrderResult {
  account: SimulatedAccount;
  order: SimulatedOrder;
  event: TimelineEvent;
}

export function applyOptionMarketOrder(
  input: ApplyOptionMarketOrderInput,
): ApplyOptionMarketOrderResult {
  validateInput(input);

  const prepared = prepareOptionOrder(input);
  const idFactory = input.idFactory ?? createLocalId;
  const createdAt = input.createdAt ?? new Date().toISOString();
  const price = centsToMoney(prepared.priceCents);
  const grossValue = centsToMoney(prepared.grossCents);
  const cashImpact = centsToMoney(prepared.cashImpactCents);

  const order: SimulatedOrder = {
    id: idFactory("order"),
    simulationId: input.account.simulationId,
    accountId: input.account.id,
    day: input.account.currentDay,
    side: input.side,
    ticker: input.contract.code,
    assetClass: input.contract.type,
    quantity: input.quantity,
    price,
    grossValue,
    optionContractId: input.contract.id,
    createdAt,
  };
  const account = applyPositionChange(input, prepared, createdAt, idFactory);
  const event = createOptionOrderEvent(account, input.contract, order, cashImpact, idFactory);

  return { account, order, event };
}

function validateInput(input: ApplyOptionMarketOrderInput): void {
  requireNonBlank(input.account.id, "Account id");
  requireNonBlank(input.account.simulationId, "Account simulation id");
  requireNonBlank(input.contract.id, "Option contract id");
  requireNonBlank(input.contract.code, "Option contract code");
  requireNonBlank(input.contract.simulationId, "Option contract simulation id");
  requireNonBlank(input.contract.accountId, "Option contract account id");
  requireNonBlank(input.contract.underlyingTicker, "Option underlying ticker");
  requireNonBlank(input.quote.id, "Option quote id");
  requireNonBlank(input.quote.contractId, "Option quote contract id");
  requireNonBlank(input.quote.simulationId, "Option quote simulation id");
  requireNonBlank(input.quote.accountId, "Option quote account id");
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0) {
    throw new Error("Option order quantity must be a positive safe integer.");
  }
  if (input.side !== "buy" && input.side !== "sell") {
    throw new Error("Option order side must be buy or sell.");
  }
  if (input.contract.type !== "call" && input.contract.type !== "put") {
    throw new Error("Option contract type must be call or put.");
  }
  if (!Number.isFinite(input.contract.strike) || input.contract.strike <= 0) {
    throw new Error("Option contract strike must be finite and greater than zero.");
  }
  if (
    !Number.isSafeInteger(input.contract.expirationDay) ||
    input.contract.expirationDay < 0
  ) {
    throw new Error("Option expiration day must be a non-negative safe integer.");
  }
  if (!Number.isSafeInteger(input.account.currentDay) || input.account.currentDay < 0) {
    throw new Error("Account current day must be a non-negative safe integer.");
  }
  if (
    input.contract.simulationId !== input.account.simulationId ||
    input.quote.simulationId !== input.account.simulationId
  ) {
    throw new Error("Option contract and quote simulation must match the account.");
  }
  if (
    input.contract.accountId !== input.account.id ||
    input.quote.accountId !== input.account.id
  ) {
    throw new Error("Option contract and quote account must match the account.");
  }
  if (input.quote.contractId !== input.contract.id) {
    throw new Error("Option quote contract must match the selected contract.");
  }
  if (input.quote.day !== input.account.currentDay) {
    throw new Error("Option quote day must match the current account day.");
  }
  if (input.quote.day > input.contract.expirationDay) {
    throw new Error("Option quote cannot be after contract expiration.");
  }
  if (input.account.currentDay >= input.contract.expirationDay) {
    throw new Error("Cannot trade an expired option contract.");
  }
  if (!Number.isFinite(input.quote.marketPrice) || input.quote.marketPrice <= 0) {
    throw new Error("Option quote market price must be finite and greater than zero.");
  }
  requireFinite(input.quote.underlyingPrice, "Option quote underlying price");
  requireFinite(input.quote.theoreticalPrice, "Option quote theoretical price");
  requireFinite(input.quote.intrinsicValue, "Option quote intrinsic value");
  requireFinite(input.quote.timeValue, "Option quote time value");
  requireFinite(input.quote.delta, "Option quote delta");
  requireFinite(input.quote.theta, "Option quote theta");
  if (!Number.isFinite(input.quote.volatilityAnnual) || input.quote.volatilityAnnual < 0) {
    throw new Error("Option quote volatility must be finite and non-negative.");
  }
}

function prepareOptionOrder(input: ApplyOptionMarketOrderInput): PreparedOptionOrder {
  const accountCashCents = requireSafeCents(input.account.cashBalance, "Account cash");
  const rawGrossValue = input.quantity * input.quote.marketPrice;
  if (!Number.isFinite(rawGrossValue)) {
    throw new Error("Option gross value must be finite.");
  }

  const priceCents = roundToSafeCents(input.quote.marketPrice, "Option execution price");
  if (priceCents <= 0) {
    throw new Error("Option execution price must round to at least one cent.");
  }
  const grossCents = safeMultiply(
    input.quantity,
    priceCents,
    "Option gross value must have safe integer cents.",
  );
  const cashImpactCents = input.side === "buy" ? -grossCents : grossCents;

  if (input.side === "buy" && input.pendingOrders.length > 0) {
    requireAvailableCashForOrder({
      account: input.account,
      pendingOrders: input.pendingOrders,
      grossValue: centsToMoney(grossCents),
    });
  }
  if (input.side === "buy" && grossCents > accountCashCents) {
    throw new Error("Insufficient cash for option buy order.");
  }

  const resultingCashCents = safeAdd(
    accountCashCents,
    cashImpactCents,
    "Resulting cash must have safe integer cents.",
  );
  const existingPosition = input.account.positions.find(
    (position) => position.optionContractId === input.contract.id,
  );
  const signedQuantity = input.side === "buy" ? input.quantity : -input.quantity;
  const currentQuantity = existingPosition?.quantity ?? 0;
  if (!Number.isSafeInteger(currentQuantity)) {
    throw new Error("Existing option position quantity must be a safe integer.");
  }
  const nextQuantity = safeAdd(
    currentQuantity,
    signedQuantity,
    "Resulting option position quantity must be a safe integer.",
  );
  const nextAveragePriceCents = calculateNextAveragePriceCents(
    existingPosition,
    signedQuantity,
    nextQuantity,
    priceCents,
  );

  validateProjectedEquity(input, nextQuantity, priceCents, resultingCashCents);

  return {
    priceCents,
    grossCents,
    cashImpactCents,
    resultingCashCents,
    signedQuantity,
    nextQuantity,
    nextAveragePriceCents,
  };
}

function calculateNextAveragePriceCents(
  position: SimulatedPosition | undefined,
  signedQuantity: number,
  nextQuantity: number,
  priceCents: number,
): number {
  if (!position || nextQuantity === 0) {
    return priceCents;
  }

  const currentAverageCents = requireSafeCents(
    position.averagePrice,
    "Existing option average price",
  );
  const sameDirection = Math.sign(position.quantity) === Math.sign(signedQuantity);
  const crossedZero = Math.sign(position.quantity) !== Math.sign(nextQuantity);

  if (!sameDirection) {
    return crossedZero ? priceCents : currentAverageCents;
  }

  const currentCostCents = safeMultiply(
    Math.abs(position.quantity),
    currentAverageCents,
    "Option average cost must have safe integer cents.",
  );
  const addedCostCents = safeMultiply(
    Math.abs(signedQuantity),
    priceCents,
    "Option added cost must have safe integer cents.",
  );
  const totalCostCents = safeAdd(
    currentCostCents,
    addedCostCents,
    "Option total cost must have safe integer cents.",
  );
  const averageCents = Math.round(totalCostCents / Math.abs(nextQuantity));
  if (!Number.isSafeInteger(averageCents)) {
    throw new Error("Option average price must have safe integer cents.");
  }
  return averageCents;
}

function validateProjectedEquity(
  input: ApplyOptionMarketOrderInput,
  nextQuantity: number,
  priceCents: number,
  resultingCashCents: number,
): void {
  let equityCents = resultingCashCents;

  for (const position of input.account.positions) {
    if (position.optionContractId === input.contract.id) {
      continue;
    }
    if (!Number.isSafeInteger(position.quantity)) {
      throw new Error("Account position quantity must be a safe integer.");
    }
    const lastPriceCents = requireSafeCents(
      position.lastPrice,
      "Account position last price",
    );
    const positionValueCents = safeMultiply(
      position.quantity,
      lastPriceCents,
      "Position market value must have safe integer cents.",
    );
    equityCents = safeAdd(
      equityCents,
      positionValueCents,
      "Resulting account equity must have safe integer cents.",
    );
  }

  if (nextQuantity !== 0) {
    const optionValueCents = safeMultiply(
      nextQuantity,
      priceCents,
      "Position market value must have safe integer cents.",
    );
    safeAdd(
      equityCents,
      optionValueCents,
      "Resulting account equity must have safe integer cents.",
    );
  }
}

function applyPositionChange(
  input: ApplyOptionMarketOrderInput,
  prepared: PreparedOptionOrder,
  updatedAt: string,
  idFactory: IdFactory,
): SimulatedAccount {
  const existingPosition = input.account.positions.find(
    (position) => position.optionContractId === input.contract.id,
  );
  const otherPositions = input.account.positions
    .filter((position) => position.optionContractId !== input.contract.id)
    .map((position) => ({ ...position }));
  const price = centsToMoney(prepared.priceCents);
  const nextPosition = existingPosition
    ? updatePosition(
        existingPosition,
        prepared.nextQuantity,
        prepared.nextAveragePriceCents,
        price,
        input.quote.volatilityAnnual,
        input.account.currentDay,
      )
    : createPosition(input, prepared.signedQuantity, price, idFactory);

  return {
    ...input.account,
    cashBalance: centsToMoney(prepared.resultingCashCents),
    positions: nextPosition ? [...otherPositions, nextPosition] : otherPositions,
    updatedAt,
  };
}

function createPosition(
  input: ApplyOptionMarketOrderInput,
  signedQuantity: number,
  price: number,
  idFactory: IdFactory,
): SimulatedPosition {
  return {
    id: idFactory("position"),
    accountId: input.account.id,
    ticker: input.contract.code,
    name: input.contract.code,
    assetClass: input.contract.type,
    sector: "Opções",
    quantity: signedQuantity,
    averagePrice: price,
    lastPrice: price,
    volatilityAnnual: input.quote.volatilityAnnual,
    driftAnnual: 0,
    openedAtDay: input.account.currentDay,
    updatedAtDay: input.account.currentDay,
    optionContractId: input.contract.id,
    underlyingTicker: input.contract.underlyingTicker,
    strike: input.contract.strike,
    expirationDay: input.contract.expirationDay,
  };
}

function updatePosition(
  position: SimulatedPosition,
  nextQuantity: number,
  nextAveragePriceCents: number,
  price: number,
  volatilityAnnual: number,
  currentDay: number,
): SimulatedPosition | null {
  if (nextQuantity === 0) {
    return null;
  }

  const crossedZero = Math.sign(position.quantity) !== Math.sign(nextQuantity);

  return {
    ...position,
    quantity: nextQuantity,
    averagePrice: centsToMoney(nextAveragePriceCents),
    lastPrice: price,
    volatilityAnnual,
    openedAtDay: crossedZero ? currentDay : position.openedAtDay,
    updatedAtDay: currentDay,
  };
}

function createOptionOrderEvent(
  account: SimulatedAccount,
  contract: OptionContract,
  order: SimulatedOrder,
  cashImpact: number,
  idFactory: IdFactory,
): TimelineEvent {
  return {
    id: idFactory("event"),
    simulationId: account.simulationId,
    accountId: account.id,
    day: account.currentDay,
    kind: "order_executed",
    label: order.side === "buy" ? "Compra de opção executada" : "Venda de opção executada",
    detail: `${order.side === "buy" ? "Compra" : "Venda"} de ${order.quantity} ${order.ticker} a ${order.price.toFixed(2)}.`,
    cashImpact,
    portfolioValueAfter: calculateAccountEquity(account),
    createdAt: order.createdAt,
    metadata: {
      optionContractId: contract.id,
      underlyingTicker: contract.underlyingTicker,
      strike: contract.strike,
      expirationDay: contract.expirationDay,
      side: order.side,
      quantity: order.quantity,
      price: order.price,
      grossValue: order.grossValue,
    },
  };
}

function requireNonBlank(value: string, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must not be blank.`);
  }
}

function requireFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) {
    throw new Error(`${label} must be finite.`);
  }
}

function requireSafeCents(value: number, label: string): number {
  requireFinite(value, label);
  const sign = value < 0 ? -1 : 1;
  const shifted = shiftDecimal(Math.abs(value), 2);
  if (!Number.isSafeInteger(shifted)) {
    throw new Error(`${label} must have safe integer cents.`);
  }
  return sign * shifted;
}

function roundToSafeCents(value: number, label: string): number {
  requireFinite(value, label);
  const sign = value < 0 ? -1 : 1;
  const shifted = shiftDecimal(Math.abs(value), 2);
  const cents = sign * Math.round(shifted);

  if (!Number.isSafeInteger(cents)) {
    throw new Error(`${label} must have safe integer cents.`);
  }
  return cents;
}

function shiftDecimal(value: number, places: number): number {
  const [coefficient, exponent = "0"] = value.toString().split("e");
  return Number(`${coefficient}e${Number(exponent) + places}`);
}

function safeMultiply(left: number, right: number, message: string): number {
  const result = left * right;
  if (!Number.isSafeInteger(result)) {
    throw new Error(message);
  }
  return result;
}

function safeAdd(left: number, right: number, message: string): number {
  const result = left + right;
  if (!Number.isSafeInteger(result)) {
    throw new Error(message);
  }
  return result;
}

function centsToMoney(cents: number): number {
  return cents / 100;
}
