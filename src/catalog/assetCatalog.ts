export type CatalogAssetClass = "stock" | "etf";
export type CatalogRiskProfile = "conservative" | "moderate" | "aggressive";

export interface CatalogAsset {
  ticker: string;
  name: string;
  class: CatalogAssetClass;
  sector: string;
  syntheticPrice: number;
  volatilityAnnual: number;
  driftAnnual: number;
  riskProfile: CatalogRiskProfile;
}

// Fotografia de fechamento da B3 consultada em 2026-08-27. Estes valores
// iniciam um estudo sintetico; nao constituem feed de mercado em tempo real.

export const ASSET_CATALOG: readonly Readonly<CatalogAsset>[] = Object.freeze([
  Object.freeze({
    ticker: "PETR4",
    name: "PETR4 sintética",
    class: "stock",
    sector: "Energia",
    syntheticPrice: 42.7,
    volatilityAnnual: 0.32,
    driftAnnual: 0.06,
    riskProfile: "aggressive",
  }),
  Object.freeze({
    ticker: "VALE3",
    name: "VALE3 sintética",
    class: "stock",
    sector: "Materiais básicos",
    syntheticPrice: 79.11,
    volatilityAnnual: 0.34,
    driftAnnual: 0.05,
    riskProfile: "aggressive",
  }),
  Object.freeze({
    ticker: "ITUB4",
    name: "ITUB4 sintética",
    class: "stock",
    sector: "Financeiro",
    syntheticPrice: 39.1,
    volatilityAnnual: 0.24,
    driftAnnual: 0.055,
    riskProfile: "moderate",
  }),
  Object.freeze({
    ticker: "BBDC4",
    name: "BBDC4 sintética",
    class: "stock",
    sector: "Financeiro",
    syntheticPrice: 16.93,
    volatilityAnnual: 0.27,
    driftAnnual: 0.045,
    riskProfile: "moderate",
  }),
  Object.freeze({
    ticker: "BOVA11",
    name: "BOVA11 sintético",
    class: "etf",
    sector: "Índice Brasil",
    syntheticPrice: 172.4,
    volatilityAnnual: 0.21,
    driftAnnual: 0.055,
    riskProfile: "moderate",
  }),
  Object.freeze({
    ticker: "SMAL11",
    name: "SMAL11 sintético",
    class: "etf",
    sector: "Small caps",
    syntheticPrice: 105.17,
    volatilityAnnual: 0.29,
    driftAnnual: 0.06,
    riskProfile: "aggressive",
  }),
  Object.freeze({
    ticker: "IVVB11",
    name: "IVVB11 sintético",
    class: "etf",
    sector: "Exterior",
    syntheticPrice: 450,
    volatilityAnnual: 0.19,
    driftAnnual: 0.07,
    riskProfile: "moderate",
  }),
  Object.freeze({
    ticker: "HASH11",
    name: "HASH11 sintético",
    class: "etf",
    sector: "Criptoativos",
    syntheticPrice: 53.77,
    volatilityAnnual: 0.55,
    driftAnnual: 0.08,
    riskProfile: "aggressive",
  }),
]);

export function findCatalogAsset(ticker: string): CatalogAsset | null {
  const normalizedTicker = ticker.trim().toUpperCase();
  const asset = ASSET_CATALOG.find((item) => item.ticker === normalizedTicker);
  return asset ? { ...asset } : null;
}

export function listCatalogAssetsByClass(assetClass: CatalogAssetClass): CatalogAsset[] {
  return ASSET_CATALOG.filter((asset) => asset.class === assetClass).map((asset) => ({
    ...asset,
  }));
}
