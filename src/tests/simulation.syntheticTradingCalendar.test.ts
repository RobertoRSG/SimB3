import { describe, expect, it } from "vitest";
import {
  buildSyntheticTradingDate,
  formatSyntheticTradingDate,
} from "../simulation/syntheticTradingCalendar";

describe("synthetic trading calendar", () => {
  it("maps simulation days to deterministic weekdays from the creation date", () => {
    const createdAt = "2026-08-27T14:00:00.000Z";

    expect(buildSyntheticTradingDate(createdAt, 0)).toBe("2026-08-27");
    expect(buildSyntheticTradingDate(createdAt, 1)).toBe("2026-08-28");
    expect(buildSyntheticTradingDate(createdAt, 2)).toBe("2026-08-31");
    expect(buildSyntheticTradingDate(createdAt, 3)).toBe("2026-09-01");
  });

  it("keeps day zero on a weekend but advances later days to weekdays", () => {
    const createdAt = "2026-08-29T12:00:00.000Z";

    expect(buildSyntheticTradingDate(createdAt, 0)).toBe("2026-08-29");
    expect(buildSyntheticTradingDate(createdAt, 1)).toBe("2026-08-31");
  });

  it("anchors the synthetic session to the São Paulo calendar date", () => {
    expect(buildSyntheticTradingDate("2026-08-28T00:30:00.000Z", 0)).toBe(
      "2026-08-27",
    );
  });

  it("normalizes invalid inputs to a stable epoch and formats pt-BR without timezone drift", () => {
    expect(buildSyntheticTradingDate("invalid", -9)).toBe("1970-01-01");
    expect(formatSyntheticTradingDate("2026-08-31")).toBe("31/08/2026");
  });
});
