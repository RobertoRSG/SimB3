import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { createSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";
import { createDefaultSimulation } from "../domain/factories";
import { buildSimulationSettingsViewModel } from "../ui/simulationSettingsViewModel";

function createRevision(id: string, overrides: { riskFreeRate?: number; volatility?: number } = {}) {
  return createSimulationAssumptionRevision({
    simulation: {
      id: "simulation-a",
      riskFreeRate: overrides.riskFreeRate ?? 0.1,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    assets: ASSET_CATALOG.map((asset) =>
      asset.ticker === "PETR4" && overrides.volatility !== undefined
        ? { ...asset, volatilityAnnual: overrides.volatility }
        : asset,
    ),
    id,
    createdAt: "2026-01-01T00:00:00.000Z",
  });
}

describe("simulation settings view model", () => {
  it("keeps default, current, and new values distinct while counting customized fields", () => {
    const initial = createRevision("revision-initial", { riskFreeRate: 0.1, volatility: 0.32 });
    const current = {
      ...createRevision("revision-current", { riskFreeRate: 0.12, volatility: 0.4 }),
      assets: createRevision("revision-current", { riskFreeRate: 0.12, volatility: 0.4 }).assets.map(
        (asset) => (asset.ticker === "PETR4" ? { ...asset, driftAnnual: 0.08 } : asset),
      ),
    };
    const viewModel = buildSimulationSettingsViewModel({
      simulation: { ...createDefaultSimulation(), id: "simulation-a", name: "Simulação A" },
      account: null,
      initialRevision: initial,
      currentRevision: current,
      orders: [],
      pendingOrders: [],
      optionContracts: [],
      marketSegments: [],
      chartTicker: "PETR4",
      ticketTicker: "VALE3",
    });

    expect(viewModel).toMatchObject({
      simulationId: "simulation-a",
      simulationName: "Simulação A",
      currentDay: 0,
      hasReservedFuture: false,
      canEdit: true,
      customizedValueCount: 3,
      riskFreeRate: { defaultPercent: 10, currentPercent: 12, newPercent: null },
    });
    expect(viewModel.usedAssets.find((asset) => asset.ticker === "PETR4")).toMatchObject({
      volatilityAnnual: { defaultPercent: 32, currentPercent: 40, newPercent: null },
    });
  });

  it("formats catalog decimal ratios as clean percentage display values", () => {
    const revision = createRevision("revision-current");
    const viewModel = buildSimulationSettingsViewModel({
      simulation: { ...createDefaultSimulation(), id: "simulation-a", name: "Simulação A" },
      account: null,
      initialRevision: revision,
      currentRevision: revision,
      orders: [],
      pendingOrders: [],
      optionContracts: [],
      marketSegments: [],
      chartTicker: null,
      ticketTicker: null,
    });

    expect(viewModel.otherAssets.find((asset) => asset.ticker === "SMAL11")?.volatilityAnnual)
      .toMatchObject({ defaultPercent: 29, currentPercent: 29 });
    expect(viewModel.otherAssets.find((asset) => asset.ticker === "IVVB11")?.driftAnnual)
      .toMatchObject({ defaultPercent: 7, currentPercent: 7 });
    expect(viewModel.otherAssets.find((asset) => asset.ticker === "HASH11")?.volatilityAnnual)
      .toMatchObject({ defaultPercent: 55, currentPercent: 55 });
  });

  it("keeps pre-account settings editable even when an orphan segment is playing", () => {
    const revision = createRevision("revision-current");
    const viewModel = buildSimulationSettingsViewModel({
      simulation: { ...createDefaultSimulation(), id: "simulation-a", name: "Simulação A" },
      account: null,
      initialRevision: revision,
      currentRevision: revision,
      orders: [],
      pendingOrders: [],
      optionContracts: [],
      marketSegments: [{ id: "orphan", simulationId: "simulation-a", accountId: "deleted-account", startDay: 1, endDay: 10, scenario: { id: "scenario", name: "Base", kind: "calm_sideways", driftAnnual: 0, volatilityAnnual: 0, shockDay: null, shockPercent: null, volatilityShiftPercent: null }, seed: 1, algorithmVersion: "1", tickers: ["PETR4"], revealedThroughDay: 0, status: "playing", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }],
      chartTicker: null,
      ticketTicker: null,
    });

    expect(viewModel).toMatchObject({ currentDay: 0, hasReservedFuture: false, canEdit: true });
  });

  it("collects every used ticker, deduplicates it, and catalog-sorts used and other cards", () => {
    const revision = createRevision("revision-current");
    const viewModel = buildSimulationSettingsViewModel({
      simulation: { ...createDefaultSimulation(), id: "simulation-a", name: "Simulação A" },
      account: {
        id: "account-a", simulationId: "simulation-a", name: "Conta", initialCapital: 50_000,
        cashBalance: 40_000, currentDay: 12, positions: [
          { id: "position", accountId: "account-a", ticker: "PETR4", name: "PETR4", assetClass: "stock", sector: "Energia", quantity: 1, averagePrice: 30, lastPrice: 32, volatilityAnnual: 0.32, driftAnnual: 0.06, openedAtDay: 1, updatedAtDay: 12, optionContractId: null, underlyingTicker: null, strike: null, expirationDay: null },
          { id: "option-position", accountId: "account-a", ticker: "PETR4-C", name: "PETR4 Call", assetClass: "call", sector: "", quantity: 1, averagePrice: 2, lastPrice: 2, volatilityAnnual: 0.32, driftAnnual: 0.06, openedAtDay: 1, updatedAtDay: 12, optionContractId: "contract-a", underlyingTicker: "VALE3", strike: 50, expirationDay: 30 },
        ], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
      },
      initialRevision: revision,
      currentRevision: revision,
      orders: [
        { id: "order-stock", simulationId: "simulation-a", accountId: "account-a", day: 1, side: "buy", ticker: "SMAL11", assetClass: "stock", quantity: 1, price: 1, grossValue: 1, optionContractId: null, createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "order-option", simulationId: "simulation-a", accountId: "account-a", day: 1, side: "buy", ticker: "OPT", assetClass: "call", quantity: 1, price: 1, grossValue: 1, optionContractId: "contract-b", createdAt: "2026-01-01T00:00:00.000Z" },
      ],
      pendingOrders: [{ id: "pending", simulationId: "simulation-a", accountId: "account-a", kind: "limit", side: "buy", ticker: "BOVA11", assetClass: "etf", quantity: 1, limitPrice: 1, reservedCash: 1, blockedQuantity: 0, status: "pending", createdDay: 12, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", filledDay: null, filledPrice: null, filledOrderId: null, filledSegmentId: null, filledCandleId: null, cancelledAt: null, discardedAt: null }],
      optionContracts: [
        { id: "contract-a", code: "PETR4-C", simulationId: "simulation-a", accountId: "account-a", underlyingTicker: "VALE3", type: "call", strike: 50, expirationDay: 30, source: "automatic", exerciseStyle: "european", multiplier: 1, createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "contract-b", code: "IVVB11-C", simulationId: "simulation-a", accountId: "account-a", underlyingTicker: "IVVB11", type: "call", strike: 50, expirationDay: 30, source: "automatic", exerciseStyle: "european", multiplier: 1, createdAt: "2026-01-01T00:00:00.000Z" },
      ],
      marketSegments: [{ id: "segment", simulationId: "simulation-a", accountId: "account-a", startDay: 1, endDay: 20, scenario: { id: "scenario", name: "Base", kind: "calm_sideways", driftAnnual: 0, volatilityAnnual: 0, shockDay: null, shockPercent: null, volatilityShiftPercent: null }, seed: 1, algorithmVersion: "1", tickers: ["HASH11", "PETR4"], revealedThroughDay: 12, status: "paused", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }],
      chartTicker: "ITUB4",
      ticketTicker: "BBDC4",
    });

    expect(viewModel.currentDay).toBe(12);
    expect(viewModel.hasReservedFuture).toBe(true);
    expect(viewModel.canEdit).toBe(true);
    expect(viewModel.usedAssets.map((asset) => asset.ticker)).toEqual([
      "PETR4", "VALE3", "ITUB4", "BBDC4", "BOVA11", "SMAL11", "IVVB11", "HASH11",
    ]);
    expect(viewModel.otherAssets).toEqual([]);
  });
});
