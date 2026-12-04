import { describe, expect, it } from "vitest";
import { createSimulatedAccount } from "../account/accountFactory";
import type { SimulatedAccount } from "../account/accountTypes";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import { applyOptionMarketOrder } from "../options/optionOrderSimulator";
import type { OptionContract, OptionQuote } from "../options/optionTypes";

const CREATED_AT = "2026-06-30T12:00:00.000Z";

function createAccount(cashBalance = 1_000): SimulatedAccount {
  return {
    ...createSimulatedAccount({
      simulationId: "simulation-1",
      initialCapital: cashBalance,
      createdAt: CREATED_AT,
    }),
    id: "account-1",
    currentDay: 5,
    cashBalance,
  };
}

function createContract(overrides: Partial<OptionContract> = {}): OptionContract {
  return {
    id: "option-petr4-call-32-day-30",
    code: "PETR4-C32-D30",
    simulationId: "simulation-1",
    accountId: "account-1",
    underlyingTicker: "PETR4",
    type: "call",
    strike: 32,
    expirationDay: 30,
    source: "automatic",
    exerciseStyle: "european",
    multiplier: 1,
    createdAt: CREATED_AT,
    ...overrides,
  };
}

function createQuote(overrides: Partial<OptionQuote> = {}): OptionQuote {
  return {
    id: "quote-1",
    contractId: "option-petr4-call-32-day-30",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 5,
    underlyingPrice: 31,
    marketPrice: 2,
    theoreticalPrice: 1.95,
    intrinsicValue: 0,
    timeValue: 1.95,
    delta: 0.48,
    theta: -0.03,
    volatilityAnnual: 0.32,
    moneyness: "OTM",
    ...overrides,
  };
}

function execute(
  account: SimulatedAccount,
  side: "buy" | "sell",
  quantity: number,
  marketPrice: number,
) {
  return applyOptionMarketOrder({
    account,
    pendingOrders: [],
    contract: createContract(),
    quote: createQuote({ marketPrice }),
    side,
    quantity,
    createdAt: CREATED_AT,
    idFactory: (prefix) => `${prefix}-fixed`,
  });
}

