import { describe, expect, it } from "vitest";
import type { SimulatedAccount, TimelineEvent } from "../account/accountTypes";
import { resolveOperationalMarketFocusTicker } from "../ui/operationalMarketFocus";

const createdAt = "2026-07-20T12:00:00.000Z";

function createAccount(overrides: Partial<SimulatedAccount> = {}): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta simulada",
    initialCapital: 50000,
    cashBalance: 50000,
    currentDay: 60,
    positions: [],
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

function createEvent(overrides: Partial<TimelineEvent> = {}): TimelineEvent {
  return {
    id: "event-1",
    simulationId: "simulation-1",
    accountId: "account-1",
    day: 0,
    kind: "order_executed",
    label: "Evento operacional",
    detail: "",
    cashImpact: 0,
    portfolioValueAfter: null,
    createdAt,
    metadata: {},
    ...overrides,
  };
}

describe("resolveOperationalMarketFocusTicker", () => {
  it("restores VALE3 from the most recent persisted option event", () => {
    const result = resolveOperationalMarketFocusTicker({
      account: createAccount(),
      events: [
        createEvent({
          id: "sell-call-vale3",
          day: 30,
          createdAt: "2026-07-20T12:30:00.000Z",
          metadata: { underlyingTicker: "VALE3", optionType: "call", side: "sell" },
        }),
        createEvent({
          id: "exercise-vale3",
          kind: "option_exercised",
          day: 60,
          createdAt: "2026-07-20T13:00:00.000Z",
          metadata: { underlyingTicker: "VALE3", optionType: "call" },
        }),
      ],
      availableTickers: ["PETR4", "VALE3"],
      fallbackTicker: "PETR4",
    });

    expect(result).toBe("VALE3");
  });

  it("prefers underlyingTicker over ticker from the same event", () => {
    const result = resolveOperationalMarketFocusTicker({
      account: createAccount(),
      events: [createEvent({
        metadata: { underlyingTicker: " vale3 ", ticker: "PETR4" },
      })],
      availableTickers: ["PETR4", "VALE3"],
      fallbackTicker: "PETR4",
    });

    expect(result).toBe("VALE3");
  });

  it("ignores events from another account, another simulation, the future and outside the catalog", () => {
    const result = resolveOperationalMarketFocusTicker({
      account: createAccount({ currentDay: 10 }),
      events: [
        createEvent({ id: "valid", day: 1, metadata: { ticker: "PETR4" } }),
        createEvent({ id: "other-account", day: 10, accountId: "account-2", metadata: { ticker: "VALE3" } }),
        createEvent({ id: "other-simulation", day: 10, simulationId: "simulation-2", metadata: { ticker: "VALE3" } }),
        createEvent({ id: "future", day: 11, metadata: { ticker: "VALE3" } }),
        createEvent({ id: "outside-catalog", day: 10, metadata: { ticker: "BBDC4" } }),
      ],
      availableTickers: ["PETR4", "VALE3"],
      fallbackTicker: "VALE3",
    });

    expect(result).toBe("PETR4");
  });

  it("breaks event recency ties by day, createdAt and id", () => {
    const result = resolveOperationalMarketFocusTicker({
      account: createAccount(),
      events: [
        createEvent({ id: "z-before", day: 59, createdAt: "2026-07-20T13:00:00.000Z", metadata: { ticker: "PETR4" } }),
        createEvent({ id: "a-earlier", day: 60, createdAt: "2026-07-20T12:59:59.000Z", metadata: { ticker: "PETR4" } }),
        createEvent({ id: "a", day: 60, createdAt: "2026-07-20T13:00:00.000Z", metadata: { ticker: "PETR4" } }),
        createEvent({ id: "b", day: 60, createdAt: "2026-07-20T13:00:00.000Z", metadata: { ticker: "VALE3" } }),
      ],
      availableTickers: ["PETR4", "VALE3"],
      fallbackTicker: "PETR4",
    });

    expect(result).toBe("VALE3");
  });

  it("uses a valid normalized fallback when no event can restore the focus", () => {
    const result = resolveOperationalMarketFocusTicker({
      account: createAccount(),
      events: [createEvent({ metadata: { ticker: "BBDC4" } })],
      availableTickers: ["PETR4", "VALE3"],
      fallbackTicker: " vale3 ",
    });

    expect(result).toBe("VALE3");
  });

  it("uses the first normalized catalog ticker when the fallback is invalid", () => {
    const result = resolveOperationalMarketFocusTicker({
      account: createAccount(),
      events: [],
      availableTickers: [" vale3 ", "PETR4"],
      fallbackTicker: "BBDC4",
    });

    expect(result).toBe("VALE3");
  });

  it("does not mutate events or catalog tickers", () => {
    const account = createAccount();
    const events = [
      createEvent({ id: "a", day: 60, metadata: { ticker: "PETR4" } }),
      createEvent({ id: "b", day: 60, metadata: { ticker: "VALE3" } }),
    ];
    const availableTickers = [" vale3 ", "PETR4"];
    const original = structuredClone({ account, events, availableTickers });

    resolveOperationalMarketFocusTicker({
      account,
      events,
      availableTickers,
      fallbackTicker: "PETR4",
    });

    expect({ account, events, availableTickers }).toEqual(original);
  });
});
