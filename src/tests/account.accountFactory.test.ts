import { describe, expect, it } from "vitest";
import {
  createInitialAccountEvent,
  createSimulatedAccount,
} from "../account/accountFactory";

describe("account factory", () => {
  it("creates a simulated account with initial capital as cash", () => {
    const account = createSimulatedAccount({
      simulationId: "sim-1",
      initialCapital: 50000,
      createdAt: "2026-06-08T12:00:00.000Z",
    });

    expect(account).toMatchObject({
      simulationId: "sim-1",
      initialCapital: 50000,
      cashBalance: 50000,
      currentDay: 0,
      positions: [],
    });
    expect(account.id).toMatch(/^account-/);
  });

  it("normalizes fractional-cent initial capital consistently", () => {
    const account = createSimulatedAccount({
      simulationId: "sim-1",
      initialCapital: 100.005,
      createdAt: "2026-06-08T12:00:00.000Z",
    });
    const event = createInitialAccountEvent({
      simulationId: "sim-1",
      accountId: "account-1",
      initialCapital: 100.005,
      createdAt: "2026-06-08T12:00:00.000Z",
    });

    expect(account.initialCapital).toBe(100.01);
    expect(account.cashBalance).toBe(100.01);
    expect(event.cashImpact).toBe(100.01);
    expect(event.portfolioValueAfter).toBe(100.01);
    expect(event.metadata).toEqual({ initialCapital: 100.01 });
  });

  it("rounds decimal half values like 1.005 up to the next cent consistently", () => {
    const account = createSimulatedAccount({
      simulationId: "sim-1",
      initialCapital: 1.005,
      createdAt: "2026-06-08T12:00:00.000Z",
    });
    const event = createInitialAccountEvent({
      simulationId: "sim-1",
      accountId: "account-1",
      initialCapital: 1.005,
      createdAt: "2026-06-08T12:00:00.000Z",
    });

    expect(account.initialCapital).toBe(1.01);
    expect(account.cashBalance).toBe(1.01);
    expect(event.cashImpact).toBe(1.01);
    expect(event.portfolioValueAfter).toBe(1.01);
    expect(event.metadata).toEqual({ initialCapital: 1.01 });
  });

  it("rejects non-positive initial capital", () => {
    expect(() =>
      createSimulatedAccount({
        simulationId: "sim-1",
        initialCapital: 0,
        createdAt: "2026-06-08T12:00:00.000Z",
      }),
    ).toThrow("Initial capital must be greater than zero.");
  });

  it("rejects initial capital that normalizes to zero for the account", () => {
    expect(() =>
      createSimulatedAccount({
        simulationId: "sim-1",
        initialCapital: 0.001,
        createdAt: "2026-06-08T12:00:00.000Z",
      }),
    ).toThrow("Initial capital must be greater than zero.");
  });

  it("creates an initial account event", () => {
    const event = createInitialAccountEvent({
      simulationId: "sim-1",
      accountId: "account-1",
      initialCapital: 50000,
      createdAt: "2026-06-08T12:00:00.000Z",
    });

    expect(event).toMatchObject({
      simulationId: "sim-1",
      accountId: "account-1",
      day: 0,
      kind: "account_created",
      label: "Capital inicial definido",
      cashImpact: 50000,
    });
  });

  it("rejects non-positive initial capital for the initial account event", () => {
    expect(() =>
      createInitialAccountEvent({
        simulationId: "sim-1",
        accountId: "account-1",
        initialCapital: 0,
        createdAt: "2026-06-08T12:00:00.000Z",
      }),
    ).toThrow("Initial capital must be greater than zero.");
  });

  it("rejects initial capital that normalizes to zero for the initial account event", () => {
    expect(() =>
      createInitialAccountEvent({
        simulationId: "sim-1",
        accountId: "account-1",
        initialCapital: 0.001,
        createdAt: "2026-06-08T12:00:00.000Z",
      }),
    ).toThrow("Initial capital must be greater than zero.");
  });

  it("rejects non-finite initial capital for the initial account event", () => {
    expect(() =>
      createInitialAccountEvent({
        simulationId: "sim-1",
        accountId: "account-1",
        initialCapital: Number.NaN,
        createdAt: "2026-06-08T12:00:00.000Z",
      }),
    ).toThrow("Initial capital must be greater than zero.");
  });
});
