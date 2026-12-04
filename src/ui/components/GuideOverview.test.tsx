// @vitest-environment happy-dom

import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SimulationSettingsViewModel } from "../simulationSettingsViewModel";
import { GuideOverview } from "./GuideOverview";

describe("GuideOverview", () => {
  it("orients the reader with simulation context and three meaningful entry paths", () => {
    const onSectionChange = vi.fn();
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(
      <GuideOverview settings={settings} onSectionChange={onSectionChange} />,
    );

    expect(container.querySelector("h1")?.textContent).toBe("Guia e configurações");
    expect(container.textContent).toContain("Estudo guiado");
    expect(container.textContent).toContain("Dia confirmado 12");
    expect(container.textContent).toContain("5 valores personalizados");
    expect(container.textContent).toContain("Existe futuro reservado");

    const entryTitles = [...container.querySelectorAll(".guide-overview-entry h2")].map(
      (heading) => heading.textContent,
    );
    expect(entryTitles).toEqual([
      "Configurar minha simulação",
      "Entender o simulador",
      "Cálculos e limitações",
    ]);
    expect(container.querySelector(".guide-consequence-line")?.textContent).toContain(
      "O que é",
    );
    expect(container.querySelector(".guide-consequence-line")?.textContent).toContain(
      "Quando começa a valer",
    );
  });

  it("describes the absence of customization and reserved future without judging choices", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(
      <GuideOverview
        settings={{ ...settings, customizedValueCount: 0, hasReservedFuture: false }}
        onSectionChange={() => {}}
      />,
    );

    expect(container.textContent).toContain("Valores no padrão da aplicação");
    expect(container.textContent).toContain("Não existe futuro reservado");
    expect(container.textContent).not.toMatch(/melhor|pior configuração/i);
  });

  it("keeps a permanent action to restart the guided onboarding", () => {
    const onStartGuidedOnboarding = vi.fn();
    const tree = GuideOverview({
      settings,
      onSectionChange: () => {},
      onStartGuidedOnboarding,
    });
    const action = findElementByText(tree, "Conhecer o simulador");

    expect(action).toBeTruthy();
    action.props.onClick();
    expect(onStartGuidedOnboarding).toHaveBeenCalledOnce();
  });
});

function findElementByText(node: ReactNode, text: string): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElementByText(child, text);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  const element = node as ReactElement<{ children?: ReactNode }>;
  if (element.props.children === text) return element;
  return findElementByText(element.props.children, text);
}

const settings: SimulationSettingsViewModel = {
  simulationId: "simulation-1",
  simulationName: "Estudo guiado",
  currentDay: 12,
  customizedValueCount: 5,
  hasReservedFuture: true,
  canEdit: true,
  riskFreeRate: { defaultPercent: 10, currentPercent: 12, newPercent: null },
  usedAssets: [],
  otherAssets: [],
};
