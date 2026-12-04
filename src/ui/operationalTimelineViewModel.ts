import type { TimelineEvent } from "../account/accountTypes";
import { formatCurrency } from "./formatters";

export interface OperationalTimelineViewModel {
  events: Array<{
    id: string;
    dayLabel: string;
    label: string;
    detail: string;
    cashImpact: string;
    portfolioValueAfter: string;
  }>;
}

export function buildOperationalTimelineViewModel(
  events: TimelineEvent[],
): OperationalTimelineViewModel {
  return {
    events: [...events]
      .sort((first, second) => first.day - second.day || first.createdAt.localeCompare(second.createdAt))
      .map((event) => ({
        id: event.id,
        dayLabel: `Dia ${event.day}`,
        label: event.label,
        detail: event.detail,
        cashImpact: formatCurrency(event.cashImpact),
        portfolioValueAfter:
          event.portfolioValueAfter === null ? "-" : formatCurrency(event.portfolioValueAfter),
      })),
  };
}
