import { describe, expect, it } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import { createPendingLimitOrder, type SimulatedPendingOrder } from "../account/pendingOrderTypes";
import { analyzeOptionCoverage } from "../options/optionCoverage";
import type { OptionContract } from "../options/optionTypes";

const CREATED_AT = "2026-06-30T12:00:00.000Z";

function contract(
  id: string,
  type: "call" | "put",
  strike: number,
  expirationDay = 30,
  underlyingTicker = "PETR4",
  overrides: Partial<OptionContract> = {},
): OptionContract {
  return {
    id,
    code: id.toUpperCase(),
    simulationId: "simulation-1",
    accountId: "account-1",
    underlyingTicker,
    type,
    strike,
    expirationDay,
    source: "automatic",
    exerciseStyle: "european",
    multiplier: 1,
    createdAt: CREATED_AT,
    ...overrides,
  };
}

function optionPosition(
  id: string,
  optionContract: OptionContract,
  quantity: number,
  overrides: Partial<SimulatedPosition> = {},
): SimulatedPosition {
  return {
    id,
    accountId: "account-1",
    ticker: optionContract.code,
    name: optionContract.code,
    assetClass: optionContract.type,
    sector: "Opções",
    quantity,
    averagePrice: 2,
    lastPrice: 2,
    volatilityAnnual: 0.3,
    driftAnnual: 0,
    openedAtDay: 1,
    updatedAtDay: 5,
    optionContractId: optionContract.id,
    underlyingTicker: optionContract.underlyingTicker,
    strike: optionContract.strike,
    expirationDay: optionContract.expirationDay,
    ...overrides,
  };
}

function spotPosition(
  id: string,
  ticker: string,
  quantity: number,
  assetClass: "stock" | "etf" = "stock",
): SimulatedPosition {
  return {
    id,
    accountId: "account-1",
    ticker,
    name: ticker,
    assetClass,
    sector: "Sintetico",
    quantity,
    averagePrice: 30,
    lastPrice: 30,
    volatilityAnnual: 0.3,
    driftAnnual: 0.05,
    openedAtDay: 1,
    updatedAtDay: 5,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
  };
}

function account(positions: SimulatedPosition[], cashBalance = 0): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta",
    initialCapital: 10_000,
    cashBalance,
    currentDay: 5,
    positions,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  };
}

function pendingOrder(
  owner: SimulatedAccount,
  overrides: Partial<SimulatedPendingOrder> = {},
): SimulatedPendingOrder {
  return {
    ...createPendingLimitOrder({
      id: "pending-1",
      simulationId: owner.simulationId,
      accountId: owner.id,
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 1,
      limitPrice: 1,
      currentDay: owner.currentDay,
      createdAt: CREATED_AT,
    }),
    ...overrides,
  };
}

