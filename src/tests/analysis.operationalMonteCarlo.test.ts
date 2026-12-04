import { describe, expect, it } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import {
  buildOperationalMonteCarloDefaults,
  buildOperationalMonteCarloFingerprint,
  runOperationalMonteCarlo,
  runOperationalMonteCarloPath,
  validateOperationalMonteCarloInput,
  type OperationalMonteCarloInput,
} from "../analysis/operationalMonteCarlo";
import type { CatalogAsset } from "../catalog/assetCatalog";
import type { OptionContract } from "../options/optionTypes";
import {
  hasV2OperationalAnalysisPendingOrders,
  prepareV2OperationalAnalysis,
} from "../App";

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

const ITUB4: CatalogAsset = {
  ticker: "ITUB4",
  name: "ITUB4 sintetica",
  class: "stock",
  sector: "Financeiro",
  syntheticPrice: 34,
  volatilityAnnual: 0.24,
  driftAnnual: 0.055,
  riskProfile: "moderate",
};

function call(overrides: Partial<OptionContract> = {}): OptionContract {
  return {
    id: "petr-call-30",
    code: "PETR4-C30-D70",
    simulationId: "simulation-1",
    accountId: "account-1",
    underlyingTicker: "PETR4",
    type: "call",
    strike: 30,
    expirationDay: 70,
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
    id: `position-${asset.ticker}`,
    accountId: "account-1",
    ticker: asset.ticker,
    name: asset.name,
    assetClass: asset.class,
    sector: asset.sector,
    quantity: asset.ticker === "VALE3" ? 50 : 100,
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
  contract: OptionContract,
  overrides: Partial<SimulatedPosition> = {},
): SimulatedPosition {
  return {
    id: `position-${contract.id}`,
    accountId: "account-1",
    ticker: contract.code,
    name: contract.code,
    assetClass: contract.type,
    sector: "Opcoes",
    quantity: 2,
    averagePrice: 2,
    lastPrice: 2,
    volatilityAnnual: PETR4.volatilityAnnual,
    driftAnnual: 0,
    openedAtDay: 1,
    updatedAtDay: 5,
    optionContractId: contract.id,
    underlyingTicker: contract.underlyingTicker,
    strike: contract.strike,
    expirationDay: contract.expirationDay,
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
    name: "Carteira operacional",
    initialCapital: 100_000,
    cashBalance: 93_696,
    currentDay: 5,
    positions,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

function input(overrides: Partial<OperationalMonteCarloInput> = {}): OperationalMonteCarloInput {
  const petrCall = call();
  return {
    account: account([
      spotPosition(PETR4),
      spotPosition(VALE3),
      optionPosition(petrCall),
    ]),
    contracts: [petrCall],
    assets: [PETR4, VALE3],
    initialPrices: { PETR4: 32, VALE3: 62 },
    riskFreeRate: 0.105,
    parameters: { simulationCount: 500, seed: 77, durationDays: 30 },
    ...overrides,
  };
}

describe("operational Monte Carlo", () => {
  it("uses the approved defaults", () => {
    expect(buildOperationalMonteCarloDefaults()).toEqual({
      simulationCount: 1000,
      seed: 42,
      durationDays: 30,
    });
  });

  it("projects the complete held portfolio deterministically without mutating it", () => {
    const source = input();
    const originalInput = structuredClone(source);

    const first = runOperationalMonteCarlo(source);
    const second = runOperationalMonteCarlo(source);

    expect(first).toEqual(second);
    expect(first.parameters).toEqual(source.parameters);
    expect(first.baseDay).toBe(5);
    expect(first.summary.simulationCount).toBe(500);
    expect(first.summary.bands.map((band) => band.lossPercent)).toEqual([
      0.05,
      0.1,
      0.2,
    ]);
    expect(source).toEqual(originalInput);
  });

  it("changes fingerprints and results when the active revision changes risk assumptions", () => {
    const baselineInput = input();
    const customizedInput = input({
      assets: baselineInput.assets.map((asset) =>
        asset.ticker === "PETR4"
          ? { ...asset, volatilityAnnual: 0.58, driftAnnual: -0.04 }
          : { ...asset, volatilityAnnual: 0.49, driftAnnual: 0.11 },
      ),
      riskFreeRate: 0.037,
    });

    expect(buildOperationalMonteCarloFingerprint(customizedInput)).not.toBe(
      buildOperationalMonteCarloFingerprint(baselineInput),
    );
    expect(runOperationalMonteCarlo(customizedInput)).not.toEqual(
      runOperationalMonteCarlo(baselineInput),
    );
  });

  it("prepares the worker with materialized revision values and keeps pending orders excluded", () => {
    const source = input();
    const customizedAssets = source.assets.map((asset) =>
      asset.ticker === "PETR4"
        ? { ...asset, volatilityAnnual: 0.58, driftAnnual: -0.04 }
        : { ...asset },
    );
    const preparation = prepareV2OperationalAnalysis({
      account: source.account,
      optionContracts: [...source.contracts],
      confirmedMarketCandles: [],
      assets: customizedAssets,
      riskFreeRate: 0.037,
      assumptionRevisionId: "revision-customized",
      parameters: source.parameters,
    });
    const pendingOrder = createPendingLimitOrder({
      id: "pending-risk",
      simulationId: source.account.simulationId,
      accountId: source.account.id,
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 1,
      limitPrice: 20,
      currentDay: source.account.currentDay,
      createdAt: CREATED_AT,
    });

    expect(preparation.panelInput.assets.find((asset) => asset.ticker === "PETR4"))
      .toMatchObject({ volatilityAnnual: 0.58, driftAnnual: -0.04 });
    expect(preparation.panelInput.riskFreeRate).toBe(0.037);
    expect(preparation.fingerprint).toMatch(/^revision-customized:/);
    expect(preparation.workerInput).not.toHaveProperty("pendingOrders");
    expect(hasV2OperationalAnalysisPendingOrders(source.account, [pendingOrder])).toBe(true);
  });

  it("changes the risk result when a held secondary asset or option is removed with equity preserved", () => {
    const complete = input();
    const withoutVale = input({
      account: account([spotPosition(PETR4), optionPosition(call())], {
        cashBalance: 96_796,
      }),
      assets: [PETR4],
      initialPrices: { PETR4: 32 },
    });
    const withoutCall = input({
      account: account([spotPosition(PETR4), spotPosition(VALE3)], {
        cashBalance: 93_700,
      }),
      contracts: [],
    });

    const completeResult = runOperationalMonteCarlo(complete);

    expect(completeResult.currentEquity).toBe(100_000);
    expect(runOperationalMonteCarlo(withoutVale).currentEquity).toBe(100_000);
    expect(runOperationalMonteCarlo(withoutCall).currentEquity).toBe(100_000);
    expect(completeResult.summary).not.toEqual(runOperationalMonteCarlo(withoutVale).summary);
    expect(completeResult.summary).not.toEqual(runOperationalMonteCarlo(withoutCall).summary);
  });

  it("preserves the intrinsic value of an ITM call through physical delivery inside the horizon", () => {
    const stablePetr4 = { ...PETR4, volatilityAnnual: 0, driftAnnual: 0 };
    const expiringCall = call({ expirationDay: 6 });
    const source = input({
      account: account(
        [
          spotPosition(stablePetr4),
          optionPosition(expiringCall, { quantity: 2, lastPrice: 2 }),
        ],
        { cashBalance: 96_796 },
      ),
      contracts: [expiringCall],
      assets: [stablePetr4],
      initialPrices: { PETR4: 32 },
    });
    const originalInput = structuredClone(source);

    const result = runOperationalMonteCarloPath(source, 0);

    expect(result.equityByDay.slice(0, 3)).toEqual([100_000, 100_000, 100_000]);
    expect(source).toEqual(originalInput);
  });

  it.each([
    [{ simulationCount: 499 }, "simulation count"],
    [{ simulationCount: 501 }, "simulation count"],
    [{ durationDays: 31 }, "duration"],
    [{ seed: 1.5 }, "seed"],
  ])("rejects unsupported operational parameters %#", (parameterChanges, message) => {
    const source = input({
      parameters: { ...input().parameters, ...parameterChanges },
    });

    expect(() => validateOperationalMonteCarloInput(source)).toThrow(
      new RegExp(message, "i"),
    );
  });

  it("rejects an invalid rate, cash-only account, missing contract, position asset, or initial price", () => {
    const source = input();
    const optionOnly = account([optionPosition(call())]);

    expect(() =>
      validateOperationalMonteCarloInput({ ...source, riskFreeRate: Number.NaN }),
    ).toThrow(/risk-free rate/i);
    expect(() =>
      validateOperationalMonteCarloInput({
        ...source,
        account: account([], { cashBalance: 100_000 }),
      }),
    ).toThrow(/position/i);
    expect(() =>
      validateOperationalMonteCarloInput({ ...source, contracts: [] }),
    ).toThrow(/missing contract/i);
    expect(() =>
      validateOperationalMonteCarloInput({
        ...source,
        account: optionOnly,
        assets: [VALE3],
      }),
    ).toThrow(/missing catalog asset/i);
    expect(() =>
      validateOperationalMonteCarloInput({
        ...source,
        initialPrices: { VALE3: 62 },
      }),
    ).toThrow(/initial price.*PETR4/i);
    expect(() =>
      validateOperationalMonteCarloInput({
        ...source,
        initialPrices: { PETR4: Number.POSITIVE_INFINITY, VALE3: 62 },
      }),
    ).toThrow(/initial price.*PETR4/i);
  });

  it("builds a canonical fingerprint from the held portfolio and effective inputs", () => {
    const heldCall = call();
    const unusedCall = call({
      id: "unused-call",
      code: "PETR4-C35-D70",
      strike: 35,
    });
    const source = input({
      contracts: [unusedCall, heldCall],
      assets: [ITUB4, VALE3, PETR4],
      initialPrices: { ITUB4: 34, VALE3: 62, PETR4: 32 },
    });
    const baseline = buildOperationalMonteCarloFingerprint(source);

    expect(
      buildOperationalMonteCarloFingerprint({
        ...source,
        contracts: [heldCall, unusedCall],
        assets: [PETR4, ITUB4, VALE3],
      }),
    ).toBe(baseline);
    expect(
      buildOperationalMonteCarloFingerprint({
        ...source,
        contracts: [heldCall],
        assets: [PETR4, VALE3],
        initialPrices: { PETR4: 32, VALE3: 62 },
      }),
    ).toBe(baseline);
    expect(
      buildOperationalMonteCarloFingerprint({
        ...source,
        account: { ...source.account, currentDay: 6 },
      }),
    ).not.toBe(baseline);
    expect(
      buildOperationalMonteCarloFingerprint({
        ...source,
        account: {
          ...source.account,
          positions: source.account.positions.map((position) =>
            position.id === "position-VALE3"
              ? { ...position, quantity: 51 }
              : position,
          ),
        },
      }),
    ).not.toBe(baseline);
    expect(
      buildOperationalMonteCarloFingerprint({
        ...source,
        contracts: [{ ...heldCall, strike: 31 }, unusedCall],
      }),
    ).not.toBe(baseline);
    expect(
      buildOperationalMonteCarloFingerprint({
        ...source,
        parameters: { ...source.parameters, seed: 78 },
      }),
    ).not.toBe(baseline);
  });

  it("uses a fixed-field FNV-1a canonical fingerprint", () => {
    const asset: CatalogAsset = {
      ...PETR4,
      ticker: "AAA",
      syntheticPrice: 10,
      volatilityAnnual: 0,
      driftAnnual: 0,
    };
    const vector = input({
      account: account([spotPosition(asset, { quantity: 1, lastPrice: 10 })], {
        initialCapital: 100,
        cashBalance: 90,
        currentDay: 0,
      }),
      contracts: [],
      assets: [asset],
      initialPrices: { AAA: 10 },
      riskFreeRate: 0,
      parameters: { simulationCount: 500, seed: 1, durationDays: 30 },
    });

    expect(buildOperationalMonteCarloFingerprint(vector)).toBe("a3c1bc56");
  });

  it("ignores parameter key order, position order, and irrelevant metadata in the fingerprint", () => {
    const source = input();
    const baseline = buildOperationalMonteCarloFingerprint(source);
    const reorderedParameters = {
      durationDays: source.parameters.durationDays,
      seed: source.parameters.seed,
      simulationCount: source.parameters.simulationCount,
      ignored: "not-a-parameter",
    } as unknown as OperationalMonteCarloInput["parameters"];

    expect(
      buildOperationalMonteCarloFingerprint({
        ...source,
        parameters: reorderedParameters,
        account: {
          ...source.account,
          id: "renamed-account",
          simulationId: "renamed-simulation",
          name: "Nome sem efeito",
          createdAt: "2030-01-01T00:00:00.000Z",
          updatedAt: "2030-01-02T00:00:00.000Z",
          positions: [...source.account.positions]
            .reverse()
            .map((position) => ({
              ...position,
              id: `other-${position.id}`,
              accountId: "renamed-account",
              name: "Metadado sem efeito",
              sector: "Outro",
              averagePrice: 999,
              volatilityAnnual: 0.99,
              driftAnnual: 0.99,
              openedAtDay: 99,
              updatedAtDay: 99,
              optionContractId: position.optionContractId
                ? `other-${position.optionContractId}`
                : null,
            })),
        },
        contracts: source.contracts.map((contract) => ({
          ...contract,
          id: `other-${contract.id}`,
          accountId: "renamed-account",
          simulationId: "renamed-simulation",
          code: "CODIGO-SEM-EFEITO",
          source: "manual",
          createdAt: "2030-01-03T00:00:00.000Z",
        })),
        assets: source.assets.map((asset) => ({
          ...asset,
          name: "Ativo sem efeito",
          sector: "Outro",
          syntheticPrice: 999,
          riskProfile: "conservative",
        })),
      }),
    ).toBe(baseline);
  });
});
