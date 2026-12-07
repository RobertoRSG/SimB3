import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MainSimulationView } from "./MainSimulationView";

describe("MainSimulationView", () => {
  it("renders the dominant simulation result área and highlights", () => {
    const markup = renderToStaticMarkup(
      <MainSimulationView
        selectedDay={10}
        onDaySelect={() => undefined}
        chart={{
          scenarioName: "Crise e recuperação",
          pricePath: [{ day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 }],
          portfolioValuations: [{ portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 }],
          bestPoint: { portfolioId: "portfolio-1", day: 2, value: 3350, pnl: 150 },
          worstPoint: { portfolioId: "portfolio-1", day: 1, value: 3000, pnl: -200 },
          finalPoint: { portfolioId: "portfolio-1", day: 2, value: 3350, pnl: 150 },
        }}
      />,
    );

    expect(markup).toContain("Evolução da simulação");
    expect(markup).toContain("Crise e recuperação");
    expect(markup).toContain("Ponto final");
    expect(markup).toContain("Melhor ponto");
    expect(markup).toContain("Pior ponto");
    expect(markup).toContain("R$ 150,00");
    expect(markup).toContain("-R$ 200,00");
  });
});
