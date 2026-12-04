import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SimulationDayIndicator } from "./SimulationDayIndicator";

describe("SimulationDayIndicator", () => {
  it("shows the current day, segment total and a progress fill matching the ratio", () => {
    const markup = renderToStaticMarkup(
      <SimulationDayIndicator currentDay={18} endDay={30} />,
    );

    expect(markup).toContain("simulation-day-indicator");
    expect(markup).toContain("Dia da simulacao");
    expect(markup).toContain("18");
    expect(markup).toContain("30");
    expect(markup).toContain('aria-valuenow="18"');
    expect(markup).toContain("width:60%");
  });

  it("shows only the day and no progress bar when there is no active segment", () => {
    const markup = renderToStaticMarkup(
      <SimulationDayIndicator currentDay={0} endDay={null} />,
    );

    expect(markup).toContain("Dia 0");
    expect(markup).not.toContain("aria-valuenow");
  });

  it("clamps the progress fill to 100% when the current day exceeds the segment end", () => {
    const markup = renderToStaticMarkup(
      <SimulationDayIndicator currentDay={40} endDay={30} />,
    );

    expect(markup).toContain("width:100%");
  });
});
