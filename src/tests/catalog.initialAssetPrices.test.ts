import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import {
  ASSET_REFERENCE_PRICE_DATE,
  buildCatalogInitialAssetPrices,
  materializeCatalogInitialPrices,
  parseInitialAssetPriceInputs,
  resolveSimulationInitialAssetPrices,
} from "../catalog/initialAssetPrices";
import { createDefaultSimulation } from "../domain/factories";

const expectedReferencePrices = {
  PETR4: 42.7,
  VALE3: 79.11,
  ITUB4: 39.1,
  BBDC4: 16.93,
  BOVA11: 172.4,
  SMAL11: 105.17,
  IVVB11: 450,
  HASH11: 53.77,
};

describe("initial asset prices", () => {
  it("exposes the researched 2026-08-27 B3 closing snapshot as catalog defaults", () => {
    expect(ASSET_REFERENCE_PRICE_DATE).toBe("2026-08-27");
    expect(buildCatalogInitialAssetPrices()).toEqual(expectedReferencePrices);
    expect(Object.fromEntries(ASSET_CATALOG.map((asset) => [asset.ticker, asset.syntheticPrice])))
      .toEqual(expectedReferencePrices);
  });

  it("stores a complete independent price map in new simulations", () => {
    const first = createDefaultSimulation();
    const second = createDefaultSimulation();

    expect(first.initialAssetPrices).toEqual(expectedReferencePrices);
    expect(second.initialAssetPrices).toEqual(expectedReferencePrices);
    expect(first.initialAssetPrices).not.toBe(second.initialAssetPrices);
  });

  it("normalizes a legacy simulation by preserving its base asset price", () => {
    const simulation = createDefaultSimulation();
    delete simulation.initialAssetPrices;
    simulation.baseAsset = {
      ticker: "PETR4",
      name: "PETR4 sintetica",
      initialPrice: 31.25,
    };

    expect(resolveSimulationInitialAssetPrices(simulation)).toEqual({
      ...expectedReferencePrices,
      PETR4: 31.25,
    });
  });

  it("parses comma decimals and rejects missing, non-positive or sub-cent prices", () => {
    const inputs = Object.fromEntries(
      Object.entries(expectedReferencePrices).map(([ticker, price]) => [ticker, String(price)]),
    );

    expect(parseInitialAssetPriceInputs({ ...inputs, PETR4: "43,21" })).toEqual({
      ...expectedReferencePrices,
      PETR4: 43.21,
    });
    expect(() => parseInitialAssetPriceInputs({ ...inputs, PETR4: "" })).toThrow(
      "Informe um preço inicial válido para PETR4.",
    );
    expect(() => parseInitialAssetPriceInputs({ ...inputs, VALE3: "0" })).toThrow(
      "Informe um preço inicial válido para VALE3.",
    );
    expect(() => parseInitialAssetPriceInputs({ ...inputs, ITUB4: "39,101" })).toThrow(
      "no máximo duas casas decimais",
    );
  });

  it("materializes simulation prices without mutating the catalog", () => {
    const configured = { ...expectedReferencePrices, PETR4: 45.5 };
    const materialized = materializeCatalogInitialPrices(ASSET_CATALOG, configured);

    expect(materialized.find((asset) => asset.ticker === "PETR4")?.syntheticPrice).toBe(45.5);
    expect(ASSET_CATALOG.find((asset) => asset.ticker === "PETR4")?.syntheticPrice).toBe(42.7);
  });
});
