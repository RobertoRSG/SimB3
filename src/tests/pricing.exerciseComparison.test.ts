import { describe, expect, it } from "vitest";
import type { Leg, Portfolio } from "../domain/types";
import {
  compareExerciseAndClose,
  calculateOptionExerciseValue,
} from "../pricing/exerciseComparison";
import { valueLegAtDay } from "../pricing/markToMarket";
import type { PricePoint } from "../simulation/scenarioTypes";

const baseCallLeg: Leg & { assetClass: "call"; strike: number } = {
  id: "call-1",
  assetClass: "call",
  side: "buy",
  quantity: 100,
  entryPrice: 1.2,
  theoreticalPrice: null,
  manualPriceOverride: null,
  strike: 34,
  expirationDays: 30,
  volatility: 0.28,
};

const basePortfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: "simulation-1",
  name: "Carteira teste",
  legs: [baseCallLeg],
  createdAt: "2026-05-08T00:00:00.000Z",
  updatedAt: "2026-05-08T00:00:00.000Z",
};

const expirationPoint: PricePoint = {
  day: 30,
  underlyingPrice: 38,
  volatilityAnnual: 0.28,
};

describe("calculateOptionExerciseValue", () => {
  it("calculates signed intrinsic value for an in-the-money long call", () => {
    expect(calculateOptionExerciseValue(baseCallLeg, expirationPoint)).toBe(400);
  });

  it("calculates zero intrinsic value for an out-of-the-money long put", () => {
    expect(
      calculateOptionExerciseValue(
        { ...baseCallLeg, id: "put-1", assetClass: "put", strike: 34 },
        expirationPoint,
      ),
    ).toBe(0);
  });

  it("uses negative signed intrinsic value for a short option position", () => {
    expect(calculateOptionExerciseValue({ ...baseCallLeg, side: "sell" }, expirationPoint)).toBe(
      -400,
    );
  });
});

describe("compareExerciseAndClose", () => {
  it("returns no rows and zero totals when the portfolio has no options", () => {
    const stockOnlyPortfolio: Portfolio = {
      ...basePortfolio,
      legs: [
        {
          ...baseCallLeg,
          id: "stock-1",
          assetClass: "stock",
          strike: null,
          expirationDays: null,
          volatility: null,
        },
      ],
    };

    expect(compareExerciseAndClose(stockOnlyPortfolio, expirationPoint, 0.105)).toEqual({
      rows: [],
      totals: {
        exerciseValue: 0,
        closeValue: 0,
        difference: 0,
      },
    });
  });

  it("compares exercise value with mark-to-market close value at expiration", () => {
    const result = compareExerciseAndClose(basePortfolio, expirationPoint, 0.105);

    expect(result.rows).toEqual([
      {
        legId: "call-1",
        assetClass: "call",
        side: "buy",
        quantity: 100,
        strike: 34,
        expirationDay: 30,
        exerciseValue: 400,
        closeValue: 400,
        difference: 0,
      },
    ]);
    expect(result.totals).toEqual({
      exerciseValue: 400,
      closeValue: 400,
      difference: 0,
    });
  });

  it("uses mark-to-market close value before expiration", () => {
    const pointBeforeExpiration: PricePoint = {
      day: 10,
      underlyingPrice: 38,
      volatilityAnnual: 0.28,
    };
    const result = compareExerciseAndClose(basePortfolio, pointBeforeExpiration, 0.105);
    const expectedCloseValue = valueLegAtDay(baseCallLeg, pointBeforeExpiration, 0.105);

    expect(result.rows[0]).toMatchObject({
      exerciseValue: 400,
      closeValue: expectedCloseValue,
    });
    expect(result.totals.closeValue).toBe(expectedCloseValue);
    expect(result.totals.difference).toBeCloseTo(expectedCloseValue - 400, 2);
  });
});
