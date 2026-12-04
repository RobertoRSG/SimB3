import { describe, expect, it } from "vitest";
import { calculateLegPayoff, getLegPremium } from "../pricing/payoff";
import type { Leg } from "../domain/types";

const call: Leg = {
  id: "call-1",
  assetClass: "call",
  side: "buy",
  quantity: 100,
  entryPrice: 1.5,
  theoreticalPrice: 1.5,
  manualPriceOverride: null,
  strike: 34,
  expirationDays: 30,
  volatility: 0.28,
};

describe("getLegPremium", () => {
  it("uses manual override before theoretical and entry prices", () => {
    expect(getLegPremium({ ...call, entryPrice: 1, theoreticalPrice: 2, manualPriceOverride: 3 })).toBe(
      3,
    );
  });

  it("uses theoretical price when manual override is absent", () => {
    expect(getLegPremium({ ...call, entryPrice: 1, theoreticalPrice: 2, manualPriceOverride: null })).toBe(
      2,
    );
  });

  it("uses entry price when no override or theoretical price exists", () => {
    expect(
      getLegPremium({ ...call, entryPrice: 1, theoreticalPrice: null, manualPriceOverride: null }),
    ).toBe(1);
  });
});

describe("calculateLegPayoff", () => {
  it("calculates long stock payoff", () => {
    expect(
      calculateLegPayoff(
        {
          ...call,
          assetClass: "stock",
          strike: null,
          expirationDays: null,
          volatility: null,
          entryPrice: 32,
        },
        36,
      ),
    ).toBe(400);
  });

  it("calculates short ETF payoff", () => {
    expect(
      calculateLegPayoff(
        {
          ...call,
          assetClass: "etf",
          side: "sell",
          strike: null,
          expirationDays: null,
          volatility: null,
          entryPrice: 32,
        },
        30,
      ),
    ).toBe(200);
  });

  it("calculates long call payoff net of premium", () => {
    expect(calculateLegPayoff(call, 40)).toBe(450);
  });

  it("calculates short call payoff net of premium", () => {
    expect(calculateLegPayoff({ ...call, side: "sell" }, 40)).toBe(-450);
  });

  it("calculates long put payoff net of premium", () => {
    expect(calculateLegPayoff({ ...call, assetClass: "put", strike: 34 }, 30)).toBe(250);
  });

  it("calculates short put payoff net of premium", () => {
    expect(calculateLegPayoff({ ...call, assetClass: "put", side: "sell", strike: 34 }, 30)).toBe(
      -250,
    );
  });
});
