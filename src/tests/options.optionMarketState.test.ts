import { describe, expect, it } from "vitest";
import { createSimulatedAccount } from "../account/accountFactory";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { advanceOptionsForConfirmedDay, ensureOptionMarketState, projectOptionOrderCoverage } from "../options/optionMarketState";
import { applyOptionMarketOrder } from "../options/optionOrderSimulator";
import { buildOptionQuote } from "../options/optionQuote";
import { analyzeOptionCoverage } from "../options/optionCoverage";

describe("option market state", () => {
  it.each([
    [0, "uncovered", 0, 1000],
    [999, "partial", 999, 1],
    [1000, "underlying", 1000, 0],
    [1001, "underlying", 1000, 0],
    [2000, "underlying", 1000, 0],
  ] as const)("agrees before and after selling 1000 calls against %i shares", (shares, kind, coveredQuantity, uncoveredQuantity) => {
    const base = createSimulatedAccount({ simulationId: "sim", initialCapital: 100000, createdAt: "now" });
    const account = { ...base, positions: shares === 0 ? [] : [{
      id: "spot", accountId: base.id, ticker: "ITUB4", name: "ITUB4", assetClass: "stock" as const,
      sector: "Financeiro", quantity: shares, averagePrice: 40, lastPrice: 40, volatilityAnnual: .24,
      driftAnnual: .05, openedAtDay: 0, updatedAtDay: 0, optionContractId: null,
      underlyingTicker: null, strike: null, expirationDay: null,
    }] };
    const state = ensureOptionMarketState({ account, underlyingTicker: "ITUB4", spot: 40,
      volatilityAnnual: .24, riskFreeRate: .1, seed: 1, contracts: [], quotes: [], createdAt: "now" });
    const contract = state.contracts.find((item) => item.type === "call")!;
    const quote = state.quotes.find((item) => item.contractId === contract.id)!;
    const input = { account, pendingOrders: [], contract, quote, contracts: state.contracts,
      side: "sell" as const, quantity: 1000 };
    const snapshot = structuredClone(account);
    const preview = projectOptionOrderCoverage(input);
    const executed = applyOptionMarketOrder({ ...input, createdAt: "now" }).account;
    const position = executed.positions.find((item) => item.optionContractId === contract.id)!;
    const current = analyzeOptionCoverage({ account: executed, contracts: state.contracts, pendingOrders: [] })[position.id];

    expect(preview).toMatchObject({ kind, coveredQuantity, uncoveredQuantity });
    expect(current).toMatchObject({ kind, coveredQuantity, uncoveredQuantity });
    expect(account).toEqual(snapshot);
    if (shares === 1000) {
      // Keeping the submitted quantity in the ticket previews a SECOND sale.
      expect(projectOptionOrderCoverage({ ...input, account: executed })).toMatchObject({
        kind: "partial", coveredQuantity: 1000, uncoveredQuantity: 1000,
      });
      expect(position.quantity).toBe(-1000);
    }
  });

  it("generates contracts and current confirmed quotes idempotently", () => {
    const account = createSimulatedAccount({ simulationId: "sim", initialCapital: 1000, createdAt: "now" });
    const input = { account, underlyingTicker: "PETR4", spot: 32, volatilityAnnual: .32,
      riskFreeRate: .1, seed: 7, contracts: [], quotes: [], createdAt: "now" };
    const once = ensureOptionMarketState(input);
    const twice = ensureOptionMarketState({ ...input, ...once });
    expect(once.contracts).toHaveLength(42);
    expect(twice.contracts).toEqual(once.contracts);
    expect(twice.quotes).toEqual(once.quotes);
    expect(twice.quotes.every((quote) => quote.day === account.currentDay)).toBe(true);
  });

  it("projects an uncovered short without putting financial rules in React", () => {
    const account = { ...createSimulatedAccount({ simulationId: "sim", initialCapital: 1, createdAt: "now" }), cashBalance: 0 };
    const state = ensureOptionMarketState({ account, underlyingTicker: "PETR4", spot: 32,
      volatilityAnnual: ASSET_CATALOG[0].volatilityAnnual, riskFreeRate: .1, seed: 1,
      contracts: [], quotes: [], createdAt: "now" });
    const contract = state.contracts.find((item) => item.type === "call")!;
    const quote = state.quotes.find((item) => item.contractId === contract.id)!;
    expect(projectOptionOrderCoverage({ account, pendingOrders: [], contract, quote, contracts: state.contracts, side: "sell", quantity: 3 }))
      .toMatchObject({ kind: "uncovered", uncoveredQuantity: 3 });
  });

  it("projects short coverage from quantity available after pending reservations", () => {
    const base = createSimulatedAccount({ simulationId: "sim", initialCapital: 1000, createdAt: "now" });
    const account = {
      ...base,
      positions: [{
        id: "spot", accountId: base.id, ticker: "PETR4", name: "PETR4", assetClass: "stock" as const,
        sector: "Energia", quantity: 3, averagePrice: 32, lastPrice: 32, volatilityAnnual: .32,
        driftAnnual: .05, openedAtDay: 0, updatedAtDay: 0, optionContractId: null,
        underlyingTicker: null, strike: null, expirationDay: null,
      }],
    };
    const state = ensureOptionMarketState({ account, underlyingTicker: "PETR4", spot: 32,
      volatilityAnnual: .32, riskFreeRate: .1, seed: 1, contracts: [], quotes: [], createdAt: "now" });
    const contract = state.contracts.find((item) => item.type === "call")!;
    const quote = state.quotes.find((item) => item.contractId === contract.id)!;
    const pendingOrders = [createPendingLimitOrder({ id: "blocked", simulationId: account.simulationId,
      accountId: account.id, side: "sell", ticker: "PETR4", assetClass: "stock", quantity: 2,
      limitPrice: 40, currentDay: account.currentDay, createdAt: "now" })];

    expect(projectOptionOrderCoverage({ account, pendingOrders, contract, quote, contracts: state.contracts,
      side: "sell", quantity: 3 })).toMatchObject({ kind: "partial", coveredQuantity: 1, uncoveredQuantity: 2 });
  });

  it("quotes and reprices positions only from the newly confirmed candle", () => {
    const account = createSimulatedAccount({ simulationId: "sim", initialCapital: 1000, createdAt: "now" });
    const state = ensureOptionMarketState({ account, underlyingTicker: "PETR4", spot: 32,
      volatilityAnnual: .32, riskFreeRate: .1, seed: 1, contracts: [], quotes: [], createdAt: "now" });
    const contract = state.contracts.find((item) => item.type === "call")!;
    const quote = state.quotes.find((item) => item.contractId === contract.id)!;
    const ordered = applyOptionMarketOrder({ account, pendingOrders: [], contract, quote, side: "buy", quantity: 1,
      createdAt: "now", idFactory: (prefix) => prefix });
    const advanced = advanceOptionsForConfirmedDay({ account: ordered.account, contracts: state.contracts,
      quotes: state.quotes, candles: [{ id: "c1", segmentId: "seg", simulationId: "sim",
        accountId: account.id, ticker: "PETR4", day: 1, open: 33, high: 33, low: 33, close: 33,
        effectiveVolatilityAnnual: .32 }], assets: ASSET_CATALOG, day: 1, riskFreeRate: .1,
      seed: 1, createdAt: "later" });
    const dayOneQuote = advanced.quotes.find((item) => item.contractId === contract.id && item.day === 1);
    expect(dayOneQuote?.underlyingPrice).toBe(33);
    expect(advanced.account.positions.find((item) => item.optionContractId === contract.id)?.lastPrice)
      .toBe(dayOneQuote?.marketPrice);
    expect(advanced.quotes.some((item) => item.day > 1)).toBe(false);
  });

  it("uses customized volatility and rate only for newly confirmed quotes", () => {
    const account = createSimulatedAccount({ simulationId: "sim", initialCapital: 1000, createdAt: "now" });
    const state = ensureOptionMarketState({ account, underlyingTicker: "PETR4", spot: 32,
      volatilityAnnual: .32, riskFreeRate: .1, seed: 1, contracts: [], quotes: [], createdAt: "now" });
    const contract = state.contracts.find((item) => item.type === "call")!;
    const earlierQuote = state.quotes.find((item) => item.contractId === contract.id)!;
    const earlierSnapshot = structuredClone(earlierQuote);
    const assets = ASSET_CATALOG.map((asset) => asset.ticker === "PETR4"
      ? { ...asset, volatilityAnnual: .57, driftAnnual: -.03 }
      : { ...asset });
    const advanced = advanceOptionsForConfirmedDay({ account, contracts: state.contracts,
      quotes: state.quotes, candles: [{ id: "c1", segmentId: "seg", simulationId: "sim",
        accountId: account.id, ticker: "PETR4", day: 1, open: 33, high: 33, low: 33, close: 33,
        effectiveVolatilityAnnual: .57 }], assets, day: 1, riskFreeRate: .037,
      seed: 19, createdAt: "later" });
    const dayOneQuote = advanced.quotes.find((item) => item.contractId === contract.id && item.day === 1)!;
    const expected = buildOptionQuote({ contract, day: 1, spot: 33, volatility: .57,
      riskFreeRate: .037, seed: 19 });

    expect(advanced.quotes.find((item) => item.id === earlierQuote.id)).toEqual(earlierSnapshot);
    expect(dayOneQuote).toMatchObject({
      volatilityAnnual: .57,
      theoreticalPrice: expected.theoreticalPrice,
    });
  });
});
