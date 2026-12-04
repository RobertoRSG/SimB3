import { describe, expect, it } from "vitest";
import { createDefaultSimulation } from "../domain/factories";
import {
  buildScenarioRawFields,
  buildScenarioPreviewRows,
  findScenarioForSimulation,
  getGuidedMetadataForScenario,
  hasLocalScenarioEdits,
  parseScenarioRawFields,
  updateScenarioNumberField,
} from "../ui/scenarioViewModel";

describe("scenarioViewModel", () => {
  it("defaults a simulation without scenarioId to calm_sideways", () => {
    const simulation = createDefaultSimulation();

    expect(findScenarioForSimulation(simulation).kind).toBe("calm_sideways");
  });

  it("selects vol_crush when the simulation scenarioId matches the preset", () => {
    const simulation = {
      ...createDefaultSimulation(),
      scenarioId: "scenario-vol_crush",
    };

    expect(findScenarioForSimulation(simulation).kind).toBe("vol_crush");
  });

  it("returns guided metadata for the selected scenario", () => {
    const scenario = findScenarioForSimulation({
      ...createDefaultSimulation(),
      scenarioId: "scenario-crisis_recovery",
    });

    expect(getGuidedMetadataForScenario(scenario)).toMatchObject({
      title: "Choque de mercado tipo Covid",
      expectedBehavior:
        "Preco cai com forca, volatilidade sobe e o caminho tenta se recuperar.",
      volatilityRead: "Volatilidade sobe no estresse e ajuda a revelar drawdown teorico.",
      eventMarker: "Choque negativo no inicio do periodo.",
      disclaimer: expect.stringContaining("Nao usa dados historicos reais"),
    });
  });

  it("builds preview rows from day 0 through the final day and reflects vol crush", () => {
    const scenario = findScenarioForSimulation({
      ...createDefaultSimulation(),
      scenarioId: "scenario-vol_crush",
    });

    const rows = buildScenarioPreviewRows(scenario, 100);

    expect(rows[0]).toEqual({
      day: 0,
      underlyingPrice: 100,
      volatilityAnnual: 0.36,
    });
    expect(rows.some((row) => row.day === scenario.durationDays)).toBe(true);
    expect(rows.find((row) => row.day === 1)?.volatilityAnnual).toBe(0.198);
  });

  it("represents invalid nullable numeric edits as null", () => {
    const scenario = findScenarioForSimulation(createDefaultSimulation());

    const next = updateScenarioNumberField(scenario, "shockDay", "");

    expect(next.shockDay).toBeNull();
  });

  it("parses percentage edits into decimal scenario values", () => {
    const scenario = findScenarioForSimulation(createDefaultSimulation());

    const next = updateScenarioNumberField(scenario, "shockPercent", "-12");

    expect(next.shockPercent).toBe(-0.12);
  });

  it("builds raw input text without losing editable percentage units", () => {
    const scenario = findScenarioForSimulation({
      ...createDefaultSimulation(),
      scenarioId: "scenario-vol_crush",
    });

    expect(buildScenarioRawFields(scenario)).toMatchObject({
      volatilityAnnual: "36",
      shockDay: "",
      volatilityShiftPercent: "-45",
    });
  });

  it("preserves partial raw numeric input while parsing preview separately", () => {
    const scenario = findScenarioForSimulation(createDefaultSimulation());
    const rawFields = {
      ...buildScenarioRawFields(scenario),
      shockPercent: "-",
    };

    expect(rawFields.shockPercent).toBe("-");
    expect(parseScenarioRawFields(scenario, rawFields).shockPercent).toBeNaN();
  });

  it("parses blank nullable raw fields as null for preview", () => {
    const scenario = findScenarioForSimulation(createDefaultSimulation());
    const rawFields = {
      ...buildScenarioRawFields(scenario),
      shockDay: "",
    };

    expect(parseScenarioRawFields(scenario, rawFields).shockDay).toBeNull();
  });

  it("detects local scenario edits against the selected preset values", () => {
    const scenario = findScenarioForSimulation(createDefaultSimulation());
    const edited = parseScenarioRawFields(scenario, {
      ...buildScenarioRawFields(scenario),
      driftAnnual: "1.5",
    });

    expect(hasLocalScenarioEdits(scenario, scenario)).toBe(false);
    expect(hasLocalScenarioEdits(scenario, edited)).toBe(true);
  });
});
