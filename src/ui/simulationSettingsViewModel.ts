import type { SimulatedAccount, SimulatedOrder } from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import { ASSET_CATALOG, type CatalogAsset } from "../catalog/assetCatalog";
import type { Simulation } from "../domain/types";
import type { OptionContract } from "../options/optionTypes";
import type { MarketSegment } from "../simulation/marketSegmentTypes";
import type { SimulationAssumptionRevision } from "../assumptions/assumptionTypes";
import { decimalRatioToPercent } from "./simulationSettingsDraft";

export interface SettingsFieldViewModel {
  defaultPercent: number;
  currentPercent: number;
  newPercent: null;
}

export interface AssetSettingsCardViewModel {
  ticker: string;
  name: string;
  assetClass: CatalogAsset["class"];
  isUsed: boolean;
  volatilityAnnual: SettingsFieldViewModel;
  driftAnnual: SettingsFieldViewModel;
}

export interface SimulationSettingsViewModel {
  simulationId: string;
  simulationName: string;
  currentDay: number;
  customizedValueCount: number;
  hasReservedFuture: boolean;
  canEdit: boolean;
  riskFreeRate: SettingsFieldViewModel;
  usedAssets: AssetSettingsCardViewModel[];
  otherAssets: AssetSettingsCardViewModel[];
}

export interface BuildSimulationSettingsViewModelInput {
  simulation: Simulation;
  account: SimulatedAccount | null;
  initialRevision: SimulationAssumptionRevision;
  currentRevision: SimulationAssumptionRevision;
  orders: readonly SimulatedOrder[];
  pendingOrders: readonly SimulatedPendingOrder[];
  optionContracts: readonly OptionContract[];
  marketSegments: readonly MarketSegment[];
  chartTicker: string | null;
  ticketTicker: string | null;
  catalog?: readonly Readonly<CatalogAsset>[];
}

export function buildSimulationSettingsViewModel(
  input: BuildSimulationSettingsViewModelInput,
): SimulationSettingsViewModel {
  const catalog = input.catalog ?? ASSET_CATALOG;
  const usedTickers = new Set(collectUsedAssetTickers(input, catalog));
  const currentDay = input.account?.currentDay ?? 0;
  const accountId = input.account?.id;
  const scopedSegments = input.marketSegments.filter(
    (segment) =>
      segment.simulationId === input.simulation.id &&
      (accountId === undefined || segment.accountId === accountId),
  );
  const currentAssets = new Map(input.currentRevision.assets.map((asset) => [asset.ticker, asset]));
  const initialAssets = new Map(input.initialRevision.assets.map((asset) => [asset.ticker, asset]));
  const cards = catalog.map((asset) => createAssetCard(asset, initialAssets, currentAssets, usedTickers));
  const customizedValueCount = countCustomizedValues(input.initialRevision, input.currentRevision);

  return {
    simulationId: input.simulation.id,
    simulationName: input.simulation.name,
    currentDay,
    customizedValueCount,
    hasReservedFuture:
      input.account !== null && scopedSegments.some((segment) => segment.endDay > currentDay),
    canEdit: input.account === null || !scopedSegments.some((segment) => segment.status === "playing"),
    riskFreeRate: {
      defaultPercent: decimalRatioToPercent(input.initialRevision.riskFreeRate),
      currentPercent: decimalRatioToPercent(input.currentRevision.riskFreeRate),
      newPercent: null,
    },
    usedAssets: cards.filter((card) => card.isUsed),
    otherAssets: cards.filter((card) => !card.isUsed),
  };
}

export const createSimulationSettingsViewModel = buildSimulationSettingsViewModel;

export function collectUsedAssetTickers(
  input: BuildSimulationSettingsViewModelInput,
  catalog: readonly Readonly<CatalogAsset>[] = input.catalog ?? ASSET_CATALOG,
): string[] {
  const knownTickers = new Set(catalog.map((asset) => asset.ticker));
  const used = new Set<string>();
  const add = (ticker: string | null | undefined) => {
    if (ticker && knownTickers.has(ticker)) used.add(ticker);
  };
  const belongsToSimulation = (item: { simulationId: string }) =>
    item.simulationId === input.simulation.id;

  for (const position of input.account?.positions ?? []) {
    add(position.assetClass === "call" || position.assetClass === "put" ? position.underlyingTicker : position.ticker);
  }
  for (const order of input.orders) {
    if (belongsToSimulation(order) && (order.assetClass === "stock" || order.assetClass === "etf")) {
      add(order.ticker);
    }
  }
  for (const order of input.pendingOrders) {
    if (belongsToSimulation(order) && (order.assetClass === "stock" || order.assetClass === "etf")) {
      add(order.ticker);
    }
  }
  for (const contract of input.optionContracts) {
    if (belongsToSimulation(contract)) add(contract.underlyingTicker);
  }
  for (const segment of input.marketSegments) {
    if (belongsToSimulation(segment)) segment.tickers.forEach(add);
  }
  add(input.chartTicker);
  add(input.ticketTicker);

  return catalog.filter((asset) => used.has(asset.ticker)).map((asset) => asset.ticker);
}

function createAssetCard(
  catalogAsset: Readonly<CatalogAsset>,
  initialAssets: ReadonlyMap<string, { volatilityAnnual: number; driftAnnual: number }>,
  currentAssets: ReadonlyMap<string, { volatilityAnnual: number; driftAnnual: number }>,
  usedTickers: ReadonlySet<string>,
): AssetSettingsCardViewModel {
  const initial = initialAssets.get(catalogAsset.ticker);
  const current = currentAssets.get(catalogAsset.ticker);
  if (!initial || !current) {
    throw new Error(`Assumption revisions must include catalog ticker ${catalogAsset.ticker}.`);
  }
  return {
    ticker: catalogAsset.ticker,
    name: catalogAsset.name,
    assetClass: catalogAsset.class,
    isUsed: usedTickers.has(catalogAsset.ticker),
    volatilityAnnual: {
      defaultPercent: decimalRatioToPercent(initial.volatilityAnnual),
      currentPercent: decimalRatioToPercent(current.volatilityAnnual),
      newPercent: null,
    },
    driftAnnual: {
      defaultPercent: decimalRatioToPercent(initial.driftAnnual),
      currentPercent: decimalRatioToPercent(current.driftAnnual),
      newPercent: null,
    },
  };
}

function countCustomizedValues(
  initialRevision: SimulationAssumptionRevision,
  currentRevision: SimulationAssumptionRevision,
): number {
  let count = initialRevision.riskFreeRate === currentRevision.riskFreeRate ? 0 : 1;
  const initialAssets = new Map(initialRevision.assets.map((asset) => [asset.ticker, asset]));
  for (const current of currentRevision.assets) {
    const initial = initialAssets.get(current.ticker);
    if (!initial) continue;
    if (initial.volatilityAnnual !== current.volatilityAnnual) count += 1;
    if (initial.driftAnnual !== current.driftAnnual) count += 1;
  }
  return count;
}
