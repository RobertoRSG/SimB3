import { describe, expect, it } from "vitest";
import type {
  SimulatedAccount,
  SimulatedPosition,
  TimelineEvent,
} from "../account/accountTypes";
import {
  advanceSyntheticTime,
  appendTimelineEvent,
} from "../account/timeline";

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
    name: "PETR4 sintetica",
    assetClass: "stock",
    sector: "Energia",
    quantity: 100,
    averagePrice: 32,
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

function createEvent(overrides: Partial<TimelineEvent>): TimelineEvent {
  return {
    id: "event-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 0,
    kind: "note",
    label: "Nota",
    detail: "Evento sintetico.",
    cashImpact: 0,
    portfolioValueAfter: null,
    createdAt: CREATED_AT,
    metadata: {},
    ...overrides,
  };
}

describe("account timeline", () => {
  it("appends events ordered by day and createdAt using the plan example", () => {
    const existingEvents = [
      createEvent({
        id: "event-day-90-late",
        day: 90,
        createdAt: "2026-06-08T12:02:00.000Z",
      }),
      createEvent({
        id: "event-day-0",
        day: 0,
        createdAt: "2026-06-08T12:00:00.000Z",
      }),
    ];
    const newEvent = createEvent({
      id: "event-day-90-early",
      day: 90,
      createdAt: "2026-06-08T12:01:00.000Z",
    });

    const result = appendTimelineEvent(existingEvents, newEvent);

    expect(result.map((event) => event.id)).toEqual([
      "event-day-0",
      "event-day-90-early",
      "event-day-90-late",
    ]);
    expect(existingEvents.map((event) => event.id)).toEqual([
      "event-day-90-late",
      "event-day-0",
    ]);
  });

  it("advances synthetic time and creates a time advanced event", () => {
    const account = createAccount({
      initialCapital: 50000,
      cashBalance: 50000,
    });

    const result = advanceSyntheticTime({
      account,
      days: 90,
      createdAt: "2026-06-08T13:00:00.000Z",
    });

    expect(result.account.currentDay).toBe(90);
    expect(result.account.updatedAt).toBe("2026-06-08T13:00:00.000Z");
    expect(result.event).toMatchObject({
      simulationId: account.simulationId,
      accountId: account.id,
      day: 90,
      kind: "time_advanced",
      label: "Tempo avancado",
      detail: "Simulacao avancou 90 dias sinteticos.",
      cashImpact: 0,
      portfolioValueAfter: 50000,
      createdAt: "2026-06-08T13:00:00.000Z",
      metadata: { days: 90 },
    });
    expect(result.event.id).toMatch(/^event-/);
  });

  it("rejects days equal to zero with the exact message", () => {
    const account = createAccount({});

    expect(() =>
      advanceSyntheticTime({
        account,
        days: 0,
        createdAt: "2026-06-08T13:00:00.000Z",
      }),
    ).toThrow("Days to advance must be greater than zero.");
  });

  it("does not mutate the original account or positions when advancing time", () => {
    const position = createPosition({ updatedAtDay: 5 });
    const account = createAccount({
      currentDay: 10,
      positions: [position],
    });

    const result = advanceSyntheticTime({
      account,
      days: 15,
      createdAt: "2026-06-08T13:00:00.000Z",
    });

    expect(account.currentDay).toBe(10);
    expect(account.updatedAt).toBe(CREATED_AT);
    expect(account.positions[0]).toBe(position);
    expect(account.positions[0].updatedAtDay).toBe(5);
    expect(result.account.positions[0]).not.toBe(position);
    expect(result.account.positions[0].updatedAtDay).toBe(25);
  });
});
