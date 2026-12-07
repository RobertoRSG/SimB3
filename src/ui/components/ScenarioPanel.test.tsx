import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createDefaultSimulation } from "../../domain/factories";
import { ScenarioPanel } from "./ScenarioPanel";

describe("ScenarioPanel", () => {
  it("shows guided scenario behavior, volatility read, and event marker", () => {
    const simulation = {
      ...createDefaultSimulation(),
      scenarioId: "scenario-crisis_recovery",
    };

    const markup = renderToStaticMarkup(
      <ScenarioPanel
        simulation={simulation}
        initialPrice={simulation.baseAsset.initialPrice}
        onScenarioChange={() => undefined}
      />,
    );

    expect(markup).toContain("Choque de mercado tipo Covid");
    expect(markup).toContain(
      "Preço cai com força, volatilidade sobe e o caminho tenta se recuperar.",
    );
    expect(markup).toContain(
      "Volatilidade sobe no estresse e ajuda a revelar drawdown teórico.",
    );
    expect(markup).toContain("Choque negativo no início do período.");
  });
});