describe("option market order simulator", () => {
  it("rejects an option buy that would spend cash reserved by a pending spot order without mutation", () => {
    const account = createAccount(100);
    const pendingOrders = [createPendingLimitOrder({
      id: "pending-buy",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 10,
      limitPrice: 10,
      currentDay: account.currentDay,
      createdAt: CREATED_AT,
    })];
    const accountSnapshot = structuredClone(account);
    const pendingSnapshot = structuredClone(pendingOrders);

    expect(() => applyOptionMarketOrder({
      account,
      pendingOrders,
      contract: createContract(),
      quote: createQuote({ marketPrice: 10 }),
      side: "buy",
      quantity: 1,
      createdAt: CREATED_AT,
    })).toThrow("Saldo livre insuficiente.");
    expect(account).toEqual(accountSnapshot);
    expect(pendingOrders).toEqual(pendingSnapshot);
  });

  it("accepts an option buy within free cash and keeps option sells unrestricted by cash reservations", () => {
    const account = createAccount(100);
    const pendingOrders = [createPendingLimitOrder({
      id: "pending-buy",
      simulationId: account.simulationId,
      accountId: account.id,
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 9,
      limitPrice: 10,
      currentDay: account.currentDay,
      createdAt: CREATED_AT,
    })];

    expect(applyOptionMarketOrder({
      account,
      pendingOrders,
      contract: createContract(),
      quote: createQuote({ marketPrice: 10 }),
      side: "buy",
      quantity: 1,
      createdAt: CREATED_AT,
    }).account.cashBalance).toBe(90);
    expect(applyOptionMarketOrder({
      account,
      pendingOrders,
      contract: createContract(),
      quote: createQuote({ marketPrice: 10 }),
      side: "sell",
      quantity: 1,
      createdAt: CREATED_AT,
    }).account.cashBalance).toBe(110);
  });

  it("opens a long option position and debits the premium", () => {
    const result = execute(createAccount(), "buy", 10, 2);

    expect(result.account.cashBalance).toBe(980);
    expect(result.account.positions).toEqual([
      expect.objectContaining({
        id: "position-fixed",
        ticker: "PETR4-C32-D30",
        name: "PETR4-C32-D30",
        assetClass: "call",
        sector: "Opcoes",
        quantity: 10,
        averagePrice: 2,
        lastPrice: 2,
        volatilityAnnual: 0.32,
        driftAnnual: 0,
        openedAtDay: 5,
        updatedAtDay: 5,
        optionContractId: "option-petr4-call-32-day-30",
        underlyingTicker: "PETR4",
        strike: 32,
        expirationDay: 30,
      }),
    ]);
  });

  it("opens an uncovered short option position and credits the premium", () => {
    const result = execute(createAccount(), "sell", 10, 2);

    expect(result.account.cashBalance).toBe(1020);
    expect(result.account.positions[0]).toMatchObject({
      quantity: -10,
      averagePrice: 2,
      optionContractId: "option-petr4-call-32-day-30",
    });
  });

  it("partially and fully closes a short while preserving its average price", () => {
    const short = execute(createAccount(), "sell", 3, 2);
    const partial = execute(short.account, "buy", 2, 1.5);
    const closed = execute(partial.account, "buy", 1, 1.25);

    expect(partial.account.positions[0]).toMatchObject({
      quantity: -1,
      averagePrice: 2,
      lastPrice: 1.5,
    });
    expect(closed.account.positions).toEqual([]);
  });

  it("crosses a short into a long at the crossing trade price", () => {
    const short = execute(createAccount(), "sell", 2, 2);
    const crossed = execute(short.account, "buy", 3, 1.5);

    expect(crossed.account.positions[0]).toMatchObject({
      quantity: 1,
      averagePrice: 1.5,
      lastPrice: 1.5,
    });
  });

  it("reduces and crosses a long into a short at the crossing trade price", () => {
    const long = execute(createAccount(), "buy", 2, 2);
    const reduced = execute(long.account, "sell", 1, 2.5);
    const crossed = execute(reduced.account, "sell", 3, 3);

    expect(reduced.account.positions[0]).toMatchObject({
      quantity: 1,
      averagePrice: 2,
      lastPrice: 2.5,
    });
    expect(crossed.account.positions[0]).toMatchObject({
      quantity: -2,
      averagePrice: 3,
      lastPrice: 3,
    });
  });

  it("uses an absolute weighted average for same-direction additions", () => {
    const firstLong = execute(createAccount(), "buy", 2, 10);
    const long = execute(firstLong.account, "buy", 3, 20);
    const firstShort = execute(createAccount(), "sell", 2, 10);
    const short = execute(firstShort.account, "sell", 3, 20);

    expect(long.account.positions[0].averagePrice).toBe(16);
    expect(short.account.positions[0].averagePrice).toBe(16);
  });

  it("updates position volatility from the current quote", () => {
    const opened = execute(createAccount(), "buy", 1, 2);

    const result = applyOptionMarketOrder({
      account: opened.account,
      pendingOrders: [],
      contract: createContract(),
      quote: createQuote({ marketPrice: 2.5, volatilityAnnual: 0.45 }),
      side: "buy",
      quantity: 1,
      createdAt: CREATED_AT,
      idFactory: (prefix) => `${prefix}-fixed`,
    });

    expect(result.account.positions[0].volatilityAnnual).toBe(0.45);
  });

  it("rounds premium, gross value, and cash symmetrically to cents", () => {
    const buy = execute(createAccount(100), "buy", 2, 1.005);
    const sell = execute(createAccount(100), "sell", 2, 1.005);

    expect(buy.order).toMatchObject({ price: 1.01, grossValue: 2.02 });
    expect(buy.account.cashBalance).toBe(97.98);
    expect(sell.order).toMatchObject({ price: 1.01, grossValue: 2.02 });
    expect(sell.account.cashBalance).toBe(102.02);
  });

  it("rounds 10.075 execution prices with decimal shifting", () => {
    const result = execute(createAccount(100), "buy", 2, 10.075);

    expect(result.order).toMatchObject({ price: 10.08, grossValue: 20.16 });
    expect(result.account.cashBalance).toBe(79.84);
    expect(result.event.cashImpact).toBe(-20.16);
  });

  it("rejects a buy without enough cash but never applies coverage or margin to sells", () => {
    expect(() => execute(createAccount(1), "buy", 2, 2)).toThrow(
      "Insufficient cash for option buy order.",
    );
    expect(() => execute(createAccount(0.01), "sell", 1_000, 20)).not.toThrow();
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid quantity %s",
    (quantity) => {
      expect(() => execute(createAccount(), "buy", quantity, 2)).toThrow(
        "Option order quantity must be a positive safe integer.",
      );
    },
  );

  it("rejects an invalid runtime side before generating IDs or changing state", () => {
    const account = createAccount();
    let idCalls = 0;

    expect(() =>
      applyOptionMarketOrder({
        account,
        pendingOrders: [],
        contract: createContract(),
        quote: createQuote(),
        side: "hold" as "buy",
        quantity: 1,
        idFactory: () => {
          idCalls += 1;
          return "unexpected";
        },
      }),
    ).toThrow("Option order side must be buy or sell.");
    expect(idCalls).toBe(0);
    expect(account.cashBalance).toBe(1000);
    expect(account.positions).toEqual([]);
  });

  it("rejects gross overflow before generating IDs or changing state", () => {
    const account = createAccount();
    let idCalls = 0;

    expect(() =>
      applyOptionMarketOrder({
        account,
        pendingOrders: [],
        contract: createContract(),
        quote: createQuote({ marketPrice: Number.MAX_VALUE }),
        side: "sell",
        quantity: Number.MAX_SAFE_INTEGER,
        idFactory: () => {
          idCalls += 1;
          return "unexpected";
        },
      }),
    ).toThrow(/gross value.*finite|safe integer cents/i);
    expect(idCalls).toBe(0);
    expect(account.cashBalance).toBe(1000);
    expect(account.positions).toEqual([]);
  });

  it("rejects cash-cent overflow before generating IDs or changing state", () => {
    const account = createAccount(90_071_992_547_409.9);
    let idCalls = 0;

    expect(() =>
      applyOptionMarketOrder({
        account,
        pendingOrders: [],
        contract: createContract(),
        quote: createQuote({ marketPrice: 0.02 }),
        side: "sell",
        quantity: 1,
        idFactory: () => {
          idCalls += 1;
          return "unexpected";
        },
      }),
    ).toThrow(/resulting cash.*safe integer cents/i);
    expect(idCalls).toBe(0);
    expect(account.cashBalance).toBe(90_071_992_547_409.9);
    expect(account.positions).toEqual([]);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, 90_071_992_547_410])(
    "rejects unsafe account cash %s before generating IDs",
    (cashBalance) => {
      const account = createAccount();
      account.cashBalance = cashBalance;
      let idCalls = 0;

      expect(() =>
        applyOptionMarketOrder({
          account,
          pendingOrders: [],
          contract: createContract(),
          quote: createQuote(),
          side: "sell",
          quantity: 1,
          idFactory: () => {
            idCalls += 1;
            return "unexpected";
          },
        }),
      ).toThrow(/account cash.*finite|safe integer cents/i);
      expect(idCalls).toBe(0);
    },
  );

  it("rejects account cash with fractional cents", () => {
    const account = createAccount();
    account.cashBalance = 10.075;

    expect(() => execute(account, "sell", 1, 1)).toThrow(
      /account cash.*integer cents/i,
    );
  });

  it("rejects signed position quantity overflow before generating IDs", () => {
    const account = createAccount();
    account.positions = [{
      id: "position-existing",
      accountId: account.id,
      ticker: "PETR4-C32-D30",
      name: "PETR4-C32-D30",
      assetClass: "call",
      sector: "Opcoes",
      quantity: Number.MAX_SAFE_INTEGER,
      averagePrice: 0.01,
      lastPrice: 0.01,
      volatilityAnnual: 0.32,
      driftAnnual: 0,
      openedAtDay: 1,
      updatedAtDay: 5,
      optionContractId: createContract().id,
      underlyingTicker: "PETR4",
      strike: 32,
      expirationDay: 30,
    }];
    let idCalls = 0;

    expect(() =>
      applyOptionMarketOrder({
        account,
        pendingOrders: [],
        contract: createContract(),
        quote: createQuote({ marketPrice: 0.01 }),
        side: "buy",
        quantity: 1,
        idFactory: () => {
          idCalls += 1;
          return "unexpected";
        },
      }),
    ).toThrow(/resulting option position quantity.*safe integer/i);
    expect(idCalls).toBe(0);
  });

  it("rejects position market value overflow before generating IDs", () => {
    const account = createAccount();
    account.positions = [{
      id: "position-existing",
      accountId: account.id,
      ticker: "PETR4-C32-D30",
      name: "PETR4-C32-D30",
      assetClass: "call",
      sector: "Opcoes",
      quantity: 10_000_000_000_000,
      averagePrice: 0.01,
      lastPrice: 0.01,
      volatilityAnnual: 0.32,
      driftAnnual: 0,
      openedAtDay: 1,
      updatedAtDay: 5,
      optionContractId: createContract().id,
      underlyingTicker: "PETR4",
      strike: 32,
      expirationDay: 30,
    }];
    let idCalls = 0;

    expect(() =>
      applyOptionMarketOrder({
        account,
        pendingOrders: [],
        contract: createContract(),
        quote: createQuote({ marketPrice: 10.08 }),
        side: "sell",
        quantity: 1,
        idFactory: () => {
          idCalls += 1;
          return "unexpected";
        },
      }),
    ).toThrow(/position market value.*safe integer cents/i);
    expect(idCalls).toBe(0);
  });

  it("rejects resulting account equity overflow before generating IDs", () => {
    const account = createAccount(90_071_992_547_400);
    account.positions = [{
      id: "spot-position",
      accountId: account.id,
      ticker: "PETR4",
      name: "PETR4 sintetica",
      assetClass: "stock",
      sector: "Energia",
      quantity: 1,
      averagePrice: 10,
      lastPrice: 10,
      volatilityAnnual: 0.32,
      driftAnnual: 0.06,
      openedAtDay: 1,
      updatedAtDay: 5,
      optionContractId: null,
      underlyingTicker: null,
      strike: null,
      expirationDay: null,
    }];
    let idCalls = 0;

    expect(() =>
      applyOptionMarketOrder({
        account,
        pendingOrders: [],
        contract: createContract(),
        quote: createQuote({ marketPrice: 5 }),
        side: "sell",
        quantity: 1,
        idFactory: () => {
          idCalls += 1;
          return "unexpected";
        },
      }),
    ).toThrow(/resulting account equity.*safe integer cents/i);
    expect(idCalls).toBe(0);
  });

  it.each([
    ["contract simulation", createContract({ simulationId: "other" }), createQuote()],
    ["contract account", createContract({ accountId: "other" }), createQuote()],
    ["quote simulation", createContract(), createQuote({ simulationId: "other" })],
    ["quote account", createContract(), createQuote({ accountId: "other" })],
    ["quote contract", createContract(), createQuote({ contractId: "other" })],
    ["quote day", createContract(), createQuote({ day: 4 })],
  ])("rejects mismatched %s ownership", (_label, contract, quote) => {
    expect(() =>
      applyOptionMarketOrder({
        account: createAccount(),
        pendingOrders: [],
        contract: contract as OptionContract,
        quote: quote as OptionQuote,
        side: "buy",
        quantity: 1,
      }),
    ).toThrow(/match|current account day/i);
  });

  it.each([
    ["expired contract", createContract({ expirationDay: 5 }), createQuote()],
    ["quote after expiration", createContract({ expirationDay: 10 }), createQuote({ day: 11 })],
    ["invalid option type", createContract({ type: "stock" as "call" }), createQuote()],
    ["zero quote", createContract(), createQuote({ marketPrice: 0 })],
    ["infinite quote", createContract(), createQuote({ marketPrice: Number.POSITIVE_INFINITY })],
  ])("rejects %s", (_label, contract, quote) => {
    expect(() =>
      applyOptionMarketOrder({
        account: { ...createAccount(), currentDay: quote.day },
        pendingOrders: [],
        contract: contract as OptionContract,
        quote: quote as OptionQuote,
        side: "buy",
        quantity: 1,
      }),
    ).toThrow();
  });

  it.each([
    ["blank contract id", createContract({ id: " " }), createQuote()],
    ["blank contract code", createContract({ code: "" }), createQuote()],
    ["blank underlying ticker", createContract({ underlyingTicker: "" }), createQuote()],
    ["invalid strike", createContract({ strike: Number.NaN }), createQuote()],
    ["nonpositive strike", createContract({ strike: 0 }), createQuote()],
    ["invalid expiration", createContract({ expirationDay: 1.5 }), createQuote()],
    ["blank quote id", createContract(), createQuote({ id: "" })],
    ["invalid underlying price", createContract(), createQuote({ underlyingPrice: Number.NaN })],
    ["invalid theoretical price", createContract(), createQuote({ theoreticalPrice: Number.POSITIVE_INFINITY })],
    ["invalid intrinsic value", createContract(), createQuote({ intrinsicValue: Number.NaN })],
    ["invalid time value", createContract(), createQuote({ timeValue: Number.NEGATIVE_INFINITY })],
    ["invalid delta", createContract(), createQuote({ delta: Number.NaN })],
    ["invalid theta", createContract(), createQuote({ theta: Number.POSITIVE_INFINITY })],
    ["invalid volatility", createContract(), createQuote({ volatilityAnnual: Number.NaN })],
    ["negative volatility", createContract(), createQuote({ volatilityAnnual: -0.01 })],
  ])("rejects corrupt metadata: %s", (_label, contract, quote) => {
    let idCalls = 0;

    expect(() =>
      applyOptionMarketOrder({
        account: createAccount(),
        pendingOrders: [],
        contract: contract as OptionContract,
        quote: quote as OptionQuote,
        side: "buy",
        quantity: 1,
        idFactory: () => {
          idCalls += 1;
          return "unexpected";
        },
      }),
    ).toThrow();
    expect(idCalls).toBe(0);
  });

  it("does not mutate the account or an existing position", () => {
    const opened = execute(createAccount(), "buy", 2, 2);
    const originalAccount = opened.account;
    const originalPosition = originalAccount.positions[0];

    const result = execute(originalAccount, "sell", 1, 3);

    expect(originalAccount.positions[0]).toBe(originalPosition);
    expect(originalPosition).toMatchObject({ quantity: 2, lastPrice: 2 });
    expect(result.account).not.toBe(originalAccount);
    expect(result.account.positions[0]).not.toBe(originalPosition);
  });

  it("returns option order and timeline metadata with signed cash impact", () => {
    const result = execute(createAccount(), "sell", 3, 2.25);

    expect(result.order).toEqual({
      id: "order-fixed",
      simulationId: "simulation-1",
      accountId: "account-1",
      day: 5,
      side: "sell",
      ticker: "PETR4-C32-D30",
      assetClass: "call",
      quantity: 3,
      price: 2.25,
      grossValue: 6.75,
      optionContractId: "option-petr4-call-32-day-30",
      createdAt: CREATED_AT,
    });
    expect(result.event).toMatchObject({
      id: "event-fixed",
      kind: "order_executed",
      cashImpact: 6.75,
      portfolioValueAfter: 1000,
      metadata: {
        optionContractId: "option-petr4-call-32-day-30",
        underlyingTicker: "PETR4",
        strike: 32,
        expirationDay: 30,
        side: "sell",
        quantity: 3,
        price: 2.25,
        grossValue: 6.75,
      },
    });
  });
});
