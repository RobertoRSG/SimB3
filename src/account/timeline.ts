import { createLocalId } from "../domain/ids";
import { calculateAccountEquity } from "./accountValuation";
import type { SimulatedAccount, TimelineEvent } from "./accountTypes";

export function appendTimelineEvent(
  events: TimelineEvent[],
  event: TimelineEvent,
): TimelineEvent[] {
  return [...events, event].sort(compareTimelineEvents);
}

export function advanceSyntheticTime({
  account,
  days,
  createdAt = new Date().toISOString(),
}: {
  account: SimulatedAccount;
  days: number;
  createdAt?: string;
}): { account: SimulatedAccount; event: TimelineEvent } {
  if (!Number.isInteger(days) || days <= 0) {
    throw new Error("Days to advance must be greater than zero.");
  }

  const nextCurrentDay = account.currentDay + days;
  const nextAccount: SimulatedAccount = {
    ...account,
    currentDay: nextCurrentDay,
    updatedAt: createdAt,
    positions: account.positions.map((position) => ({
      ...position,
      updatedAtDay: nextCurrentDay,
    })),
  };

  return {
    account: nextAccount,
    event: {
      id: createLocalId("event"),
      simulationId: account.simulationId,
      accountId: account.id,
      day: nextCurrentDay,
      kind: "time_advanced",
      label: "Tempo avancado",
      detail: `Simulacao avancou ${days} dias sinteticos.`,
      cashImpact: 0,
      portfolioValueAfter: calculateAccountEquity(nextAccount),
      createdAt,
      metadata: { days },
    },
  };
}

function compareTimelineEvents(first: TimelineEvent, second: TimelineEvent) {
  if (first.day !== second.day) {
    return first.day - second.day;
  }

  return first.createdAt.localeCompare(second.createdAt);
}
