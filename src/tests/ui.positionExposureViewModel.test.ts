import { describe, expect, it } from "vitest";
import { createOptionLeg, createPortfolio, createStockLeg } from "../domain/factories";
import { buildPositionExposureViewModel } from "../ui/positionExposureViewModel";

describe("buildPositionExposureViewModel", () => {
  it("summarizes initial stock exposure and option premiums for a simulated position", () => {
    const stock = {
      ...createStockLeg(),
      side: "buy" as const,
      quantity: 100,
      entryPrice: 32,
    };
    const soldCall = {
      ...createOptionLeg("call"),
      side: "sell" as const,
      quantity: 100,
      entryPrice: 0.42,
      expirationDays: 30,
    };
    const boughtPut = {
      ...createOptionLeg("put"),
      side: "buy" as const,
      quantity: 100,
      entryPrice: 0.2,
      expirationDays: 15,
    };
    const portfolio = createPortfolio("sim-1", "Ação protegida", [stock, soldCall, boughtPut]);

    const viewModel = buildPositionExposureViewModel(portfolio);

    expect(viewModel).toEqual({
      stockExposure: 3200,
      premiumsPaid: 20,
      premiumsReceived: 42,
      netPremium: 22,
      netInitialCashImpact: 3178,
      nearestExpirationDays: 15,
      optionLegCount: 2,
    });
  });

  it("uses option manual prices, keeps sold stock and ETF exposure negative, and ignores null expirations", () => {
    const soldStock = {
      ...createStockLeg(),
      side: "sell" as const,
      quantity: 100,
      entryPrice: 31.125,
      theoreticalPrice: 40,
      manualPriceOverride: 50,
    };
    const boughtEtf = {
      ...createStockLeg(),
      assetClass: "etf" as const,
      side: "buy" as const,
      quantity: 50,
      entryPrice: 20.333,
      theoreticalPrice: 25,
      manualPriceOverride: 30,
    };
    const soldPut = {
      ...createOptionLeg("put"),
      side: "sell" as const,
      quantity: 100,
      entryPrice: 0.15,
      manualPriceOverride: 0.155,
      expirationDays: null,
    };
    const boughtCall = {
      ...createOptionLeg("call"),
      side: "buy" as const,
      quantity: 100,
      entryPrice: 0.3,
      manualPriceOverride: 0.275,
      expirationDays: 45,
    };
    const portfolio = createPortfolio("sim-1", "Exposição mista", [
      soldStock,
      boughtEtf,
      soldPut,
      boughtCall,
    ]);

    const viewModel = buildPositionExposureViewModel(portfolio);

    expect(viewModel).toEqual({
      stockExposure: -2095.85,
      premiumsPaid: 27.5,
      premiumsReceived: 15.5,
      netPremium: -12,
      netInitialCashImpact: -2083.85,
      nearestExpirationDays: 45,
      optionLegCount: 2,
    });
  });

  it("uses theoretical option premium when manual override is absent", () => {
    const boughtCall = {
      ...createOptionLeg("call"),
      side: "buy" as const,
      quantity: 100,
      entryPrice: 0,
      theoreticalPrice: 1.25,
      manualPriceOverride: null,
    };
    const portfolio = createPortfolio("sim-1", "Call teórica", [boughtCall]);

    const viewModel = buildPositionExposureViewModel(portfolio);

    expect(viewModel.premiumsPaid).toBe(125);
    expect(viewModel.netPremium).toBe(-125);
    expect(viewModel.netInitialCashImpact).toBe(125);
  });

  it("returns no nearest expiration when the portfolio has no dated option legs", () => {
    const portfolio = createPortfolio("sim-1", "Somente ativo", [createStockLeg()]);

    const viewModel = buildPositionExposureViewModel(portfolio);

    expect(viewModel.nearestExpirationDays).toBeNull();
    expect(viewModel.optionLegCount).toBe(0);
  });
});
