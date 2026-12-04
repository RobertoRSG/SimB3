import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TradeThesis } from "../../domain/types";
import { TradeThesisForm } from "./TradeThesisForm";

const thesis: TradeThesis = {
  id: "thesis-1",
  simulationId: "sim-1",
  direction: "bullish",
  intensity: "moderate",
  horizonDays: 30,
  targetPrice: 34,
  invalidationPrice: 30,
  availableCapital: 5000,
  maxAcceptableLoss: 1000,
  notes: "Validar assimetria antes da entrada.",
  createdAt: "2026-05-13T00:00:00.000Z",
  updatedAt: "2026-05-13T00:00:00.000Z",
};

describe("TradeThesisForm", () => {
  it("renders controlled fields for the active trade thesis", () => {
    const markup = renderToStaticMarkup(
      <TradeThesisForm thesis={thesis} onChange={() => undefined} />,
    );

    expect(markup).toContain("Tese da opera");
    expect(markup).toContain("Dire");
    expect(markup).toContain("Intensidade");
    expect(markup).toContain("Prazo da tese");
    expect(markup).toContain("Pre");
    expect(markup).toContain("Capital dispon");
    expect(markup).toContain("Perda m");
    expect(markup).toContain("Notas");
    expect(markup).toContain("Validar assimetria antes da entrada.");
  });

  it("emits a changed copy with a fresh updatedAt timestamp", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-15T14:30:00.000Z"));
    const onChange = vi.fn();
    const tree = TradeThesisForm({ thesis, onChange });
    const targetPriceInput = findControlByName(tree, "targetPrice");

    targetPriceInput.props.onChange({ target: { value: "36.5" } });

    expect(onChange).toHaveBeenCalledWith({
      ...thesis,
      targetPrice: 36.5,
      updatedAt: "2026-05-15T14:30:00.000Z",
    });
    vi.useRealTimers();
  });

  it("does not emit invalid numeric thesis values", () => {
    const onChange = vi.fn();
    const tree = TradeThesisForm({ thesis, onChange });
    const targetPriceInput = findControlByName(tree, "targetPrice");
    const horizonInput = findControlByName(tree, "horizonDays");

    targetPriceInput.props.onChange({ target: { value: "" } });
    targetPriceInput.props.onChange({ target: { value: "e" } });
    targetPriceInput.props.onChange({ target: { value: "-1" } });
    horizonInput.props.onChange({ target: { value: "0" } });

    expect(onChange).not.toHaveBeenCalled();
  });
});

interface NamedControlProps {
  name?: string;
  onChange: (event: { target: { value: string } }) => void;
}

function findControlByName(node: ReactNode, name: string): ReactElement<NamedControlProps> {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findControlByNameOrNull(child, name);
      if (found) return found;
    }
  }

  const found = findControlByNameOrNull(node, name);
  if (!found) {
    throw new Error(`Control not found: ${name}`);
  }

  return found;
}

function findControlByNameOrNull(
  node: ReactNode,
  name: string,
): ReactElement<NamedControlProps> | null {
  if (!isValidElement(node)) {
    return null;
  }

  if ((node.props as { name?: string }).name === name) {
    return node as ReactElement<NamedControlProps>;
  }

  const children = (node.props as { children?: ReactNode }).children;

  if (Array.isArray(children)) {
    for (const child of children) {
      const found = findControlByNameOrNull(child, name);
      if (found) return found;
    }
  } else if (children) {
    return findControlByNameOrNull(children, name);
  }

  return null;
}
