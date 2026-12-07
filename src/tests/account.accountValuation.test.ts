import { describe, expect, it } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import {
  calculateAccountAllocation,
  calculateAccountEquity,
  calculatePositionValue,
  calculatePositionsValue,
} from "../account/accountValuation";

function createPosition(
  overrides: Partial<SimulatedPosition>,
): SimulatedPosition {
  return {
    id: "position-1",
    accountId: "account-1",
    ticker: "PETR4",
    name: "PETR4 sintética",
    assetClass: "stock",
    sector: "Energia",
    quantity: 1,
    averagePrice: 1,
    lastPrice: 1,
    volatilityAnnual: 0.28,
    driftAnnual: 0.08,
    openedAtDay: 0,
    updatedAtDay: 0,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
    ...overrides,
  };
}

function createAccount(overrides: Partial<SimulatedAccount>): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Carteira simulada",
    initialCapital: 0,
    cashBalance: 0,
    currentDay: 0,
    positions: [],
    createdAt: "2026-06-08T12:00:00.000Z",
    updatedAt: "2026-06-08T12:00:00.000Z",
    ...overrides,
  };
}

describe("account valuation", () => {
  it("includes negative stock and option quantities in equity", () => {
    const account = createAccount({
      cashBalance: 1_000,
      positions: [
        createPosition({ quantity: -10, lastPrice: 32 }),
        createPosition({ assetClass: "call", ticker: "PETR4-C30", quantity: -2, lastPrice: 3 }),
      ],
    });

    expect(calculatePositionsValue(account)).toBe(-326);
    expect(calculateAccountEquity(account)).toBe(674);
  });

  it("calculates position value using quantity and last price rounded to cents", () => {
    const position = createPosition({
      quantity: 500,
      lastPrice: 34,
    });

    expect(calculatePositionValue(position)).toBe(17000);
  });

  it("calculates positions value, account equity and allocation for the plan example", () => {
    const account = createAccount({
      cashBalance: 12000,
      positions: [
        createPosition({
          id: "position-petr4",
          ticker: "PETR4",
          name: "PETR4 sintética",
          sector: "Energia",
          quantity: 500,
          lastPrice: 34,
        }),
        createPosition({
          id: "position-bova11",
          ticker: "BOVA11",
          name: "BOVA11 sintético",
          sector: "Índice",
          quantity: 120,
          lastPrice: 126,
        }),
      ],
    });

    expect(calculatePositionsValue(account)).toBe(32120);
    expect(calculateAccountEquity(account)).toBe(44120);
    expect(calculateAccountAllocation(account)).toEqual([
      {
        ticker: "PETR4",
        name: "PETR4 sintética",
        sector: "Energia",
        value: 17000,
        percent: 0.3853,
      },
      {
        ticker: "BOVA11",
        name: "BOVA11 sintético",
        sector: "Índice",
        value: 15120,
        percent: 0.3427,
      },
      {
        ticker: "CAIXA",
        name: "Saldo em caixa",
        sector: "Caixa",
        value: 12000,
        percent: 0.272,
      },
    ]);
  });

  it("rounds decimal half-cent cases up consistently", () => {
    const account = createAccount({
      cashBalance: 1.005,
      positions: [
        createPosition({
          quantity: 1,
          lastPrice: 1.005,
        }),
      ],
    });

    expect(calculatePositionValue(account.positions[0])).toBe(1.01);
    expect(calculatePositionsValue(account)).toBe(1.01);
    expect(calculateAccountEquity(account)).toBe(2.02);
    expect(calculateAccountAllocation(account).map((row) => row.value)).toEqual([
      1.01,
      1.01,
    ]);
  });

  it("rounds tiny fractional position values to zero instead of non-finite values", () => {
    const position = createPosition({
      quantity: 0.0001,
      lastPrice: 0.001,
    });

    const value = calculatePositionValue(position);

    expect(Number.isFinite(value)).toBe(true);
    expect(value).toBe(0);
  });

  it("omits cash allocation when cash balance is not positive", () => {
    const account = createAccount({
      cashBalance: 0,
      positions: [
        createPosition({
          quantity: 10,
          lastPrice: 10,
        }),
      ],
    });

    expect(calculateAccountAllocation(account)).toEqual([
      {
        ticker: "PETR4",
        name: "PETR4 sintética",
        sector: "Energia",
        value: 100,
        percent: 1,
      },
    ]);
  });

  it("uses zero percent for zero equity instead of non-finite ratios", () => {
    const account = createAccount({
      cashBalance: 0,
      positions: [
        createPosition({
          quantity: 0,
          lastPrice: 34,
        }),
      ],
    });

    expect(calculateAccountEquity(account)).toBe(0);
    expect(calculateAccountAllocation(account)).toEqual([
      {
        ticker: "PETR4",
        name: "PETR4 sintética",
        sector: "Energia",
        value: 0,
        percent: 0,
      },
    ]);
  });
});
