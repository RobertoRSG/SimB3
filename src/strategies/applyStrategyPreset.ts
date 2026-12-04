import type { Leg, Portfolio, Simulation } from "../domain/types";
import { createLocalId } from "../domain/ids";
import type { StrategyPresetId } from "./strategyPresetTypes";
import { STRATEGY_PRESETS } from "./strategyPresets";

interface ApplyStrategyPresetInput {
  presetId: StrategyPresetId;
  simulation: Simulation;
  now?: Date;
  idFactory?: (prefix: string) => string;
}

export function applyStrategyPreset({
  presetId,
  simulation,
  now = new Date(),
  idFactory = createLocalId,
}: ApplyStrategyPresetInput): Portfolio {
  const preset = STRATEGY_PRESETS.find((candidate) => candidate.id === presetId);

  if (!preset) {
    throw new Error(`Strategy preset not found: ${presetId}`);
  }

  const timestamp = now.toISOString();
  const initialPrice = simulation.baseAsset.initialPrice;
  const legs: Leg[] = preset.legs.map((template) => ({
    id: idFactory("leg"),
    assetClass: template.assetClass,
    side: template.side,
    quantity: template.quantity,
    entryPrice:
      template.assetClass === "stock" || template.assetClass === "etf"
        ? initialPrice
        : template.entryPrice,
    theoreticalPrice: null,
    manualPriceOverride: null,
    strike:
      template.strikeOffset === null
        ? null
        : roundMoney(Math.max(initialPrice + template.strikeOffset, 0.01)),
    expirationDays: template.expirationDays,
    volatility:
      template.assetClass === "call" || template.assetClass === "put"
        ? template.volatility ?? simulation.defaultVolatility
        : null,
  }));

  return {
    id: idFactory("portfolio"),
    simulationId: simulation.id,
    name: preset.name,
    legs,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
