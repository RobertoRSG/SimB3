import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TemporalRunViewModel } from "../runViewModel";
import { ReplayPanel } from "./ReplayPanel";

const temporalRun: TemporalRunViewModel = {
  assumptionRevisionId: "assumption-revision-0",
  riskFreeRate: 0.105,
  scenarioName: "Crise e recuperação",
  pricePath: [
    { day: 0, underlyingPrice: 32, volatilityAnnual: 0.5 },
    { day: 30, underlyingPrice: 35, volatilityAnnual: 0.5 },
  ],
  portfolioValuations: [
    { portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 },
    { portfolioId: "portfolio-1", day: 30, value: 3520, pnl: 320 },
  ],
  summary: { finalPnl: 320, minPnl: 0, maxPnl: 320 },
};

describe("ReplayPanel", () => {
  it("renders replay metrics and the temporal chart container", () => {
    const markup = renderToStaticMarkup(<ReplayPanel temporalRun={temporalRun} />);

    expect(markup).toContain("Replay");
    expect(markup).toContain("Crise e recuperação");
    expect(markup).toContain("Resultado final");
    expect(markup).toContain("R$ 320,00");
    expect(markup).toContain("temporal-chart");
  });
});
