import { describe, expect, it } from "vitest";
import type { Leg } from "../domain/types";
import { priceEuropeanOption } from "../pricing/blackScholes";
import { valueLegAtDay } from "../pricing/markToMarket";
import type { PricePoint } from "../simulation/scenarioTypes";

const basePoint: PricePoint = {
  day: 10,
  underlyingPrice: 36,
  volatilityAnnual: 0.28,
};

const stockLeg: Leg = {
  id: "stock-1",
  assetClass: "stock",
  side: "buy",
  quantity: 100,
  entryPrice: 32,
  theoreticalPrice: null,
  manualPriceOverride: null,
  strike: null,
  expirationDays: null,
  volatility: null,
};

const callLeg: Leg = {
  id: "call-1",
  assetClass: "call",
  side: "buy",
  quantity: 100,
  entryPrice: 1.5,
  theoreticalPrice: null,
  manualPriceOverride: null,
  strike: 34,
  expirationDays: 30,
  volatility: 0.28,
};

function rounded(value: number): number {
  return Math.round(value * 100) / 100;
}

describe("valueLegAtDay", () => {
  it("values a long stock leg higher when the underlying price rises", () => {
    expect(
      valueLegAtDay(
        stockLeg,
        { day: 0, underlyingPrice: 40, volatilityAnnual: 0.2 },
        0.105,
      ),
    ).toBe(4000);
  });

  it("values a short ETF leg as negative exposure", () => {
    expect(
      valueLegAtDay(
        { ...stockLeg, assetClass: "etf", side: "sell" },
        { day: 0, underlyingPrice: 20, volatilityAnnual: 0.2 },
        0.105,
      ),
    ).toBe(-2000);
  });

  it("values a long call before expiration with Black-Scholes", () => {
    const expected =
      priceEuropeanOption({
        type: "call",
        spot: 36,
        strike: 34,
        daysToExpiration: 20,
        volatility: 0.28,
        riskFreeRate: 0.105,
      }) * 100;

    expect(valueLegAtDay(callLeg, basePoint, 0.105)).toBeCloseTo(rounded(expected), 2);
  });

  it("values a long put at expiration using intrinsic value", () => {
    expect(
      valueLegAtDay(
        { ...callLeg, assetClass: "put" },
        { day: 30, underlyingPrice: 30, volatilityAnnual: 0.28 },
        0.105,
      ),
    ).toBe(400);
  });

  it("values a short call as negative exposure", () => {
    expect(valueLegAtDay({ ...callLeg, side: "sell" }, basePoint, 0.105)).toBeLessThan(0);
  });

  it("uses scenario volatility instead of leg volatility", () => {
    const scenarioVolPoint = { ...basePoint, volatilityAnnual: 0.5 };
    const expected =
      priceEuropeanOption({
        type: "call",
        spot: 36,
        strike: 34,
        daysToExpiration: 20,
        volatility: 0.5,
        riskFreeRate: 0.105,
      }) * 100;

    expect(
      valueLegAtDay({ ...callLeg, volatility: 0.01 }, scenarioVolPoint, 0.105),
    ).toBeCloseTo(rounded(expected), 2);
  });

  it("throws for an option without strike", () => {
    expect(() => valueLegAtDay({ ...callLeg, strike: null }, basePoint, 0.105)).toThrow(
      "Option legs require a strike greater than zero for mark-to-market valuation.",
    );
  });

  it("throws for invalid point price or volatility", () => {
    expect(() =>
      valueLegAtDay(callLeg, { ...basePoint, underlyingPrice: 0 }, 0.105),
    ).toThrow("Price point underlying price must be greater than zero.");

    expect(() =>
      valueLegAtDay(callLeg, { ...basePoint, volatilityAnnual: -0.01 }, 0.105),
    ).toThrow("Price point volatility must be greater than or equal to zero.");
  });

  it("throws for a negative point day", () => {
    expect(() => valueLegAtDay(callLeg, { ...basePoint, day: -1 }, 0.105)).toThrow(
      "Price point day must be greater than or equal to zero.",
    );
  });
});
