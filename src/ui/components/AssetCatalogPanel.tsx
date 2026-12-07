import type { CatalogAsset } from "../../catalog/assetCatalog";
import { formatCurrency, formatPercent } from "../formatters";

interface AssetCatalogPanelProps {
  assets: readonly CatalogAsset[];
  selectedTicker: string;
  onSelectTicker: (ticker: string) => void;
}

export function AssetCatalogPanel({
  assets,
  selectedTicker,
  onSelectTicker,
}: AssetCatalogPanelProps) {
  return (
    <section className="asset-catalog-panel" aria-labelledby="asset-catalog-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Catálogo</p>
          <h2 id="asset-catalog-title">Ativos sintéticos</h2>
        </div>
      </div>

      <div className="asset-catalog-list">
        {assets.map((asset) => (
          <button
            type="button"
            className={
              asset.ticker === selectedTicker
                ? "asset-catalog-item active"
                : "asset-catalog-item"
            }
            key={asset.ticker}
            onClick={() => onSelectTicker(asset.ticker)}
          >
            <strong>{asset.ticker}</strong>
            <span>{asset.name}</span>
            <small>
              {asset.sector} | {formatCurrency(asset.syntheticPrice)} | vol.{" "}
              {formatPercent(asset.volatilityAnnual)}
            </small>
          </button>
        ))}
      </div>
    </section>
  );
}
