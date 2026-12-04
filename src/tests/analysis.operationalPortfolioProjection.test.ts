import { describe, expect, it } from "vitest";
import { calculateAccountEquity } from "../account/accountValuation";
import type {
  SimulatedAccount,
  SimulatedPosition,
} from "../account/accountTypes";
import {
  projectOperationalPortfolioPath,
  type OperationalPortfolioProjectionInput,
} from "../analysis/operationalPortfolioProjection";
import type { CatalogAsset } from "../catalog/assetCatalog";
import type { OptionContract } from "../options/optionTypes";
import { priceEuropeanOption } from "../pricing/blackScholes";
import type { CorrelatedPricePath } from "../simulation/correlatedPricePaths";

const CREATED_AT = "2026-07-17T12:00:00.000Z";

const PETR4: CatalogAsset = {
  ticker: "PETR4",
  name: "PETR4 sintetica",
  class: "stock",
  sector: "Energia",
  syntheticPrice: 32,
  volatilityAnnual: 0.32,
  driftAnnual: 0.06,
  riskProfile: "aggressive",
};

const VALE3: CatalogAsset = {
  ticker: "VALE3",
  name: "VALE3 sintetica",
  class: "stock",
  sector: "Materiais basicos",
  syntheticPrice: 62,
  volatilityAnnual: 0.34,
  driftAnnual: 0.05,
  riskProfile: "aggressive",
};

function contract(overrides: Partial<OptionContract> = {}): OptionContract {
  return {
    id: "petr-call-30",
    code: "PETR4-C30-D10",
    simulationId: "simulation-1",
    accountId: "account-1",
    underlyingTicker: "PETR4",
    type: "call",
    strike: 30,
    expirationDay: 10,
    source: "automatic",
    exerciseStyle: "european",
    multiplier: 1,
    createdAt: CREATED_AT,
    ...overrides,
  };
}

function spotPosition(
  asset: CatalogAsset,
  overrides: Partial<SimulatedPosition> = {},
): SimulatedPosition {
  return {
    id: `spot-${asset.ticker}`,
    accountId: "account-1",
    ticker: asset.ticker,
    name: asset.name,
    assetClass: asset.class,
    sector: asset.sector,
    quantity: 100,
    averagePrice: asset.syntheticPrice,
    lastPrice: asset.syntheticPrice,
    volatilityAnnual: asset.volatilityAnnual,
    driftAnnual: asset.driftAnnual,
    openedAtDay: 0,
    updatedAtDay: 5,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
    ...overrides,
  };
}

function optionPosition(
  optionContract: OptionContract,
  overrides: Partial<SimulatedPosition> = {},
): SimulatedPosition {
  return {
    id: `position-${optionContract.id}`,
    accountId: "account-1",
    ticker: optionContract.code,
    name: optionContract.code,
    assetClass: optionContract.type,
    sector: "Opcoes",
    quantity: 2,
    averagePrice: 2,
    lastPrice: 2,
    volatilityAnnual: 0.3,
    driftAnnual: 0,
    openedAtDay: 2,
    updatedAtDay: 5,
    optionContractId: optionContract.id,
    underlyingTicker: optionContract.underlyingTicker,
    strike: optionContract.strike,
    expirationDay: optionContract.expirationDay,
    ...overrides,
  };
}

function account(
  positions: SimulatedPosition[],
  overrides: Partial<SimulatedAccount> = {},
): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta operacional",
    initialCapital: 100_000,
    cashBalance: 90_000,
    currentDay: 5,
    positions,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

function path(
  pricesByTicker: Record<string, number[]>,
): CorrelatedPricePath {
  return {
    tickers: Object.keys(pricesByTicker),
    pricesByTicker,
  };
}

