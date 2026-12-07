import { describe, expect, it } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import type { OptionContract, OptionQuote } from "../options/optionTypes";
import { buildOptionsMarketViewModel } from "../ui/optionsMarketViewModel";

const CREATED_AT = "2026-06-30T12:00:00.000Z";

function contract(
  id: string,
  type: "call" | "put",
  strike: number,
  overrides: Partial<OptionContract> = {},
): OptionContract {
  return {
    id,
    code: id.toUpperCase(),
    simulationId: "simulation-1",
    accountId: "account-1",
    underlyingTicker: "PETR4",
    type,
    strike,
    expirationDay: 35,
    source: "automatic",
    exerciseStyle: "european",
    multiplier: 1,
    createdAt: CREATED_AT,
    ...overrides,
  };
}

function quote(
  optionContract: OptionContract,
  overrides: Partial<OptionQuote> = {},
): OptionQuote {
  return {
    id: `${optionContract.id}:5`,
    contractId: optionContract.id,
    simulationId: optionContract.simulationId,
    accountId: optionContract.accountId,
    day: 5,
    underlyingPrice: 32,
    marketPrice: 2.25,
    theoreticalPrice: 2.1,
    intrinsicValue: 2,
    timeValue: 0.1,
    delta: optionContract.type === "call" ? 0.6 : -0.4,
    theta: -0.025,
    volatilityAnnual: 0.3,
    moneyness: optionContract.type === "call" ? "ITM" : "OTM",
    ...overrides,
  };
}

function optionPosition(
  id: string,
  optionContract: OptionContract,
  quantity: number,
): SimulatedPosition {
  return {
    id,
    accountId: optionContract.accountId,
    ticker: optionContract.code,
    name: optionContract.code,
    assetClass: optionContract.type,
    sector: "Opções",
    quantity,
    averagePrice: 2,
    lastPrice: 2.25,
    volatilityAnnual: 0.3,
    driftAnnual: 0,
    openedAtDay: 1,
    updatedAtDay: 5,
    optionContractId: optionContract.id,
    underlyingTicker: optionContract.underlyingTicker,
    strike: optionContract.strike,
    expirationDay: optionContract.expirationDay,
  };
}

function spotPosition(quantity: number): SimulatedPosition {
  return {
    id: "spot",
    accountId: "account-1",
    ticker: "PETR4",
    name: "PETR4 sintética",
    assetClass: "stock",
    sector: "Energia",
    quantity,
    averagePrice: 30,
    lastPrice: 32,
    volatilityAnnual: 0.3,
    driftAnnual: 0.05,
    openedAtDay: 0,
    updatedAtDay: 5,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
  };
}

function account(positions: SimulatedPosition[] = [], overrides: Partial<SimulatedAccount> = {}): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta",
    initialCapital: 10_000,
    cashBalance: 1_234.56,
    currentDay: 5,
    positions,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

function input(
  contracts: OptionContract[],
  quotes: OptionQuote[],
  positions: SimulatedPosition[] = [],
) {
  return {
    account: account(positions),
    accountId: "account-1",
    simulationId: "simulation-1",
    underlyingTicker: "PETR4",
    expirationDay: 35,
    contracts,
    quotes,
    pendingOrders: [],
  };
}

