import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Portfolio } from "../../domain/types";
import { SummaryPanel } from "./SummaryPanel";

const portfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: "simulation-1",
  name: "Carteira",
  createdAt: "2026-07-21T00:00:00.000Z",
  updatedAt: "2026-07-21T00:00:00.000Z",
  legs: [],
};

describe("SummaryPanel", () => {
  it("links the payoff summary to the exact guide topic", () => {
    const markup = renderToStaticMarkup(
      <SummaryPanel
        portfolio={portfolio}
        currentPrice={32}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain("portfolio-initial-cost-payoff");
  });
});
