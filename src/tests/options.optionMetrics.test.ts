import { describe, expect, it } from "vitest";
import { calculateOptionMetrics } from "../options/optionMetrics";

const baseInput = {
  spot: 32,
  strike: 34,
  daysToExpiration: 30,
  volatility: 0.28,
  riskFreeRate: 0.105,
} as const;

describe("calculateOptionMetrics", () => {
  it("calculates call intrinsic value, time value, delta, and daily theta", () => {
    const metrics = calculateOptionMetrics({ type: "call", ...baseInput });

    expect(metrics).toEqual({
      theoreticalPrice: 0.41,
      intrinsicValue: 0,
      timeValue: 0.41,
      delta: 0.271733,
      theta: -0.016584,
      moneyness: "OTM",
    });
  });

  it("classifies puts using the option direction and the ATM tolerance", () => {
    expect(calculateOptionMetrics({ type: "put", ...baseInput }).moneyness).toBe("ITM");
    expect(
      calculateOptionMetrics({
        type: "put",
        ...baseInput,
        spot: 33.84,
      }).moneyness,
    ).toBe("ATM");
    expect(
      calculateOptionMetrics({
        type: "put",
        ...baseInput,
        spot: 35,
      }).moneyness,
    ).toBe("OTM");
  });

  it.each([
    ["call", 40, 34, 6, 1, "ITM"],
    ["call", 30, 34, 0, 0, "OTM"],
    ["call", 34, 34, 0, 0.5, "ATM"],
    ["put", 30, 34, 4, -1, "ITM"],
    ["put", 40, 34, 0, 0, "OTM"],
    ["put", 34, 34, 0, -0.5, "ATM"],
  ] as const)(
    "returns terminal metrics for a %s with spot %s",
    (type, spot, strike, expectedIntrinsic, expectedDelta, expectedMoneyness) => {
      expect(
        calculateOptionMetrics({
          type,
          spot,
          strike,
          daysToExpiration: 0,
          volatility: 0.28,
          riskFreeRate: 0.105,
        }),
      ).toEqual({
        theoreticalPrice: expectedIntrinsic,
        intrinsicValue: expectedIntrinsic,
        timeValue: 0,
        delta: expectedDelta,
        theta: 0,
        moneyness: expectedMoneyness,
      });
    },
  );

  it("uses strict strike comparison for terminal delta despite fuzzy ATM display", () => {
    expect(
      calculateOptionMetrics({
        type: "call",
        spot: 33.84,
        strike: 34,
        daysToExpiration: 0,
        volatility: 0.28,
        riskFreeRate: 0.105,
      }),
    ).toMatchObject({ delta: 0, moneyness: "ATM" });
  });

  it("returns finite stable values when volatility is zero", () => {
    const metrics = calculateOptionMetrics({
      type: "call",
      spot: 100,
      strike: 105,
      daysToExpiration: 365,
      volatility: 0,
      riskFreeRate: 0.05,
    });

    expect(metrics).toEqual({
      theoreticalPrice: 0.12,
      intrinsicValue: 0,
      timeValue: 0.12,
      delta: 1,
      theta: -0.013682,
      moneyness: "OTM",
    });
    expect(
      Object.values(metrics).every(
        (value) => typeof value === "string" || Number.isFinite(value),
      ),
    ).toBe(true);
  });

  it("uses half-delta and half-carry theta at the zero-volatility boundary", () => {
    const riskFreeRate = 0.05;
    const strike = 100;
    const spot = strike * Math.exp(-riskFreeRate);
    const common = {
      spot,
      strike,
      daysToExpiration: 365,
      volatility: 0,
      riskFreeRate,
    };

    expect(calculateOptionMetrics({ type: "call", ...common })).toMatchObject({
      delta: 0.5,
      theta: -0.006515,
    });
    expect(calculateOptionMetrics({ type: "put", ...common })).toMatchObject({
      delta: -0.5,
      theta: 0.006515,
    });
  });

  it("rounds negative and positive half increments symmetrically", () => {
    const riskFreeRate = 0.000003650013322572941;
    const strike = 100;
    const spot = strike * Math.exp(-riskFreeRate);
    const common = {
      spot,
      strike,
      daysToExpiration: 365,
      volatility: 0,
      riskFreeRate,
    };

    expect(calculateOptionMetrics({ type: "call", ...common }).theta).toBe(-0.000001);
    expect(calculateOptionMetrics({ type: "put", ...common }).theta).toBe(0.000001);
  });

  it("returns finite zero-volatility put metrics away from the boundary", () => {
    const metrics = calculateOptionMetrics({
      type: "put",
      spot: 90,
      strike: 100,
      daysToExpiration: 365,
      volatility: 0,
      riskFreeRate: 0.05,
    });

    expect(metrics).toEqual({
      theoreticalPrice: 5.12,
      intrinsicValue: 10,
      timeValue: 0,
      delta: -1,
      theta: 0.013031,
      moneyness: "ITM",
    });
    expect(
      Object.values(metrics).every(
        (value) => typeof value === "string" || Number.isFinite(value),
      ),
    ).toBe(true);
  });

  it("validates terminal inputs before returning boundary metrics", () => {
    expect(() =>
      calculateOptionMetrics({
        type: "call",
        spot: 32,
        strike: 34,
        daysToExpiration: 0,
        volatility: -0.1,
        riskFreeRate: 0.105,
      }),
    ).toThrow("Volatility must be a finite non-negative number.");
    expect(() =>
      calculateOptionMetrics({
        type: "put",
        spot: Number.NaN,
        strike: 34,
        daysToExpiration: 0,
        volatility: 0.28,
        riskFreeRate: Number.POSITIVE_INFINITY,
      }),
    ).toThrow("Spot and strike must be finite numbers greater than zero.");
  });

  it("does not mutate its input", () => {
    const input = { type: "put" as const, ...baseInput };
    const snapshot = { ...input };

    calculateOptionMetrics(input);

    expect(input).toEqual(snapshot);
  });
});