describe("option portfolio coverage", () => {
  it("moves call coverage from total to partial or uncovered as pending sells block underlying", () => {
    const short = contract("call-35", "call", 35);
    const inputAccount = account([
      optionPosition("short-call", short, -3),
      spotPosition("stock", "PETR4", 3),
    ]);
    const pendingOrders = [pendingOrder(inputAccount, {
      id: "blocked-petr4",
      side: "sell",
      ticker: "PETR4",
      reservedCash: 0,
      blockedQuantity: 2,
    })];

    const result = analyzeOptionCoverage({ account: inputAccount, contracts: [short], pendingOrders });
    const uncovered = analyzeOptionCoverage({
      account: inputAccount,
      contracts: [short],
      pendingOrders: [pendingOrder(inputAccount, {
        id: "blocked-all-petr4",
        side: "sell",
        ticker: "PETR4",
        reservedCash: 0,
        blockedQuantity: 3,
      })],
    });

    expect(result["short-call"]).toMatchObject({
      kind: "partial",
      coveredQuantity: 1,
      uncoveredQuantity: 2,
    });
    expect(uncovered["short-call"]).toMatchObject({
      kind: "uncovered",
      coveredQuantity: 0,
      uncoveredQuantity: 3,
    });
  });

  it("moves put coverage from total to partial or uncovered as pending buys reserve cash", () => {
    const short = contract("put-25", "put", 25);
    const inputAccount = account([optionPosition("short-put", short, -4)], 100);
    const pendingOrders = [pendingOrder(inputAccount, {
      id: "reserved-cash",
      side: "buy",
      ticker: "VALE3",
      reservedCash: 75,
      blockedQuantity: 0,
    })];

    const result = analyzeOptionCoverage({ account: inputAccount, contracts: [short], pendingOrders });
    const uncovered = analyzeOptionCoverage({
      account: inputAccount,
      contracts: [short],
      pendingOrders: [pendingOrder(inputAccount, {
        id: "reserved-all-cash",
        side: "buy",
        ticker: "VALE3",
        reservedCash: 100,
        blockedQuantity: 0,
      })],
    });

    expect(result["short-put"]).toMatchObject({
      kind: "partial",
      coveredQuantity: 1,
      uncoveredQuantity: 3,
    });
    expect(uncovered["short-put"]).toMatchObject({
      kind: "uncovered",
      coveredQuantity: 0,
      uncoveredQuantity: 4,
    });
  });

  it("ignores reservations from other owners or inactive orders and does not mutate them", () => {
    const short = contract("call-35", "call", 35);
    const inputAccount = account([
      optionPosition("short-call", short, -3),
      spotPosition("stock", "PETR4", 3),
    ]);
    const pendingOrders = [
      pendingOrder(inputAccount, { id: "foreign-account", accountId: "other", side: "sell", blockedQuantity: 3 }),
      pendingOrder(inputAccount, { id: "foreign-simulation", simulationId: "other", side: "sell", blockedQuantity: 3 }),
      pendingOrder(inputAccount, { id: "filled", status: "filled", side: "sell", blockedQuantity: 3 }),
    ];
    const snapshot = structuredClone(pendingOrders);

    const result = analyzeOptionCoverage({ account: inputAccount, contracts: [short], pendingOrders });

    expect(result["short-call"]).toMatchObject({ kind: "underlying", uncoveredQuantity: 0 });
    expect(pendingOrders).toEqual(snapshot);
  });

  it("fully covers a short call with underlying shares", () => {
    const short = contract("call-35", "call", 35);

    const result = analyzeOptionCoverage({
      account: account([optionPosition("short-call", short, -3), spotPosition("stock", "PETR4", 3)]),
      pendingOrders: [],
      contracts: [short],
    });

    expect(result["short-call"]).toEqual({
      positionId: "short-call",
      kind: "underlying",
      coveredQuantity: 3,
      uncoveredQuantity: 0,
      sources: [{ kind: "underlying", quantity: 3, referenceId: "stock" }],
      detail: "Ativo-base: 3 (stock).",
    });
  });

  it("fully covers a short call with a lower-strike long call", () => {
    const long = contract("call-30", "call", 30);
    const short = contract("call-35", "call", 35);
    const result = analyzeOptionCoverage({
      account: account([optionPosition("short", short, -2), optionPosition("long", long, 2)]),
      pendingOrders: [],
      contracts: [short, long],
    });

    expect(result.short).toMatchObject({
      kind: "option",
      coveredQuantity: 2,
      uncoveredQuantity: 0,
      sources: [{ kind: "option", quantity: 2, referenceId: "long" }],
    });
  });

  it("fully covers a short put with a higher-strike long put", () => {
    const short = contract("put-30", "put", 30);
    const long = contract("put-35", "put", 35);
    const result = analyzeOptionCoverage({
      account: account([optionPosition("short", short, -2), optionPosition("long", long, 2)]),
      pendingOrders: [],
      contracts: [long, short],
    });

    expect(result.short).toMatchObject({
      kind: "option",
      sources: [{ kind: "option", quantity: 2, referenceId: "long" }],
    });
  });

  it("preserves crossed-strike long puts for the shorts that require them", () => {
    const short30 = contract("put-short-30", "put", 30);
    const short40 = contract("put-short-40", "put", 40);
    const long35 = contract("put-long-35", "put", 35);
    const long45 = contract("put-long-45", "put", 45);

    const result = analyzeOptionCoverage({
      account: account([
        optionPosition("short-40", short40, -1),
        optionPosition("long-45", long45, 1),
        optionPosition("short-30", short30, -1),
        optionPosition("long-35", long35, 1),
      ]),
      pendingOrders: [],
      contracts: [long45, short40, long35, short30],
    });

    expect(result["short-30"]).toMatchObject({
      kind: "option",
      coveredQuantity: 1,
      uncoveredQuantity: 0,
      sources: [{ kind: "option", quantity: 1, referenceId: "long-35" }],
    });
    expect(result["short-40"]).toMatchObject({
      kind: "option",
      coveredQuantity: 1,
      uncoveredQuantity: 0,
      sources: [{ kind: "option", quantity: 1, referenceId: "long-45" }],
    });
  });

  it("reserves scarce long-put coverage for a strike that cash cannot cover", () => {
    const short30 = contract("put-short-30", "put", 30);
    const short40 = contract("put-short-40", "put", 40);
    const long45 = contract("put-long-45", "put", 45);

    const result = analyzeOptionCoverage({
      account: account([
        optionPosition("short-30", short30, -1),
        optionPosition("long-45", long45, 1),
        optionPosition("short-40", short40, -1),
      ], 30),
      pendingOrders: [],
      contracts: [short30, long45, short40],
    });

    expect(result["short-40"]).toMatchObject({
      kind: "option",
      coveredQuantity: 1,
      uncoveredQuantity: 0,
      sources: [{ kind: "option", quantity: 1, referenceId: "long-45" }],
    });
    expect(result["short-30"]).toMatchObject({
      kind: "cash",
      coveredQuantity: 1,
      uncoveredQuantity: 0,
      sources: [{ kind: "cash", quantity: 1, referenceId: null }],
    });
  });

  it("fully covers a short put with cash and consumes strike per contract", () => {
    const short = contract("put-25", "put", 25);
    const result = analyzeOptionCoverage({
      account: account([optionPosition("short", short, -4)], 100),
      pendingOrders: [],
      contracts: [short],
    });

    expect(result.short).toEqual({
      positionId: "short",
      kind: "cash",
      coveredQuantity: 4,
      uncoveredQuantity: 0,
      sources: [{ kind: "cash", quantity: 4, referenceId: null }],
      detail: "Caixa: 4.",
    });
  });

  it("classifies full coverage from distinct source kinds as mixed", () => {
    const long = contract("call-30", "call", 30);
    const short = contract("call-35", "call", 35);
    const result = analyzeOptionCoverage({
      account: account([
        optionPosition("short", short, -3),
        optionPosition("long", long, 2),
        spotPosition("stock", "PETR4", 1),
      ]),
      pendingOrders: [],
      contracts: [short, long],
    });

    expect(result.short).toMatchObject({
      kind: "mixed",
      coveredQuantity: 3,
      uncoveredQuantity: 0,
      sources: [
        { kind: "underlying", quantity: 1, referenceId: "stock" },
        { kind: "option", quantity: 2, referenceId: "long" },
      ],
    });
  });

  it("classifies partial and uncovered short positions", () => {
    const partialContract = contract("call-35", "call", 35);
    const uncoveredContract = contract("call-40", "call", 40);
    const result = analyzeOptionCoverage({
      account: account([
        optionPosition("partial", partialContract, -3),
        optionPosition("uncovered", uncoveredContract, -2),
        spotPosition("stock", "PETR4", 1),
      ]),
      pendingOrders: [],
      contracts: [partialContract, uncoveredContract],
    });

    expect(result.partial).toMatchObject({ kind: "partial", coveredQuantity: 1, uncoveredQuantity: 2 });
    expect(result.partial.detail).toBe("Ativo-base: 1 (stock); Descoberta: 2.");
    expect(result.uncovered).toEqual({
      positionId: "uncovered",
      kind: "uncovered",
      coveredQuantity: 0,
      uncoveredQuantity: 2,
      sources: [],
      detail: "Descoberta: 2.",
    });
  });

  it("does not double-count scarce stock, cash, or long options across shorts", () => {
    const longCall = contract("call-20", "call", 20);
    const shortCallA = contract("call-30-a", "call", 30);
    const shortCallB = contract("call-30-b", "call", 30);
    const shortPutA = contract("put-30-a", "put", 30);
    const shortPutB = contract("put-30-b", "put", 30);
    const result = analyzeOptionCoverage({
      account: account([
        optionPosition("short-call-b", shortCallB, -2),
        optionPosition("short-put-b", shortPutB, -2),
        optionPosition("long-call", longCall, 1),
        spotPosition("stock", "PETR4", 1),
        optionPosition("short-call-a", shortCallA, -2),
        optionPosition("short-put-a", shortPutA, -2),
      ], 60),
      pendingOrders: [],
      contracts: [shortPutB, shortCallB, shortPutA, longCall, shortCallA],
    });

    expect(result["short-call-a"]).toMatchObject({ kind: "mixed", coveredQuantity: 2 });
    expect(result["short-call-b"]).toMatchObject({ kind: "uncovered", coveredQuantity: 0 });
    expect(result["short-put-a"]).toMatchObject({ kind: "cash", coveredQuantity: 2 });
    expect(result["short-put-b"]).toMatchObject({ kind: "uncovered", coveredQuantity: 0 });
  });

  it("ignores unrelated and incompatible contracts and negative cash", () => {
    const short = contract("put-30", "put", 30);
    const wrongExpiry = contract("put-expiry", "put", 35, 31);
    const wrongTicker = contract("put-vale", "put", 35, 30, "VALE3");
    const wrongStrike = contract("put-25", "put", 25);
    const call = contract("call-20", "call", 20);
    const result = analyzeOptionCoverage({
      account: account([
        optionPosition("short", short, -2),
        optionPosition("wrong-expiry", wrongExpiry, 2),
        optionPosition("wrong-ticker", wrongTicker, 2),
        optionPosition("wrong-strike", wrongStrike, 2),
        optionPosition("call", call, 2),
        spotPosition("wrong-stock", "VALE3", 10),
      ], -100),
      pendingOrders: [],
      contracts: [short, wrongExpiry, wrongTicker, wrongStrike, call],
    });

    expect(result.short.kind).toBe("uncovered");
  });

  it("is independent of input array order and does not mutate inputs", () => {
    const long = contract("call-20", "call", 20);
    const shortA = contract("call-30-a", "call", 30);
    const shortB = contract("call-30-b", "call", 30);
    const positions = [
      optionPosition("short-b", shortB, -2),
      optionPosition("long", long, 2),
      spotPosition("stock", "PETR4", 1),
      optionPosition("short-a", shortA, -2),
    ];
    const inputAccount = account(positions, 12.34);
    const accountSnapshot = structuredClone(inputAccount);
    const contracts = [shortB, long, shortA];
    const contractsSnapshot = structuredClone(contracts);

    const forward = analyzeOptionCoverage({ account: inputAccount, contracts, pendingOrders: [] });
    const reversed = analyzeOptionCoverage({
      account: { ...inputAccount, positions: [...positions].reverse() },
      contracts: [...contracts].reverse(),
      pendingOrders: [],
    });

    expect(reversed).toEqual(forward);
    expect(inputAccount).toEqual(accountSnapshot);
    expect(contracts).toEqual(contractsSnapshot);
  });

  it.each([
    ["foreign position", (a: SimulatedAccount, c: OptionContract[]) => { a.positions[0].accountId = "other"; }],
    ["missing contract", (a: SimulatedAccount, c: OptionContract[]) => { a.positions[0].optionContractId = "missing"; }],
    ["foreign contract account", (a: SimulatedAccount, c: OptionContract[]) => { c[0].accountId = "other"; }],
    ["foreign contract simulation", (a: SimulatedAccount, c: OptionContract[]) => { c[0].simulationId = "other"; }],
    ["mismatched type", (a: SimulatedAccount, c: OptionContract[]) => { a.positions[0].assetClass = "put"; }],
    ["mismatched ticker", (a: SimulatedAccount, c: OptionContract[]) => { a.positions[0].underlyingTicker = "VALE3"; }],
    ["mismatched strike", (a: SimulatedAccount, c: OptionContract[]) => { a.positions[0].strike = 31; }],
    ["mismatched expiration", (a: SimulatedAccount, c: OptionContract[]) => { a.positions[0].expirationDay = 31; }],
    ["unsafe option quantity", (a: SimulatedAccount) => { a.positions[0].quantity = Number.MAX_SAFE_INTEGER + 1; }],
  ])("rejects invalid coverage input: %s", (_label, corrupt) => {
    const short = contract("call-30", "call", 30);
    const inputAccount = account([optionPosition("short", short, -1)]);
    const contracts = [short];
    corrupt(inputAccount, contracts);

    expect(() => analyzeOptionCoverage({ account: inputAccount, contracts, pendingOrders: [] })).toThrow();
  });

  it("rejects unsafe cash-strike arithmetic", () => {
    const short = contract("put-large", "put", 90_071_992_547_410);

    expect(() => analyzeOptionCoverage({
      account: account([optionPosition("short", short, -2)], 100),
      contracts: [short],
      pendingOrders: [],
    })).toThrow(/safe|cents/i);
  });
});