function optionProjectionInput({
  optionContract,
  position,
  projectedSpots,
  cashBalance = 1_000,
}: {
  optionContract: OptionContract;
  position: SimulatedPosition;
  projectedSpots: number[];
  cashBalance?: number;
}): OperationalPortfolioProjectionInput {
  return {
    account: account([position], { cashBalance, currentDay: 9 }),
    contracts: [optionContract],
    assets: [PETR4],
    riskFreeRate: 0.1,
    path: path({ PETR4: projectedSpots }),
    durationDays: projectedSpots.length - 1,
    pathId: 7,
  };
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

describe("projectOperationalPortfolioPath", () => {
  it("projects a mixed operational portfolio and preserves the source account", () => {
    const call = contract();
    const put = contract({
      id: "vale-put-60",
      code: "VALE3-P60-D10",
      underlyingTicker: "VALE3",
      type: "put",
      strike: 60,
    });
    const sourceAccount = account([
      spotPosition(PETR4),
      spotPosition(VALE3, { quantity: 50 }),
      optionPosition(call, { quantity: 3 }),
      optionPosition(put, { quantity: -2 }),
    ]);
    const originalAccount = structuredClone(sourceAccount);
    const durationDays = 2;
    const input: OperationalPortfolioProjectionInput = {
      account: sourceAccount,
      contracts: [call, put],
      assets: [PETR4, VALE3],
      riskFreeRate: 0.1,
      path: path({
        PETR4: [32, 33, 34],
        VALE3: [62, 61, 63],
      }),
      durationDays,
      pathId: 11,
    };

    const result = projectOperationalPortfolioPath(input);
    const callDay1 = roundMoney(
      priceEuropeanOption({
        type: "call",
        spot: 33,
        strike: 30,
        daysToExpiration: 4,
        volatility: PETR4.volatilityAnnual,
        riskFreeRate: input.riskFreeRate,
      }),
    );
    const putDay1 = roundMoney(
      priceEuropeanOption({
        type: "put",
        spot: 61,
        strike: 60,
        daysToExpiration: 4,
        volatility: VALE3.volatilityAnnual,
        riskFreeRate: input.riskFreeRate,
      }),
    );
    const callDay2 = roundMoney(
      priceEuropeanOption({
        type: "call",
        spot: 34,
        strike: 30,
        daysToExpiration: 3,
        volatility: PETR4.volatilityAnnual,
        riskFreeRate: input.riskFreeRate,
      }),
    );
    const putDay2 = roundMoney(
      priceEuropeanOption({
        type: "put",
        spot: 63,
        strike: 60,
        daysToExpiration: 3,
        volatility: VALE3.volatilityAnnual,
        riskFreeRate: input.riskFreeRate,
      }),
    );
    const expectedDay1 = roundMoney(
      90_000 + 100 * 33 + 50 * 61 + 3 * callDay1 - 2 * putDay1,
    );
    const expectedWithoutShortPutDay2 = roundMoney(
      90_000 + 100 * 34 + 50 * 63 + 3 * callDay2,
    );
    const expectedDay2 = roundMoney(
      expectedWithoutShortPutDay2 - 2 * putDay2,
    );

    expect(result.equityByDay).toHaveLength(durationDays + 1);
    expect(result.equityByDay[0]).toBe(calculateAccountEquity(sourceAccount));
    expect(result.equityByDay[1]).toBe(expectedDay1);
    expect(result.equityByDay[2]).toBe(expectedDay2);
    expect(result.equityByDay[2]).toBeLessThan(expectedWithoutShortPutDay2);
    expect(result.finalEquity).toBe(
      result.equityByDay[result.equityByDay.length - 1],
    );
    expect(result.minimumEquity).toBe(Math.min(...result.equityByDay));
    expect(sourceAccount).toEqual(originalAccount);
  });

  it("rejects missing contracts and catalog assets before projection", () => {
    const call = contract();
    const sourceAccount = account([
      spotPosition(PETR4),
      optionPosition(call),
    ]);
    const input: OperationalPortfolioProjectionInput = {
      account: sourceAccount,
      contracts: [call],
      assets: [PETR4, VALE3],
      riskFreeRate: 0.1,
      path: path({ PETR4: [32, 33] }),
      durationDays: 1,
      pathId: 12,
    };

    expect(() =>
      projectOperationalPortfolioPath({
        ...input,
        contracts: [],
      }),
    ).toThrow("references missing contract");

    expect(() =>
      projectOperationalPortfolioPath({
        ...input,
        assets: input.assets.filter((asset) => asset.ticker !== "PETR4"),
      }),
    ).toThrow("Missing catalog asset for PETR4");
  });

  it("rejects contract ownership and position metadata mismatches", () => {
    const call = contract();
    const baseInput: OperationalPortfolioProjectionInput = {
      account: account([optionPosition(call)]),
      contracts: [call],
      assets: [PETR4],
      riskFreeRate: 0.1,
      path: path({ PETR4: [32, 33] }),
      durationDays: 1,
      pathId: 13,
    };

    expect(() =>
      projectOperationalPortfolioPath({
        ...baseInput,
        contracts: [{ ...call, accountId: "other-account" }],
      }),
    ).toThrow(/belong|account|identity/i);

    expect(() =>
      projectOperationalPortfolioPath({
        ...baseInput,
        account: account([optionPosition(call, { strike: 31 })]),
      }),
    ).toThrow(/metadata.*match|match.*metadata/i);
  });

  it("keeps the delivered stock exposure after a long ITM call expires", () => {
    const call = contract();
    const input = optionProjectionInput({
      optionContract: call,
      position: optionPosition(call, { quantity: 2 }),
      projectedSpots: [32, 32, 35],
    });

    const result = projectOperationalPortfolioPath(input);

    expect(result.equityByDay[1]).toBe(1_004);
    expect(result.equityByDay[2]).toBe(1_010);
  });

  it("keeps the delivered stock exposure after a short ITM put expires", () => {
    const put = contract({
      id: "petr-put-30",
      code: "PETR4-P30-D10",
      type: "put",
    });
    const input = optionProjectionInput({
      optionContract: put,
      position: optionPosition(put, { quantity: -2 }),
      projectedSpots: [32, 28, 25],
    });

    const result = projectOperationalPortfolioPath(input);

    expect(result.equityByDay[1]).toBe(996);
    expect(result.equityByDay[2]).toBe(990);
  });

  it("removes an OTM call so a later spot rally creates no exposure", () => {
    const call = contract();
    const input = optionProjectionInput({
      optionContract: call,
      position: optionPosition(call, { quantity: 2 }),
      projectedSpots: [32, 29, 35],
    });

    const result = projectOperationalPortfolioPath(input);

    expect(result.equityByDay[1]).toBe(1_000);
    expect(result.equityByDay[2]).toBe(1_000);
  });

  it("marks an unexpired option with the European Black-Scholes price", () => {
    const call = contract({ expirationDay: 20 });
    const input = optionProjectionInput({
      optionContract: call,
      position: optionPosition(call, { quantity: 2, expirationDay: 20 }),
      projectedSpots: [32, 33],
    });
    const expectedOptionPrice = priceEuropeanOption({
      type: "call",
      spot: 33,
      strike: 30,
      daysToExpiration: 10,
      volatility: PETR4.volatilityAnnual,
      riskFreeRate: input.riskFreeRate,
    });

    const result = projectOperationalPortfolioPath(input);

    expect(result.finalEquity).toBe(
      input.account.cashBalance +
        2 * roundMoney(expectedOptionPrice),
    );
  });

  it("marks an unexpired short put with negative Black-Scholes exposure", () => {
    const put = contract({
      id: "petr-put-30-d20",
      code: "PETR4-P30-D20",
      type: "put",
      expirationDay: 20,
    });
    const input = optionProjectionInput({
      optionContract: put,
      position: optionPosition(put, {
        quantity: -2,
        expirationDay: 20,
      }),
      projectedSpots: [32, 28],
    });
    const expectedPutPrice = roundMoney(
      priceEuropeanOption({
        type: "put",
        spot: 28,
        strike: 30,
        daysToExpiration: 10,
        volatility: PETR4.volatilityAnnual,
        riskFreeRate: input.riskFreeRate,
      }),
    );

    const result = projectOperationalPortfolioPath(input);

    expect(result.finalEquity).toBe(
      roundMoney(input.account.cashBalance - 2 * expectedPutPrice),
    );
    expect(result.finalEquity).toBeLessThan(input.account.cashBalance);
  });

  it("uses customized underlying volatility and revision rate for an open option projection", () => {
    const openCall = contract({ expirationDay: 30 });
    const baseInput = optionProjectionInput({
      optionContract: openCall,
      position: optionPosition(openCall),
      projectedSpots: [32, 32, 32],
    });
    const customizedInput: OperationalPortfolioProjectionInput = {
      ...baseInput,
      assets: [{ ...PETR4, volatilityAnnual: 0.58, driftAnnual: -0.04 }],
      riskFreeRate: 0.037,
    };

    expect(projectOperationalPortfolioPath(customizedInput).equityByDay).not.toEqual(
      projectOperationalPortfolioPath(baseInput).equityByDay,
    );
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, 0, -1])(
    "rejects invalid projected price %s",
    (invalidPrice) => {
      const input: OperationalPortfolioProjectionInput = {
        account: account([spotPosition(PETR4)]),
        contracts: [],
        assets: [PETR4],
        riskFreeRate: 0.1,
        path: path({ PETR4: [32, invalidPrice] }),
        durationDays: 1,
        pathId: 14,
      };

      expect(() => projectOperationalPortfolioPath(input)).toThrow(
        "must be finite and positive",
      );
    },
  );

  it("rejects a path shorter than the projection duration", () => {
    const input: OperationalPortfolioProjectionInput = {
      account: account([spotPosition(PETR4)]),
      contracts: [],
      assets: [PETR4],
      riskFreeRate: 0.1,
      path: path({ PETR4: [32, 33] }),
      durationDays: 2,
      pathId: 15,
    };

    expect(() => projectOperationalPortfolioPath(input)).toThrow(
      "must cover 3 days",
    );
  });

  it("rejects a non-finite initial account equity", () => {
    const input: OperationalPortfolioProjectionInput = {
      account: account([], { cashBalance: Number.POSITIVE_INFINITY }),
      contracts: [],
      assets: [PETR4],
      riskFreeRate: 0.1,
      path: path({ PETR4: [32, 33] }),
      durationDays: 1,
      pathId: 16,
    };

    expect(() => projectOperationalPortfolioPath(input)).toThrow(
      "Initial projected equity must be finite",
    );
  });
});
