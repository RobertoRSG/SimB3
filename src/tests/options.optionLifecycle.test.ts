import { describe, expect, it, vi } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import type { CatalogAsset } from "../catalog/assetCatalog";
import {
  repriceOptionPositions,
  settleExpiredOptions,
} from "../options/optionLifecycle";
import type { OptionContract, OptionQuote } from "../options/optionTypes";

const CREATED_AT = "2026-06-30T18:00:00.000Z";

function account(positions: SimulatedPosition[] = [], overrides: Partial<SimulatedAccount> = {}): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta",
    initialCapital: 1_000,
    cashBalance: 1_000,
    currentDay: 5,
    positions,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

function contract(overrides: Partial<OptionContract> = {}): OptionContract {
  return {
    id: "call-30",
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

function optionPosition(overrides: Partial<SimulatedPosition> = {}): SimulatedPosition {
  const c = contract();
  return {
    id: "option-position",
    accountId: "account-1",
    ticker: c.code,
    name: c.code,
    assetClass: c.type,
    sector: "Opções",
    quantity: 2,
    averagePrice: 2,
    lastPrice: 2,
    volatilityAnnual: 0.3,
    driftAnnual: 0,
    openedAtDay: 2,
    updatedAtDay: 5,
    optionContractId: c.id,
    underlyingTicker: c.underlyingTicker,
    strike: c.strike,
    expirationDay: c.expirationDay,
    ...overrides,
  };
}

function spotPosition(overrides: Partial<SimulatedPosition> = {}): SimulatedPosition {
  return {
    id: "spot-position",
    accountId: "account-1",
    ticker: "PETR4",
    name: "PETR4 sintetica",
    assetClass: "stock",
    sector: "Energia",
    quantity: 10,
    averagePrice: 20,
    lastPrice: 32,
    volatilityAnnual: 0.32,
    driftAnnual: 0.06,
    openedAtDay: 1,
    updatedAtDay: 5,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
    ...overrides,
  };
}

function quote(overrides: Partial<OptionQuote> = {}): OptionQuote {
  return {
    id: "quote-1",
    contractId: "call-30",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 6,
    underlyingPrice: 32,
    marketPrice: 3.25,
    theoreticalPrice: 3.1,
    intrinsicValue: 2,
    timeValue: 1.25,
    delta: 0.7,
    theta: -0.02,
    volatilityAnnual: 0.35,
    moneyness: "ITM",
    ...overrides,
  };
}

const asset: CatalogAsset = {
  ticker: "PETR4",
  name: "PETR4 sintetica",
  class: "stock",
  sector: "Energia",
  syntheticPrice: 32,
  volatilityAnnual: 0.32,
  driftAnnual: 0.06,
  riskProfile: "aggressive",
};

function settle(inputAccount: SimulatedAccount, inputContract = contract(), spot = 32) {
  let sequence = 0;
  return settleExpiredOptions({
    account: inputAccount,
    contracts: [inputContract],
    underlyingPrices: { PETR4: spot },
    underlyingAssets: [asset],
    day: 10,
    createdAt: CREATED_AT,
    idFactory: (prefix) => `${prefix}-${++sequence}`,
  });
}

describe("repriceOptionPositions", () => {
  it("reprices long and short options without changing quantity or average and leaves spot unchanged", () => {
    const long = optionPosition();
    const short = optionPosition({ id: "put-position", ticker: "PETR4-P30-D10", assetClass: "put", quantity: -3, optionContractId: "put-30" });
    const spot = spotPosition();
    const original = account([long, short, spot]);
    const snapshot = structuredClone(original);

    const result = repriceOptionPositions({
      account: original,
      day: 6,
      updatedAt: "2026-07-01T00:00:00.000Z",
      quotes: [quote(), quote({ id: "quote-2", contractId: "put-30", marketPrice: 0, volatilityAnnual: 0.4 })],
    });

    expect(result).not.toBe(original);
    expect(result.currentDay).toBe(6);
    expect(result.positions[0]).toMatchObject({ quantity: 2, averagePrice: 2, lastPrice: 3.25, volatilityAnnual: 0.35, updatedAtDay: 6 });
    expect(result.positions[1]).toMatchObject({ quantity: -3, averagePrice: 2, lastPrice: 0, volatilityAnnual: 0.4, updatedAtDay: 6 });
    expect(result.positions[2]).toEqual(spot);
    expect(original).toEqual(snapshot);
  });

  it.each([
    ["missing", []],
    ["duplicate", [quote(), quote({ id: "quote-duplicate" })]],
    ["wrong day", [quote({ day: 7 })]],
    ["wrong account", [quote({ accountId: "other" })]],
    ["negative market price", [quote({ marketPrice: -0.01 })]],
    ["invalid volatility", [quote({ volatilityAnnual: Number.NaN })]],
  ])("rejects %s quotes", (_label, quotes) => {
    expect(() => repriceOptionPositions({ account: account([optionPosition()]), quotes, day: 6 })).toThrow();
  });

  it("rejects a quote that does not match an option position", () => {
    expect(() => repriceOptionPositions({
      account: account([optionPosition()]),
      quotes: [quote(), quote({ id: "unused-quote", contractId: "unknown-contract" })],
      day: 6,
    })).toThrow(/match|position|unknown|unused/i);
  });
});

describe("settleExpiredOptions", () => {
  it.each([
    ["long call", "call", 2, 2, -60],
    ["short call", "call", -2, -2, 60],
    ["long put", "put", 2, -2, 60],
    ["short put", "put", -2, 2, -60],
  ] as const)("physically delivers an ITM %s", (_label, type, quantity, underlyingDelta, cashDelta) => {
    const c = contract({ type, id: `${type}-30`, code: `PETR4-${type}-30` });
    const position = optionPosition({ assetClass: type, quantity, optionContractId: c.id, ticker: c.code });
    const original = account([position], { cashBalance: type === "put" && quantity < 0 ? 10 : 1_000 });
    const snapshot = structuredClone(original);
    const result = settle(original, c, type === "call" ? 32 : 28);

    expect(result.account.cashBalance).toBe((type === "put" && quantity < 0 ? 10 : 1_000) + cashDelta);
    expect(result.account.positions).toHaveLength(1);
    expect(result.account.positions[0]).toMatchObject({ ticker: "PETR4", quantity: underlyingDelta, averagePrice: 30, lastPrice: type === "call" ? 32 : 28 });
    expect(result.events[0]).toMatchObject({ kind: "option_exercised", cashImpact: cashDelta, portfolioValueAfter: expect.any(Number), metadata: { optionContractId: c.id, signedQuantity: quantity, exercised: true, underlyingDelta } });
    expect(original).toEqual(snapshot);
  });

  it("copies customized underlying market metadata into a position created by exercise", () => {
    const customizedAsset = {
      ...asset,
      volatilityAnnual: 0.57,
      driftAnnual: -0.03,
    };
    const result = settleExpiredOptions({
      account: account([optionPosition()]),
      contracts: [contract()],
      underlyingPrices: { PETR4: 32 },
      underlyingAssets: [customizedAsset],
      day: 10,
      createdAt: CREATED_AT,
      idFactory: (prefix) => `${prefix}-customized`,
    });

    expect(result.account.positions).toEqual([
      expect.objectContaining({
        ticker: "PETR4",
        volatilityAnnual: 0.57,
        driftAnnual: -0.03,
      }),
    ]);
  });

  it.each([
    ["adds same direction with weighted strike average", 10, 20, 2, 21.67, 12],
    ["reduces and preserves average", 10, 20, -2, 20, 8],
    ["removes at zero", 2, 20, -2, null, 0],
    ["crosses and resets average/open day", 1, 20, -2, 30, -1],
  ] as const)("%s", (_label, spotQty, spotAverage, deliveryQty, expectedAverage, expectedQty) => {
    const quantity = Math.abs(deliveryQty);
    const c = deliveryQty > 0 ? contract() : contract({ type: "put", id: "put-30", code: "PETR4-P30-D10" });
    const option = optionPosition({ assetClass: c.type, optionContractId: c.id, ticker: c.code, quantity });
    const result = settle(account([spotPosition({ quantity: spotQty, averagePrice: spotAverage }), option]), c, c.type === "call" ? 32 : 28);
    const remaining = result.account.positions[0];

    expect(remaining?.quantity ?? 0).toBe(expectedQty);
    if (expectedAverage === null) expect(result.account.positions).toEqual([]);
    else expect(remaining).toMatchObject({ averagePrice: expectedAverage, openedAtDay: expectedQty < 0 ? 10 : 1 });
  });

  it.each([
    ["adds same direction to a short with weighted strike average", -10, "call", -2, -12, 21.67, 1],
    ["reduces a short and preserves average", -10, "put", -2, -8, 20, 1],
    ["removes a short reduced exactly to zero", -2, "call", 2, 0, null, null],
    ["crosses short to long and resets average/open day", -1, "put", -2, 1, 30, 10],
  ] as const)(
    "%s",
    (_label, spotQty, type, optionQty, expectedQty, expectedAverage, expectedOpenedAtDay) => {
      const c = contract({
        type,
        id: `${type}-30`,
        code: `PETR4-${type}-30`,
      });
      const option = optionPosition({
        assetClass: type,
        optionContractId: c.id,
        ticker: c.code,
        quantity: optionQty,
      });
      const result = settle(
        account([spotPosition({ quantity: spotQty, averagePrice: 20 }), option]),
        c,
        type === "call" ? 32 : 28,
      );
      const remaining = result.account.positions[0];

      expect(remaining?.quantity ?? 0).toBe(expectedQty);
      if (expectedAverage === null) {
        expect(result.account.positions).toEqual([]);
      } else {
        expect(remaining).toMatchObject({
          averagePrice: expectedAverage,
          openedAtDay: expectedOpenedAtDay,
        });
      }
    },
  );

  it.each([
    ["OTM call", contract(), 29],
    ["ATM call", contract(), 30],
    ["OTM put", contract({ type: "put", id: "put-30" }), 31],
    ["ATM put", contract({ type: "put", id: "put-30" }), 30],
  ] as const)("expires %s without delivery", (_label, c, price) => {
    const position = optionPosition({ assetClass: c.type, optionContractId: c.id, ticker: c.code });
    const result = settle(account([position]), c, price);

    expect(result.account.positions).toEqual([]);
    expect(result.account.cashBalance).toBe(1_000);
    expect(result.events[0]).toMatchObject({ kind: "option_expired", cashImpact: 0, metadata: { exercised: false, underlyingDelta: 0 } });
    const idFactory = vi.fn((prefix: string) => `${prefix}-unexpected`);
    const repeated = settleExpiredOptions({
      account: result.account,
      contracts: [c],
      underlyingPrices: { PETR4: price },
      underlyingAssets: [asset],
      day: 10,
      idFactory,
    });

    expect(repeated.events).toEqual([]);
    expect(repeated.account).toEqual(result.account);
    expect(repeated.account).not.toBe(result.account);
    expect(repeated.account.positions).not.toBe(result.account.positions);
    expect(idFactory).not.toHaveBeenCalled();
  });

  it("sorts and values multiple events after each settlement", () => {
    const call = contract({ id: "call-31", strike: 31 });
    const put = contract({ id: "put-33", type: "put", strike: 33, code: "PETR4-P33-D10" });
    const result = settleExpiredOptions({
      account: account([
        optionPosition({ id: "z", optionContractId: put.id, ticker: put.code, assetClass: "put", strike: 33, quantity: -1 }),
        optionPosition({ id: "a", optionContractId: call.id, strike: 31, quantity: 1 }),
      ]),
      contracts: [put, call], underlyingPrices: { PETR4: 32 }, underlyingAssets: [asset], day: 10,
      createdAt: CREATED_AT, idFactory: (prefix) => `${prefix}-${Math.random()}`,
    });

    expect(result.events.map((event) => event.metadata.optionContractId)).toEqual(["call-31", "put-33"]);
    expect(result.events.every((event) => Number.isFinite(event.portfolioValueAfter))).toBe(true);
  });

  it("rejects overdue, ownership, catalog, duplicate spot and numeric overflow before IDs or mutation", () => {
    const original = account([optionPosition({ expirationDay: 9 })]);
    const snapshot = structuredClone(original);
    let idCalls = 0;
    expect(() => settleExpiredOptions({ account: original, contracts: [contract({ expirationDay: 9 })], underlyingPrices: { PETR4: 32 }, underlyingAssets: [asset], day: 10, idFactory: () => { idCalls += 1; return "x"; } })).toThrow(/overdue/i);
    expect(idCalls).toBe(0);
    expect(original).toEqual(snapshot);

    expect(() => settle(account([optionPosition({ accountId: "other" })]))).toThrow(/belong|account/i);
    expect(() => settleExpiredOptions({ account: account([optionPosition()]), contracts: [contract()], underlyingPrices: { PETR4: 32 }, underlyingAssets: [], day: 10 })).toThrow(/catalog|asset/i);
    expect(() => settle(account([spotPosition(), spotPosition({ id: "spot-2" }), optionPosition()]))).toThrow(/multiple|duplicate|spot/i);
    const overflowingStrike = 90_071_992_547_409.91;
    expect(() => settle(
      account([optionPosition({ quantity: Number.MAX_SAFE_INTEGER, strike: overflowingStrike })]),
      contract({ strike: overflowingStrike }),
      90_071_992_547_410,
    )).toThrow(/safe|finite|overflow|cents/i);
  });
});
