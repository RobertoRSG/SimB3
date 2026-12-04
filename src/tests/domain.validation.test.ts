import { describe, expect, it } from "vitest";
import { validateLeg } from "../domain/validation";
import type { Leg } from "../domain/types";

const baseOptionLeg: Leg = {
  id: "leg-1",
  assetClass: "call",
  side: "buy",
  quantity: 100,
  entryPrice: 2,
  theoreticalPrice: 2.12,
  manualPriceOverride: null,
  strike: 34,
  expirationDays: 30,
  volatility: 0.28,
};

describe("validateLeg", () => {
  it("accepts a valid option leg", () => {
    expect(validateLeg(baseOptionLeg)).toEqual([]);
  });

  it("requires strike, expiration, and volatility for options", () => {
    const invalid: Leg = {
      ...baseOptionLeg,
      strike: null,
      expirationDays: null,
      volatility: null,
    };

    expect(validateLeg(invalid)).toEqual([
      "Option legs require strike.",
      "Option legs require expirationDays.",
      "Option legs require volatility.",
    ]);
  });

  it("rejects option strikes that are not finite positive numbers", () => {
    expect(validateLeg({ ...baseOptionLeg, strike: 0 })).toEqual([
      "Option strike must be greater than zero.",
    ]);
    expect(validateLeg({ ...baseOptionLeg, strike: -1 })).toEqual([
      "Option strike must be greater than zero.",
    ]);
    expect(validateLeg({ ...baseOptionLeg, strike: Number.NaN })).toEqual([
      "Option strike must be greater than zero.",
    ]);
  });

  it("rejects non-positive quantity and entry price", () => {
    expect(validateLeg({ ...baseOptionLeg, quantity: 0, entryPrice: -1 })).toEqual([
      "Quantity must be greater than zero.",
      "Entry price cannot be negative.",
    ]);
  });
});
