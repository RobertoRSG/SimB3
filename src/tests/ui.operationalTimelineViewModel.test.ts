import { describe, expect, it } from "vitest";
import type { TimelineEvent } from "../account/accountTypes";
import { buildOperationalTimelineViewModel } from "../ui/operationalTimelineViewModel";

const events: TimelineEvent[] = [
  {
    id: "event-2",
    simulationId: "sim-1",
    accountId: "account-1",
    day: 90,
    kind: "time_advanced",
    label: "Tempo avancado",
    detail: "Simulacao avancou 90 dias sinteticos.",
    cashImpact: 0,
    portfolioValueAfter: 51000,
    createdAt: "2026-06-08T12:01:00.000Z",
    metadata: {},
  },
  {
    id: "event-1",
    simulationId: "sim-1",
    accountId: "account-1",
    day: 0,
    kind: "account_created",
    label: "Capital inicial definido",
    detail: "Saldo inicial.",
    cashImpact: 50000,
    portfolioValueAfter: 50000,
    createdAt: "2026-06-08T12:00:00.000Z",
    metadata: {},
  },
];

describe("buildOperationalTimelineViewModel", () => {
  it("sorts and formats timeline events", () => {
    const viewModel = buildOperationalTimelineViewModel(events);

    expect(viewModel.events.map((event) => event.dayLabel)).toEqual(["Dia 0", "Dia 90"]);
    expect(viewModel.events[1].portfolioValueAfter).toBe("R$ 51.000,00");
  });

  it("formats null portfolio value as a dash without mutating input events", () => {
    const eventWithNullValue: TimelineEvent = {
      ...events[0],
      id: "event-3",
      day: 45,
      createdAt: "2026-06-08T12:00:30.000Z",
      portfolioValueAfter: null,
    };
    const input = [events[0], eventWithNullValue];

    expect(buildOperationalTimelineViewModel(input).events[0]).toMatchObject({
      id: "event-3",
      portfolioValueAfter: "-",
    });
    expect(input.map((event) => event.id)).toEqual(["event-2", "event-3"]);
  });
});
