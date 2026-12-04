import { describe, expect, it } from "vitest";
import { SCENARIO_PRESETS } from "../simulation/scenarioPresets";
import {
  GUIDED_SCENARIO_DISCLAIMER,
  GUIDED_SCENARIO_METADATA,
  getGuidedScenarioMetadata,
} from "../simulation/guidedScenarioMetadata";

describe("guided scenario metadata", () => {
  it("covers every existing synthetic scenario preset", () => {
    expect(GUIDED_SCENARIO_METADATA.map((item) => item.scenarioId).sort()).toEqual(
      SCENARIO_PRESETS.map((preset) => preset.id).sort(),
    );
  });

  it("keeps the synthetic data disclaimer visible for every scenario", () => {
    expect(GUIDED_SCENARIO_DISCLAIMER).toContain("Nao usa dados historicos reais");
    expect(
      GUIDED_SCENARIO_METADATA.every(
        (item) => item.disclaimer === GUIDED_SCENARIO_DISCLAIMER,
      ),
    ).toBe(true);
  });

  it("returns metadata by scenario id", () => {
    expect(getGuidedScenarioMetadata("scenario-crisis_recovery")).toMatchObject({
      scenarioId: "scenario-crisis_recovery",
      title: "Choque de mercado tipo Covid",
      expectedBehavior:
        "Preco cai com forca, volatilidade sobe e o caminho tenta se recuperar.",
      volatilityRead: "Volatilidade sobe no estresse e ajuda a revelar drawdown teorico.",
      eventMarker: "Choque negativo no inicio do periodo.",
    });
  });
});
