import { describe, expect, it } from "vitest";
import type {
  AccountCheckpoint,
  SimulatedAccount,
  SimulatedPosition,
} from "../account/accountTypes";
import {
  compareCheckpoints,
  createAccountCheckpoint,
} from "../account/checkpoint";

const CREATED_AT = "2026-06-08T12:00:00.000Z";

function createAccount(overrides: Partial<SimulatedAccount>): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Carteira simulada",
    initialCapital: 50000,
    cashBalance: 50000,
    currentDay: 0,
    positions: [],
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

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
    averagePrice: 35,
    lastPrice: 35,
    volatilityAnnual: 0.32,
    driftAnnual: 0.06,
    openedAtDay: 0,
    updatedAtDay: 0,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
    ...overrides,
  };
}

function createCheckpoint(
  overrides: Partial<AccountCheckpoint>,
): AccountCheckpoint {
  return {
    id: "checkpoint-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 0,
    name: "Início",
    cashBalance: 50000,
    equity: 50000,
    positionsValue: 0,
    positionCount: 0,
    createdAt: CREATED_AT,
    ...overrides,
  };
}

describe("account checkpoint", () => {
  it("creates an account snapshot from the plan example", () => {
    const account = createAccount({
      cashBalance: 10000,
      currentDay: 90,
      positions: [
        createPosition({
          ticker: "PETR4",
          name: "PETR4 sintética",
          quantity: 1000,
          lastPrice: 35,
        }),
      ],
    });

    const checkpoint = createAccountCheckpoint({
      account,
      name: " Depois de 90 dias ",
      createdAt: "2026-06-08T13:00:00.000Z",
    });

    expect(checkpoint).toMatchObject({
      simulationId: "simulation-1",
      accountId: "account-1",
      day: 90,
      name: "Depois de 90 dias",
      cashBalance: 10000,
      positionsValue: 35000,
      equity: 45000,
      positionCount: 1,
      createdAt: "2026-06-08T13:00:00.000Z",
    });
    expect(checkpoint.id).toMatch(/^checkpoint-/);
  });

  it("compares two checkpoints from initial capital to a later account state", () => {
    const initial = createCheckpoint({
      day: 0,
      cashBalance: 50000,
      equity: 50000,
      positionsValue: 0,
      positionCount: 0,
    });
    const later = createCheckpoint({
      day: 90,
      cashBalance: 10000,
      equity: 45000,
      positionsValue: 35000,
      positionCount: 1,
    });

    expect(compareCheckpoints(initial, later)).toEqual({
      fromDay: 0,
      toDay: 90,
      equityChange: -5000,
      equityChangePercent: -0.1,
      cashChange: -40000,
      positionCountChange: 1,
    });
  });

  it("rejects blank checkpoint names with the exact message", () => {
    const account = createAccount({});

    expect(() =>
      createAccountCheckpoint({
        account,
        name: "   ",
        createdAt: "2026-06-08T13:00:00.000Z",
      }),
    ).toThrow("Checkpoint name is required.");
  });

  it("returns null equityChangePercent when the first checkpoint has zero equity", () => {
    const first = createCheckpoint({
      equity: 0,
    });
    const second = createCheckpoint({
      equity: 100,
    });

    expect(compareCheckpoints(first, second).equityChangePercent).toBeNull();
  });

  it("rounds 1.005-style cash, equity and cash changes consistently", () => {
    const checkpoint = createAccountCheckpoint({
      account: createAccount({
        cashBalance: 1.005,
        positions: [
          createPosition({
            quantity: 1,
            lastPrice: 1.005,
          }),
        ],
      }),
      name: "Arredondamento",
      createdAt: "2026-06-08T13:00:00.000Z",
    });
    const first = createCheckpoint({
      cashBalance: 1.005,
      equity: 1.005,
    });
    const second = createCheckpoint({
      cashBalance: 2.01,
      equity: 2.01,
    });

    expect(checkpoint.cashBalance).toBe(1.01);
    expect(checkpoint.positionsValue).toBe(1.01);
    expect(checkpoint.equity).toBe(2.02);
    expect(compareCheckpoints(first, second)).toMatchObject({
      equityChange: 1.01,
      cashChange: 1.01,
    });
  });

  it("rounds negative 1.005-style cash and equity deltas away from zero", () => {
    const first = createCheckpoint({
      cashBalance: 2.01,
      equity: 2.01,
    });
    const second = createCheckpoint({
      cashBalance: 1.005,
      equity: 1.005,
    });

    expect(compareCheckpoints(first, second)).toMatchObject({
      equityChange: -1.01,
      cashChange: -1.01,
    });
  });

  it("rounds negative checkpoint ratio half cases symmetrically", () => {
    const first = createCheckpoint({
      equity: 10000,
    });
    const second = createCheckpoint({
      equity: 8992.5,
    });

    expect(compareCheckpoints(first, second).equityChangePercent).toBe(-0.1008);
  });

  it("preserves tricky cent rounding for checkpoint-owned cash values", () => {
    const checkpoint = createAccountCheckpoint({
      account: createAccount({
        cashBalance: 10.075,
      }),
      name: "Valor truncado",
      createdAt: "2026-06-08T13:00:00.000Z",
    });

    expect(checkpoint.cashBalance).toBe(10.08);
    expect(
      compareCheckpoints(
        createCheckpoint({ cashBalance: 20.15, equity: 20.15 }),
        createCheckpoint({ cashBalance: 10.075, equity: 10.075 }),
      ),
    ).toMatchObject({
      cashChange: -10.08,
      equityChange: -10.08,
    });
  });

  it("rounds tiny finite cash and equity deltas to zero instead of NaN", () => {
    const first = createCheckpoint({
      cashBalance: 0,
      equity: 0,
    });
    const tinyPositive = createCheckpoint({
      cashBalance: 1e-7,
      equity: 1e-7,
    });
    const tinyNegative = createCheckpoint({
      cashBalance: -1e-7,
      equity: -1e-7,
    });

    const positiveComparison = compareCheckpoints(first, tinyPositive);
    const negativeComparison = compareCheckpoints(first, tinyNegative);

    expect(Number.isNaN(positiveComparison.cashChange)).toBe(false);
    expect(Number.isNaN(positiveComparison.equityChange)).toBe(false);
    expect(Number.isNaN(negativeComparison.cashChange)).toBe(false);
    expect(Number.isNaN(negativeComparison.equityChange)).toBe(false);
    expect(positiveComparison).toMatchObject({
      cashChange: 0,
      equityChange: 0,
    });
    expect(negativeComparison).toMatchObject({
      cashChange: 0,
      equityChange: 0,
    });
  });
});
