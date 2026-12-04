import type { AssetClass, Side } from "../domain/types";

export type StrategyPresetId =
  | "long-stock"
  | "covered-call"
  | "protective-put"
  | "collar"
  | "bull-call-spread"
  | "bear-put-spread";

export interface StrategyPresetLegTemplate {
  assetClass: AssetClass;
  side: Side;
  quantity: number;
  entryPrice: number;
  strikeOffset: number | null;
  expirationDays: number | null;
  volatility: number | null;
}

export interface StrategyPreset {
  id: StrategyPresetId;
  name: string;
  objective: string;
  warning: string;
  legs: readonly StrategyPresetLegTemplate[];
}
