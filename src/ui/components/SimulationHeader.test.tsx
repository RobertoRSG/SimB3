import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SimulationHeader } from "./SimulationHeader";

describe("SimulationHeader", () => {
  it("renders compact simulation context with initial price and editable period", () => {
    const markup = renderToStaticMarkup(
      <SimulationHeader
        studyName="Estudo PETR4"
        assetTicker="PETR4"
        initialPrice={32}
        strategyName="Acao + call vendida"
        scenarioName="Choque sintetico"
        durationDays={90}
        dataStatus="Simulacao local com dados sinteticos"
        onDurationDaysChange={() => undefined}
      />,
    );

    expect(markup).toContain("Estudo PETR4");
    expect(markup).toContain("PETR4");
    expect(markup).toContain("R$ 32,00");
    expect(markup).toContain("Acao + call vendida");
    expect(markup).toContain("Choque sintetico");
    expect(markup).toContain('title="Choque sintetico"');
    expect(markup).toContain('aria-label="Periodo da simulacao em dias"');
    expect(markup).toContain('min="1"');
    expect(markup).toContain('max="252"');
    expect(markup).toContain('value="90"');
    expect(markup).toContain("Simulacao local com dados sinteticos");
    expect(markup).not.toContain("Executar ordem");
    expect(markup).not.toContain("Comprar agora");
    expect(markup).not.toContain("Vender agora");
  });

  it("notifies the raw period value when it changes", () => {
    const onDurationDaysChange = vi.fn();
    const tree = SimulationHeader({
      studyName: "Estudo PETR4",
      assetTicker: "PETR4",
      initialPrice: 32,
      strategyName: "Acao + call vendida",
      scenarioName: "Choque sintetico",
      durationDays: 90,
      dataStatus: "Simulacao local com dados sinteticos",
      onDurationDaysChange,
    });
    const input = findElementByType<{
      onChange: (event: { target: { value: string } }) => void;
    }>(tree, "input");

    input.props.onChange({ target: { value: "180" } });

    expect(onDurationDaysChange).toHaveBeenCalledWith("180");
  });
});

function findElementByType<TProps>(node: ReactNode, type: string): ReactElement<TProps> {
  const found = findElementByPredicate<TProps>(node, (element) => element.type === type);

  if (!found) {
    throw new Error(`Element not found: ${type}`);
  }

  return found;
}

function findElementByPredicate<TProps>(
  node: ReactNode,
  predicate: (element: ReactElement) => boolean,
): ReactElement<TProps> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElementByPredicate<TProps>(child, predicate);
      if (found) return found;
    }
  }

  if (!isValidElement(node)) {
    return null;
  }

  if (predicate(node)) {
    return node as ReactElement<TProps>;
  }

  const children = (node.props as { children?: ReactNode }).children;

  if (Array.isArray(children)) {
    for (const child of children) {
      const found = findElementByPredicate<TProps>(child, predicate);
      if (found) return found;
    }
  } else if (children) {
    return findElementByPredicate<TProps>(children, predicate);
  }

  return null;
}
