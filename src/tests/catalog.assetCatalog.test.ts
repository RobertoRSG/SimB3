import { describe, expect, it } from "vitest";
import {
  ASSET_CATALOG,
  findCatalogAsset,
  listCatalogAssetsByClass,
} from "../catalog/assetCatalog";

describe("asset catalog", () => {
  it("ships a stable initial synthetic catalog", () => {
    expect(ASSET_CATALOG).toHaveLength(8);
    expect(ASSET_CATALOG.map((asset) => asset.ticker)).toEqual([
      "PETR4",
      "VALE3",
      "ITUB4",
      "BBDC4",
      "BOVA11",
      "SMAL11",
      "IVVB11",
      "HASH11",
    ]);
  });

  it("finds assets by ticker case-insensitively and returns an immutable copy", () => {
    const asset = findCatalogAsset("petr4");

    expect(asset).toMatchObject({
      ticker: "PETR4",
      class: "stock",
      sector: "Energia",
      syntheticPrice: 42.7,
    });

    if (!asset) throw new Error("Expected PETR4.");
    asset.syntheticPrice = 1;

    expect(findCatalogAsset("PETR4")?.syntheticPrice).toBe(42.7);
  });

  it("lists assets by class", () => {
    expect(listCatalogAssetsByClass("etf").map((asset) => asset.ticker)).toEqual([
      "BOVA11",
      "SMAL11",
      "IVVB11",
      "HASH11",
    ]);
  });

  it("freezes each asset in the source catalog while keeping returned copies editable", () => {
    expect(ASSET_CATALOG.every((asset) => Object.isFrozen(asset))).toBe(true);

    const sourceAsset = ASSET_CATALOG[0];

    expect(() => {
      // @ts-expect-error Public catalog items are readonly by contract.
      sourceAsset.syntheticPrice = 1;
    }).toThrow(TypeError);

    const copiedAsset = findCatalogAsset(sourceAsset.ticker);
    if (!copiedAsset) throw new Error(`Expected ${sourceAsset.ticker}.`);

    copiedAsset.syntheticPrice = 1;

    expect(copiedAsset.syntheticPrice).toBe(1);
    expect(findCatalogAsset(sourceAsset.ticker)?.syntheticPrice).toBe(sourceAsset.syntheticPrice);
  });
});
