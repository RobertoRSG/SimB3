import { renderToStaticMarkup } from "react-dom/server";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { ScenarioMatrixViewModel } from "../../analysis/scenarioMatrix";
import { ScenarioMatrixPanel } from "./ScenarioMatrixPanel";

const matrix = {
  portfolioId: "portfolio-1",
  portfolioName: "Trava PETR4",
  baseAssetTicker: "PETR4",
  baseAssetName: "PETR4 sintetica",
  summary: {
    totalScenarios: 2,
    positiveScenarios: 1,
    negativeScenarios: 1,
    neutralScenarios: 0,
    bestScenario: null,
    worstScenario: null,
    largestDrawdownScenario: null,
    dominantPattern: "Distribuicao mista de resultados nos cenarios sinteticos.",
    summaryText: "1 cenario positivo, 1 negativo e 0 neutros.",
  },
  rows: [
    {
      scenarioId: "scenario-gradual-up",
      scenarioName: "Alta gradual",
      scenarioBehavior: "Alta gradual do ativo sintetico",
      finalResult: 1250.5,
      returnPercent: 0.125,
      maxDrawdownAmount: 110.25,
      maxDrawdownPercent: 0.025,
      bestPnl: 1300,
      worstPnl: -110.25,
      finalUnderlyingPrice: 34.5,
      statusLabel: "Resultado positivo com oscilacao",
      interpretation: "O cenario encerrou com resultado positivo.",
    },
    {
      scenarioId: "scenario-sharp-drop",
      scenarioName: "Queda brusca",
      scenarioBehavior: "Queda brusca com choque negativo",
      finalResult: -320,
      returnPercent: -0.032,
      maxDrawdownAmount: 550,
      maxDrawdownPercent: 0.08,
      bestPnl: 40,
      worstPnl: -550,
      finalUnderlyingPrice: 21,
      statusLabel: "Resultado negativo no cenario",
      interpretation: "O cenario encerrou com resultado negativo.",
    },
  ],
} satisfies ScenarioMatrixViewModel;

describe("ScenarioMatrixPanel", () => {
  it("renders the matrix summary and scenario rows", () => {
    const markup = renderToStaticMarkup(
      <ScenarioMatrixPanel
        matrix={matrix}
        selectedScenarioId="scenario-gradual-up"
        onSelectScenario={() => undefined}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain("Comparacao de cenarios");
    expect(markup).toContain("Cenarios simulados");
    expect(markup).toContain("1 cenario positivo, 1 negativo e 0 neutros.");
    expect(markup).toContain("1/2");
    expect(markup).toContain("Positivos");
    expect(markup).toContain("Negativos");
    expect(markup).toContain("Neutros");
    expect(markup).toContain("Padrao");
    expect(markup).toContain("Distribuicao mista de resultados nos cenarios sinteticos.");
    expect(markup).toContain("Cenario simulado");
    expect(markup).toContain("Resultado");
    expect(markup).toContain("Retorno");
    expect(markup).toContain("Drawdown");
    expect(markup).toContain("Leitura");
    expect(markup).toContain("Detalhar");
    expect(markup).toContain("<table");
    expect(markup).toContain("aria-label=\"Comparacao de cenarios\"");
    expect(markup).toContain("<thead>");
    expect(markup).toContain("<tbody>");
    expect(markup).toContain("scope=\"row\"");
    expect(markup).toContain("Alta gradual");
    expect(markup).toContain("Alta gradual do ativo sintetico");
    expect(markup).toContain("Resultado positivo com oscilacao");
    expect(markup).toContain("O cenario encerrou com resultado positivo.");
    expect(markup).toContain("R$ 1.250,50");
    expect(markup).toContain("12,50%");
    expect(markup).toContain("R$ 110,25");
    expect(markup).toContain("Queda brusca");
    expect(markup).toContain("Resultado negativo no cenario");
    expect(markup).toContain("aria-pressed=\"true\"");
    expect(markup).toContain("scenario-comparison");
  });

  it("selects scenarios from row action buttons and marks the selected action", () => {
    const onSelectScenario = vi.fn();
    const tree = ScenarioMatrixPanel({
      matrix,
      selectedScenarioId: "scenario-gradual-up",
      onSelectScenario,
    });
    const buttons = findElementsByType(tree, "button");

    expect(buttons).toHaveLength(2);
    expect(textContent(buttons[0])).toContain("Usar no grafico");
    expect(buttons[0].props["aria-pressed"]).toBe(true);
    expect(buttons[0].props.className).toContain("is-selected");
    expect(buttons[1].props["aria-pressed"]).toBe(false);
    expect(buttons[1].props.className).not.toContain("is-selected");

    const secondOnClick = buttons[1].props.onClick;
    expect(typeof secondOnClick).toBe("function");
    secondOnClick();

    expect(onSelectScenario).toHaveBeenCalledTimes(1);
    expect(onSelectScenario).toHaveBeenCalledWith("scenario-sharp-drop");
  });
});

function findElementsByType(node: ReactNode, type: string): Array<ReactElement<Record<string, any>>> {
  if (Array.isArray(node)) {
    return node.flatMap((child) => findElementsByType(child, type));
  }

  if (!isValidElement(node)) {
    return [];
  }

  const matches =
    node.type === type ? [node as ReactElement<Record<string, any>>] : [];
  const element = node as ReactElement<{ children?: ReactNode }>;
  const children = element.props.children;

  return matches.concat(findElementsInChildren(children, type));
}

function findElementsInChildren(
  children: ReactNode,
  type: string,
): Array<ReactElement<Record<string, any>>> {
  if (Array.isArray(children)) {
    return children.flatMap((child) => findElementsByType(child, type));
  }

  return findElementsByType(children, type);
}

function textContent(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }

  if (!isValidElement(node)) {
    return "";
  }

  const element = node as ReactElement<{ children?: ReactNode }>;
  const children = element.props.children;

  if (Array.isArray(children)) {
    return children.map(textContent).join("");
  }

  return textContent(children);
}