describe("options market view model", () => {
  it("pairs calls and puts by ascending strike and exposes formatted header and quote data", () => {
    const call32 = contract("call-32", "call", 32);
    const put32 = contract("put-32", "put", 32);
    const call30 = contract("call-30", "call", 30);

    const vm = buildOptionsMarketViewModel(input(
      [put32, call32, call30],
      [quote(put32), quote(call30), quote(call32)],
    ));

    expect(vm).toMatchObject({
      underlyingTicker: "PETR4",
      underlyingPrice: "R$ 32,00",
      expirationDay: 35,
      daysToExpiration: 30,
      volatility: "30,00%",
      cashBalance: "R$ 1.234,56",
      uncoveredCount: 0,
    });
    expect(vm.rows.map((row) => row.strike)).toEqual(["R$ 30,00", "R$ 32,00"]);
    expect(vm.rows[0]).toMatchObject({
      strikeValue: 30,
      call: {
        contractId: call30.id,
        code: call30.code,
        marketPriceValue: 2.25,
        marketPrice: "R$ 2,25",
        theoreticalPrice: "R$ 2,10",
        premiumDifference: "R$ 0,15",
        intrinsicValue: "R$ 2,00",
        timeValue: "R$ 0,10",
        delta: "0,60",
        theta: "-0,03",
        volatility: "30,00%",
        moneyness: "ITM",
      },
      put: null,
    });
    expect(vm.rows[1].call?.type).toBe("call");
    expect(vm.rows[1].put?.type).toBe("put");
  });

  it("attaches long and short net positions and makes partial and uncovered exposure evident", () => {
    const partial = contract("call-partial", "call", 30);
    const uncovered = contract("call-uncovered", "call", 35);
    const longPut = contract("put-long", "put", 30);
    const positions = [
      optionPosition("partial-position", partial, -3),
      optionPosition("uncovered-position", uncovered, -2),
      optionPosition("long-position", longPut, 4),
      spotPosition(1),
    ];

    const vm = buildOptionsMarketViewModel(input(
      [uncovered, longPut, partial],
      [quote(partial), quote(uncovered), quote(longPut)],
      positions,
    ));

    expect(vm.uncoveredCount).toBe(2);
    expect(vm.netPosition).toBe("-1");
    expect(vm.averageDelta).toBe("0,27");
    expect(vm.rows[0].call).toMatchObject({
      positionQuantity: -3,
      position: "-3",
      coverage: { kind: "partial", coveredQuantity: 1, uncoveredQuantity: 2 },
      hasUncoveredExposure: true,
    });
    expect(vm.rows[0].put).toMatchObject({
      positionQuantity: 4,
      position: "+4",
      coverage: null,
      hasUncoveredExposure: false,
    });
    expect(vm.rows[1].call).toMatchObject({
      positionQuantity: -2,
      coverage: { kind: "uncovered", uncoveredQuantity: 2 },
      hasUncoveredExposure: true,
    });
  });

  it("reflects pending spot reservations in coverage chips and uncovered count", () => {
    const short = contract("call-short", "call", 35);
    const builtInput = input(
      [short],
      [quote(short)],
      [optionPosition("short-position", short, -3), spotPosition(2)],
    );
    const pendingOrders = [createPendingLimitOrder({
      id: "sell-reservation",
      simulationId: builtInput.simulationId,
      accountId: builtInput.accountId,
      side: "sell",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 2,
      limitPrice: 40,
      currentDay: builtInput.account.currentDay,
      createdAt: CREATED_AT,
    })];

    const vm = buildOptionsMarketViewModel({ ...builtInput, pendingOrders });

    expect(vm.uncoveredCount).toBe(1);
    expect(vm.rows[0].call).toMatchObject({
      coverage: { kind: "uncovered", coveredQuantity: 0, uncoveredQuantity: 3 },
      hasUncoveredExposure: true,
    });
  });

  it("strictly filters account, simulation, underlying, expiration and current quote day", () => {
    const selected = contract("selected", "call", 30);
    const foreignAccount = contract("foreign-account", "put", 30, { accountId: "account-2" });
    const foreignSimulation = contract("foreign-simulation", "put", 30, { simulationId: "simulation-2" });
    const foreignTicker = contract("foreign-ticker", "put", 30, { underlyingTicker: "VALE3" });
    const foreignExpiration = contract("foreign-expiration", "put", 30, { expirationDay: 65 });
    const staleQuote = quote(selected, { id: "stale", day: 4, marketPrice: 99 });

    const vm = buildOptionsMarketViewModel(input(
      [foreignAccount, foreignSimulation, foreignTicker, foreignExpiration, selected],
      [
        quote(foreignAccount),
        quote(foreignSimulation),
        quote(foreignTicker),
        quote(foreignExpiration),
        staleQuote,
        quote(selected, { id: "current", marketPrice: 1.5 }),
      ],
    ));

    expect(vm.rows).toHaveLength(1);
    expect(vm.rows[0].call?.contractId).toBe(selected.id);
    expect(vm.rows[0].put).toBeNull();
    expect(vm.rows[0].call?.marketPrice).toBe("R$ 1,50");
  });

  it("represents a missing current quote without inventing prices", () => {
    const call = contract("call", "call", 30);

    const vm = buildOptionsMarketViewModel(input([call], []));

    expect(vm.underlyingPrice).toBe("-");
    expect(vm.volatility).toBe("-");
    expect(vm.rows[0].call).toMatchObject({
      quoteId: null,
      marketPriceValue: null,
      marketPrice: "-",
      theoreticalPrice: "-",
      premiumDifference: "-",
      moneyness: null,
    });
  });

  it.each([
    ["put", "put"],
    ["call", "call"],
  ] as const)("uses the real quote as header reference for a %s-only first row", (_label, type) => {
    const onlyContract = contract(`only-${type}`, type, 30);

    const vm = buildOptionsMarketViewModel(input(
      [onlyContract],
      [quote(onlyContract, { underlyingPrice: 31.75, volatilityAnnual: 0.42 })],
    ));

    expect(vm.rows[0][type]?.quoteId).toBe(`${onlyContract.id}:5`);
    expect(vm.rows[0][type === "call" ? "put" : "call"]).toBeNull();
    expect(vm.underlyingPrice).toBe("R$ 31,75");
    expect(vm.volatility).toBe("42,00%");
  });

  it("clamps remaining days at zero on and after expiration", () => {
    const expiring = contract("expiring", "call", 30, { expirationDay: 5 });
    const atExpiration = buildOptionsMarketViewModel({
      ...input([expiring], [quote(expiring)]),
      expirationDay: 5,
    });
    const afterExpiration = buildOptionsMarketViewModel({
      ...input([expiring], []),
      account: account([], { currentDay: 6 }),
      expirationDay: 5,
    });

    expect(atExpiration.daysToExpiration).toBe(0);
    expect(afterExpiration.daysToExpiration).toBe(0);
    expect(afterExpiration.rows[0].call?.marketPrice).toBe("-");
  });

  it("selects duplicate current-day quotes deterministically and does not mutate inputs", () => {
    const call = contract("call", "call", 30);
    const contracts = [call];
    const quotes = [
      quote(call, { id: "z-quote", marketPrice: 9 }),
      quote(call, { id: "a-quote", marketPrice: 1 }),
    ];
    const builtInput = input(contracts, quotes);
    const snapshot = structuredClone(builtInput);

    const forward = buildOptionsMarketViewModel(builtInput);
    const reversed = buildOptionsMarketViewModel({
      ...builtInput,
      contracts: [...contracts].reverse(),
      quotes: [...quotes].reverse(),
    });

    expect(forward.rows[0].call?.quoteId).toBe("a-quote");
    expect(reversed).toEqual(forward);
    expect(builtInput).toEqual(snapshot);
  });

  it("rejects a selector that does not identify the supplied account", () => {
    expect(() => buildOptionsMarketViewModel({
      ...input([], []),
      accountId: "account-2",
    })).toThrow(/account/i);
    expect(() => buildOptionsMarketViewModel({
      ...input([], []),
      simulationId: "simulation-2",
    })).toThrow(/simulation/i);
  });
});
