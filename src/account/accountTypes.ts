import type { SimulatedPendingOrder } from "./pendingOrderTypes";

export type AccountPositionClass = "stock" | "etf" | "call" | "put";
export type SimulatedOrderSide = "buy" | "sell";
export type TimelineEventKind =
  | "account_created"
  | "order_executed"
  | "limit_order_created"
  | "limit_order_cancelled"
  | "limit_order_filled"
  | "limit_order_discarded"
  | "time_advanced"
  | "rebalance"
  | "scenario_changed"
  | "checkpoint_created"
  | "segment_generated"
  | "playback_started"
  | "playback_paused"
  | "playback_completed"
  | "future_discarded"
  | "assumptions_changed"
  | "historical_resumed"
  | "option_exercised"
  | "option_expired"
  | "note";

export interface SimulatedPosition {
  id: string;
  accountId: string;
  ticker: string;
  name: string;
  assetClass: AccountPositionClass;
  sector: string;
  quantity: number;
  averagePrice: number;
  lastPrice: number;
  volatilityAnnual: number;
  driftAnnual: number;
  openedAtDay: number;
  updatedAtDay: number;
  optionContractId: string | null;
  underlyingTicker: string | null;
  strike: number | null;
  expirationDay: number | null;
}

export interface SimulatedAccount {
  id: string;
  simulationId: string;
  name: string;
  initialCapital: number;
  cashBalance: number;
  currentDay: number;
  positions: SimulatedPosition[];
  createdAt: string;
  updatedAt: string;
}

export interface SimulatedOrder {
  id: string;
  simulationId: string;
  accountId: string;
  day: number;
  side: SimulatedOrderSide;
  ticker: string;
  assetClass: AccountPositionClass;
  quantity: number;
  price: number;
  grossValue: number;
  optionContractId: string | null;
  createdAt: string;
}

export interface TimelineEvent {
  id: string;
  simulationId: string;
  accountId: string | null;
  day: number;
  kind: TimelineEventKind;
  label: string;
  detail: string;
  cashImpact: number;
  portfolioValueAfter: number | null;
  createdAt: string;
  metadata: Record<string, string | number | boolean | null>;
}

export interface AccountCheckpoint {
  id: string;
  simulationId: string;
  accountId: string;
  day: number;
  name: string;
  cashBalance: number;
  equity: number;
  positionsValue: number;
  positionCount: number;
  createdAt: string;
}

export interface DailyAccountSnapshot {
  id: string;
  segmentId: string | null;
  simulationId: string;
  accountId: string;
  day: number;
  cashBalance: number;
  positionsValue: number;
  equity: number;
  absoluteResult: number;
  returnPercent: number;
  positionCount: number;
  closingPrices: Record<string, number>;
  positions: SimulatedPosition[];
  pendingOrders: SimulatedPendingOrder[];
  createdAt: string;
}
