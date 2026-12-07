import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../../catalog/assetCatalog";
import { AssetCatalogPanel } from "./AssetCatalogPanel";

describe("AssetCatalogPanel", () => {
  it("renders synthetic assets", () => {
    const markup = renderToStaticMarkup(
      <AssetCatalogPanel
        assets={ASSET_CATALOG}
        selectedTicker="PETR4"
        onSelectTicker={() => {}}
      />,
    );

    expect(markup).toContain("Ativos sintéticos");
    expect(markup).toContain("PETR4");
    expect(markup).toContain("BOVA11");
  });
});
