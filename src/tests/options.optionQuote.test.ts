import { describe, expect, it } from "vitest";
import type { OptionContract } from "../options/optionTypes";
import { buildOptionQuote } from "../options/optionQuote";

const contract: OptionContract = {
  id: "simulation-1:account-1:PETR4:call:3400:42",
  code: "PETR4-C-42-3400",
  simulationId: "simulation-1",
  accountId: "account-1",
  underlyingTicker: "PETR4",
  type: "call",
  strike: 34,
  expirationDay: 42,
  source: "automatic",
  exerciseStyle: "european",
  multiplier: 1,
  createdAt: "2026-06-30T12:00:00.000Z",
};

const baseInput = {
  contract,
  day: 12,
  spot: 32,
  volatility: 0.28,
  riskFreeRate: 0.105,
  seed: 17,
} as const;

describe("buildOptionQuote", () => {
  it("builds a repeatable owned quote with a deterministic market variation", () => {
    const first = buildOptionQuote(baseInput);
    const second = buildOptionQuote(baseInput);

    expect(first).toEqual(second);
    expect(first).toEqual({
      id: `${contract.id}:12`,
      contractId: contract.id,
      simulationId: contract.simulationId,
      accountId: contract.accountId,
      day: 12,
      underlyingPrice: 32,
      marketPrice: expect.any(Number),
      theoreticalPrice: 0.41,
      intrinsicValue: 0,
      timeValue: 0.41,
      delta: 0.271733,
      theta: -0.016584,
      volatilityAnnual: 0.28,
      moneyness: "OTM",
    });
    expect(first.marketPrice).not.toBe(first.theoreticalPrice);
  });

  it("retains the one-cent floor and standard deterministic pricing before expiration", () => {
    const deepInTheMoney = buildOptionQuote({
      ...baseInput,
      spot: 50,
      seed: -10,
    });
    const worthlessBeforeExpiration = buildOptionQuote({
      ...baseInput,
      day: contract.expirationDay - 1,
      spot: 20,
    });

    expect(deepInTheMoney.marketPrice).toBeGreaterThanOrEqual(
      deepInTheMoney.intrinsicValue,
    );
    expect(worthlessBeforeExpiration).toMatchObject({
      intrinsicValue: 0,
      marketPrice: 0.01,
    });
  });

  it("rejects a pre-expiry call when spot cannot support the minimum cent tick", () => {
    expect(() =>
      buildOptionQuote({
        ...baseInput,
        spot: 0.005,
      }),
    ).toThrow("No valid cent price exists within European option bounds");
  });

  it("rejects a put when its mathematical upper bound is just below one cent", () => {
    expect(() =>
      buildOptionQuote({
        ...baseInput,
        contract: { ...contract, type: "put", strike: 0.01 },
        spot: 0.005,
        riskFreeRate: 1e-14,
      }),
    ).toThrow("No valid cent price exists within European option bounds");
  });

  it("preserves exact input cents when zero-rate subtraction has floating noise", () => {
    const quote = buildOptionQuote({
      ...baseInput,
      contract: { ...contract, strike: 1 },
      spot: 1.01,
      volatility: 0,
      riskFreeRate: 0,
    });

    expect(1.01 - 1).toBeGreaterThan(0.01);
    expect(quote.marketPrice).toBe(0.01);
  });

  it("uses exact input cents for a call upper bound", () => {
    const quote = buildOptionQuote({
      ...baseInput,
      contract: { ...contract, strike: 0.01 },
      spot: 0.29,
      riskFreeRate: 0.01,
      seed: 1,
    });

    expect(quote.marketPrice).toBeLessThanOrEqual(0.29);
    expect(quote.marketPrice).toBe(0.29);
  });

  it("strictly floors a non-cent call upper input", () => {
    const quote = buildOptionQuote({
      ...baseInput,
      contract: { ...contract, strike: 0.01 },
      spot: 0.295,
      riskFreeRate: 0.01,
      seed: 1,
    });

    expect(quote.marketPrice).toBe(0.29);
  });

  it("uses the discounted European lower bound instead of raw put intrinsic value", () => {
    const highRateContract = { ...contract, type: "put" as const, strike: 100 };
    const day = 12;
    const riskFreeRate = 1;
    const spot = 1;
    const timeYears = (highRateContract.expirationDay - day) / 365;
    const discountedStrike = highRateContract.strike * Math.exp(-riskFreeRate * timeYears);
    const europeanLower = Math.max(0, discountedStrike - spot);
    const quote = buildOptionQuote({
      ...baseInput,
      contract: highRateContract,
      day,
      spot,
      riskFreeRate,
    });

    expect(quote.marketPrice).toBeGreaterThanOrEqual(europeanLower);
    expect(quote.marketPrice).toBeLessThanOrEqual(discountedStrike);
    expect(quote.marketPrice).toBeLessThan(quote.intrinsicValue);
  });

  it.each([
    ["call", 40, 6],
    ["call", 20, 0],
    ["put", 20, 14],
    ["put", 40, 0],
  ] as const)(
    "quotes a terminal %s at intrinsic value with spot %s",
    (type, spot, expectedIntrinsic) => {
      const quote = buildOptionQuote({
        ...baseInput,
        contract: { ...contract, type },
        day: contract.expirationDay,
        spot,
      });

      expect(quote.marketPrice).toBe(expectedIntrinsic);
      expect(quote.intrinsicValue).toBe(expectedIntrinsic);
    },
  );

  it("caps pre-expiry calls at spot and puts at discounted strike", () => {
    const day = contract.expirationDay - 1;
    const riskFreeRate = 0.105;
    const call = buildOptionQuote({
      ...baseInput,
      contract: { ...contract, strike: 0.01, type: "call" },
      day,
      spot: 100,
      riskFreeRate,
      seed: 1,
    });
    const putContract = { ...contract, type: "put" as const, strike: 100 };
    const put = buildOptionQuote({
      ...baseInput,
      contract: putContract,
      day,
      spot: 1,
      riskFreeRate,
      seed: 1,
    });
    const discountedStrike =
      putContract.strike * Math.exp(-riskFreeRate * ((putContract.expirationDay - day) / 365));

    expect(call.marketPrice).toBeLessThanOrEqual(call.underlyingPrice);
    expect(put.marketPrice).toBeLessThanOrEqual(discountedStrike);
  });

  it.each([
    [{ ...baseInput, day: -1 }, "Day"],
    [{ ...baseInput, day: 1.5 }, "Day"],
    [{ ...baseInput, day: 43 }, "Day"],
    [{ ...baseInput, seed: Number.NaN }, "Seed"],
    [{ ...baseInput, seed: 1.5 }, "Seed"],
    [{ ...baseInput, spot: 0 }, "Spot"],
    [{ ...baseInput, volatility: -0.1 }, "Volatility"],
    [{ ...baseInput, contract: { ...contract, simulationId: " " } }, "Simulation"],
    [{ ...baseInput, contract: { ...contract, accountId: "" } }, "Account"],
  ])("rejects invalid quote input %#", (input, expectedMessage) => {
    expect(() => buildOptionQuote(input)).toThrow(expectedMessage);
  });

  it("does not mutate its input or contract", () => {
    const input = { ...baseInput, contract: { ...contract } };
    const snapshot = structuredClone(input);

    buildOptionQuote(input);

    expect(input).toEqual(snapshot);
  });
});
