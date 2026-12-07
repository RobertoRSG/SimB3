import { renderToStaticMarkup } from "react-dom/server";
import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { SCENARIO_PRESETS } from "../../simulation/scenarioPresets";
import { ScenarioQuickSwitch } from "./ScenarioQuickSwitch";

describe("ScenarioQuickSwitch", () => {
  it("renders compact scenario context and available presets", () => {
    const selectedPreset = SCENARIO_PRESETS.find(
      (preset) => preset.id === "scenario-crisis_recovery",
    );

    expect(selectedPreset).toBeDefined();

    const markup = renderToStaticMarkup(
      <ScenarioQuickSwitch
        selectedScenarioId={selectedPreset?.id ?? null}
        scenario={{
          title: "Crise e recuperacao",
          context: "Queda rapida e recuperacao parcial.",
          usefulFor: "Testar resistencia.",
          syntheticWarning:
            "Cenario sintetico inspirado em contextos reais. Não usa dados históricos reais nesta versao.",
        }}
        onScenarioChange={vi.fn()}
      />,
    );

    expect(markup).toContain("Cenario");
    expect(markup).toContain("Crise e recuperacao");
    expect(markup).toContain("Alta gradual");
    expect(markup).toContain("Queda de volatilidade");
    expect(markup).toContain("Testar resistencia.");
    expect(markup).toContain("Não usa dados históricos reais");
    expect(markup).not.toContain("Executar ordem");
    expect(markup).not.toContain("recomendamos");
  });

  it("renders calm sideways as the visible fallback when no scenario is selected", () => {
    const markupWithNull = renderToStaticMarkup(
      <ScenarioQuickSwitch
        selectedScenarioId={null}
        scenario={scenario}
        onScenarioChange={vi.fn()}
      />,
    );

    expect(markupWithNull).not.toContain(
      '<option value="" disabled="" selected="">Selecione um cenario</option>',
    );
    expect(markupWithNull).toContain(
      '<option value="scenario-calm_sideways" selected="">Lateral calmo</option>',
    );
  });

  it("renders a sensible placeholder when the selected scenario id is invalid", () => {
    const markupWithInvalidId = renderToStaticMarkup(
      <ScenarioQuickSwitch
        selectedScenarioId="scenario-inexistente"
        scenario={scenario}
        onScenarioChange={vi.fn()}
      />,
    );

    expect(markupWithInvalidId).toContain(
      '<option value="" disabled="" selected="">Selecione um cenario</option>',
    );
  });

  it("calls onScenarioChange with an editable preset copy when the selector changes", () => {
    const onScenarioChange = vi.fn();
    const targetPreset = SCENARIO_PRESETS.find((preset) => preset.id === "scenario-vol_crush");

    expect(targetPreset).toBeDefined();

    const element = ScenarioQuickSwitch({
      selectedScenarioId: "scenario-crisis_recovery",
      scenario,
      onScenarioChange,
    });
    const select = findElementByType(element, "select");

    select.props.onChange({ target: { value: targetPreset?.id } });

    expect(onScenarioChange).toHaveBeenCalledTimes(1);
    expect(onScenarioChange).toHaveBeenCalledWith({ ...targetPreset });
    expect(onScenarioChange.mock.calls[0]?.[0]).not.toBe(targetPreset);
    expect(Object.isFrozen(onScenarioChange.mock.calls[0]?.[0])).toBe(false);
  });
});

const scenario = {
  title: "Crise e recuperacao",
  context: "Queda rapida e recuperacao parcial.",
  usefulFor: "Testar resistencia.",
  syntheticWarning:
    "Cenario sintetico inspirado em contextos reais. Não usa dados históricos reais nesta versao.",
};

function findElementByType(
  node: ReactNode,
  type: string,
): ReactElement<{ onChange: (event: { target: { value: string | undefined } }) => void }> {
  if (isValidElement(node)) {
    if (node.type === type) {
      return node as ReactElement<{
        onChange: (event: { target: { value: string | undefined } }) => void;
      }>;
    }

    const children = (node.props as { children?: ReactNode }).children;
    const childList = Array.isArray(children) ? children : [children];

    for (const child of childList) {
      if (child === undefined || child === null) {
        continue;
      }

      try {
        return findElementByType(child, type);
      } catch {
        // Keep searching siblings.
      }
    }
  }

  throw new Error(`Could not find element of type ${type}`);
}
