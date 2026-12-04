import type { Simulation } from "../domain/types";
import { ASSET_CATALOG, type CatalogAsset } from "./assetCatalog";

export const ASSET_REFERENCE_PRICE_DATE = "2026-08-27" as const;

export type InitialAssetPrices = Record<string, number>;

export function buildCatalogInitialAssetPrices(
  catalog: readonly Readonly<CatalogAsset>[] = ASSET_CATALOG,
): InitialAssetPrices {
  return Object.fromEntries(catalog.map((asset) => [asset.ticker, asset.syntheticPrice]));
}

export function buildInitialAssetPriceInputs(
  simulation: Pick<Simulation, "baseAsset" | "initialAssetPrices">,
  catalog: readonly Readonly<CatalogAsset>[] = ASSET_CATALOG,
): Record<string, string> {
  const prices = resolveSimulationInitialAssetPrices(simulation, catalog);
  return Object.fromEntries(catalog.map((asset) => [asset.ticker, String(prices[asset.ticker])]));
}

export function resolveSimulationInitialAssetPrices(
  simulation: Pick<Simulation, "baseAsset" | "initialAssetPrices">,
  catalog: readonly Readonly<CatalogAsset>[] = ASSET_CATALOG,
): InitialAssetPrices {
  const configured = simulation.initialAssetPrices;
  const baseTicker = simulation.baseAsset.ticker.trim().toUpperCase();

  return Object.fromEntries(
    catalog.map((asset) => {
      const configuredPrice = configured?.[asset.ticker];
      if (isPositiveCentPrice(configuredPrice)) {
        return [asset.ticker, configuredPrice];
      }
      if (
        asset.ticker === baseTicker &&
        isPositiveCentPrice(simulation.baseAsset.initialPrice)
      ) {
        return [asset.ticker, simulation.baseAsset.initialPrice];
      }
      return [asset.ticker, asset.syntheticPrice];
    }),
  );
}

export function parseInitialAssetPriceInputs(
  inputs: Readonly<Record<string, string>>,
  catalog: readonly Readonly<CatalogAsset>[] = ASSET_CATALOG,
): InitialAssetPrices {
  return Object.fromEntries(
    catalog.map((asset) => {
      const raw = inputs[asset.ticker]?.trim() ?? "";
      const normalized = raw.replace(",", ".");
      const value = Number(normalized);

      if (!raw || !Number.isFinite(value) || value <= 0) {
        throw new Error(`Informe um preço inicial válido para ${asset.ticker}.`);
      }
      if (!hasAtMostTwoDecimalPlaces(raw) || !isPositiveCentPrice(value)) {
        throw new Error(
          `O preço inicial de ${asset.ticker} deve usar no máximo duas casas decimais.`,
        );
      }

      return [asset.ticker, value];
    }),
  );
}

export function materializeCatalogInitialPrices(
  catalog: readonly Readonly<CatalogAsset>[],
  initialPrices: Readonly<InitialAssetPrices>,
): CatalogAsset[] {
  return catalog.map((asset) => {
    const initialPrice = initialPrices[asset.ticker];
    if (!isPositiveCentPrice(initialPrice)) {
      throw new Error(`Preço inicial inválido para ${asset.ticker}.`);
    }
    return { ...asset, syntheticPrice: initialPrice };
  });
}

export function isCompleteInitialAssetPrices(
  value: unknown,
  catalog: readonly Readonly<CatalogAsset>[] = ASSET_CATALOG,
): value is InitialAssetPrices {
  if (!isRecord(value)) return false;
  const expectedTickers = catalog.map((asset) => asset.ticker).sort(compareCodeUnits);
  const actualTickers = Object.keys(value).sort(compareCodeUnits);

  return (
    expectedTickers.length === actualTickers.length &&
    expectedTickers.every((ticker, index) => ticker === actualTickers[index]) &&
    expectedTickers.every((ticker) => isPositiveCentPrice(value[ticker]))
  );
}

function hasAtMostTwoDecimalPlaces(value: string): boolean {
  return /^\d+(?:[.,]\d{1,2})?$/.test(value);
}

function isPositiveCentPrice(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return false;
  }
  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) && cents / 100 === value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function compareCodeUnits(left: string, right: string): number {
  return left === right ? 0 : left < right ? -1 : 1;
}
