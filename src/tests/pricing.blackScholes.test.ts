import { describe, expect, it } from "vitest";
import {
  calculateBlackScholesTerms,
  intrinsicValue,
  priceEuropeanOption,
} from "../pricing/blackScholes";

describe("priceEuropeanOption", () => {
  it("prices a European call", () => {
    const price = priceEuropeanOption({
      type: "call",
      spot: 32,
      strike: 34,
      daysToExpiration: 30,
      volatility: 0.28,
      riskFreeRate: 0.105,
    });

    expect(price).toBeCloseTo(0.41, 2);
  });

  it("prices a European put", () => {
    const price = priceEuropeanOption({
      type: "put",
      spot: 32,
      strike: 34,
      daysToExpiration: 30,
      volatility: 0.28,
      riskFreeRate: 0.105,
    });

    expect(price).toBeCloseTo(2.12, 2);
  });

  it("returns intrinsic value at expiration", () => {
    expect(
      priceEuropeanOption({
        type: "call",
        spot: 40,
        strike: 34,
        daysToExpiration: 0,
        volatility: 0.28,
        riskFreeRate: 0.105,
      }),
    ).toBe(6);
  });

  it("prices a zero-volatility positive-time call using the discounted strike", () => {
    expect(
      priceEuropeanOption({
        type: "call",
        spot: 100,
        strike: 105,
        daysToExpiration: 365,
        volatility: 0,
        riskFreeRate: 0.05,
      }),
    ).toBeCloseTo(0.1209, 4);
  });

  it("prices a zero-volatility positive-time put using the discounted strike", () => {
    expect(
      priceEuropeanOption({
        type: "put",
        spot: 100,
        strike: 105,
        daysToExpiration: 365,
        volatility: 0,
        riskFreeRate: 0.05,
      }),
    ).toBe(0);
  });

  it("rejects non-positive or non-finite spot and strike", () => {
    expect(() =>
      priceEuropeanOption({
        type: "call",
        spot: 0,
        strike: 34,
        daysToExpiration: 30,
        volatility: 0.28,
        riskFreeRate: 0.105,
      }),
    ).toThrow("Spot and strike must be finite numbers greater than zero.");
    expect(() =>
      priceEuropeanOption({
        type: "call",
        spot: Number.NaN,
        strike: 34,
        daysToExpiration: 30,
        volatility: 0.28,
        riskFreeRate: 0.105,
      }),
    ).toThrow("Spot and strike must be finite numbers greater than zero.");
    expect(() =>
      priceEuropeanOption({
        type: "call",
        spot: 32,
        strike: Number.POSITIVE_INFINITY,
        daysToExpiration: 30,
        volatility: 0.28,
        riskFreeRate: 0.105,
      }),
    ).toThrow("Spot and strike must be finite numbers greater than zero.");
  });

  it("rejects non-finite time, volatility, and rates plus negative volatility", () => {
    const validInput = {
      type: "call" as const,
      spot: 32,
      strike: 34,
      daysToExpiration: 30,
      volatility: 0.28,
      riskFreeRate: 0.105,
    };

    expect(() =>
      priceEuropeanOption({ ...validInput, daysToExpiration: Number.NaN }),
    ).toThrow("Days to expiration must be finite.");
    expect(() =>
      priceEuropeanOption({ ...validInput, volatility: Number.POSITIVE_INFINITY }),
    ).toThrow("Volatility must be a finite non-negative number.");
    expect(() => priceEuropeanOption({ ...validInput, volatility: -0.01 })).toThrow(
      "Volatility must be a finite non-negative number.",
    );
    expect(() =>
      priceEuropeanOption({ ...validInput, riskFreeRate: Number.NEGATIVE_INFINITY }),
    ).toThrow("Risk-free rate must be finite.");
  });

  it("applies the same validation before calculating Black-Scholes terms", () => {
    expect(() =>
      calculateBlackScholesTerms({
        type: "put",
        spot: 32,
        strike: 34,
        daysToExpiration: 30,
        volatility: -0.1,
        riskFreeRate: 0.105,
      }),
    ).toThrow("Volatility must be a finite non-negative number.");
  });
});

describe("intrinsicValue", () => {
  it("calculates call and put intrinsic values", () => {
    expect(intrinsicValue("call", 40, 34)).toBe(6);
    expect(intrinsicValue("call", 30, 34)).toBe(0);
    expect(intrinsicValue("put", 30, 34)).toBe(4);
    expect(intrinsicValue("put", 40, 34)).toBe(0);
  });
});
