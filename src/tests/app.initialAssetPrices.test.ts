import { describe, expect, it } from "vitest";
import { buildV2AccountStartProjectState } from "../App";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import {
  buildCatalogInitialAssetPrices,
  materializeCatalogInitialPrices,
} from "../catalog/initialAssetPrices";
import { createDefaultSimulation } from "../domain/factories";
import { buildV2SegmentGenerationState } from "../simulation/v2SegmentGeneration";

function inputs(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    ...Object.fromEntries(
      Object.entries(buildCatalogInitialAssetPrices()).map(([ticker, price]) => [
        ticker,
        String(price),
      ]),
    ),
    ...overrides,
  };
}

describe("V2 initial asset prices", () => {
  it("persists customized prices together with account creation without mutating inputs", () => {
    const simulation = createDefaultSimulation();
    const simulations = [simulation];
    const result = buildV2AccountStartProjectState({
      simulation,
      simulations,
      initialCapitalInput: "50.000,00",
      initialAssetPriceInputs: inputs({ PETR4: "44,25", VALE3: "80,10" }),
      simulatedAccounts: [],
      timelineEvents: [],
      createdAt: "2026-08-27T21:00:00.000Z",
    });

    expect(result.simulations[0]).not.toBe(simulation);
    expect(result.simulations[0].initialAssetPrices).toEqual({
      ...buildCatalogInitialAssetPrices(),
      PETR4: 44.25,
      VALE3: 80.1,
    });
    expect(result.simulations[0].baseAsset.initialPrice).toBe(44.25);
    expect(result.simulatedAccounts[0]).toMatchObject({
      simulationId: simulation.id,
      initialCapital: 50000,
      currentDay: 0,
    });
    expect(result.timelineEvents[0]).toMatchObject({ kind: "account_created", day: 0 });
    expect(simulation.initialAssetPrices).toEqual(buildCatalogInitialAssetPrices());
  });

  it("rejects invalid prices before producing any account state", () => {
    const simulation = createDefaultSimulation();

    expect(() =>
      buildV2AccountStartProjectState({
        simulation,
        simulations: [simulation],
        initialCapitalInput: "50000",
        initialAssetPriceInputs: inputs({ HASH11: "0" }),
        simulatedAccounts: [],
        timelineEvents: [],
      }),
    ).toThrow("Informe um preço inicial válido para HASH11.");
  });

  it("opens the first generated candle at the configured simulation price", () => {
    const simulation = createDefaultSimulation();
    const configuredPrices = {
      ...buildCatalogInitialAssetPrices(),
      PETR4: 44.25,
      VALE3: 80.1,
    };
    const started = buildV2AccountStartProjectState({
      simulation,
      simulations: [simulation],
      initialCapitalInput: "50000",
      initialAssetPriceInputs: inputs({ PETR4: "44,25", VALE3: "80,10" }),
      simulatedAccounts: [],
      timelineEvents: [],
      createdAt: "2026-08-27T21:00:00.000Z",
    });
    const account = started.simulatedAccounts[0];
    const assets = materializeCatalogInitialPrices(ASSET_CATALOG, configuredPrices);

    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "1",
      seedInput: "123",
      assets,
      riskFreeRate: 0.105,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: started.timelineEvents,
      createdAt: "2026-08-27T21:01:00.000Z",
    });

    expect(generated.marketCandles.find((candle) => candle.ticker === "PETR4")?.open).toBe(
      44.25,
    );
    expect(generated.marketCandles.find((candle) => candle.ticker === "VALE3")?.open).toBe(
      80.1,
    );
  });
});
