import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DecisionRecorder } from "./DecisionRecorder";

describe("DecisionRecorder", () => {
  it("renders study decision options without recommendation language", () => {
    const markup = renderToStaticMarkup(<DecisionRecorder onSave={() => undefined} />);

    expect(markup).toContain("Registrar decisão de estudo");
    expect(markup).toContain("Aprovada para estudo");
    expect(markup).toContain("Rejeitada");
    expect(markup).toContain("Revisar premissas");
    expect(markup).not.toContain("Comprar");
    expect(markup).not.toContain("Vender");
  });

  it("saves the selected status and reason", () => {
    const onSave = vi.fn();
    const tree = DecisionRecorder({ onSave });
    const form = findElementByType(tree, "form");

    form.props.onSubmit({
      preventDefault: vi.fn(),
      currentTarget: {
        elements: {
          namedItem: (name: string) => {
            if (name === "decisionStatus") return { value: "rejected" };
            if (name === "decisionReason") return { value: "  Risco maior que o limite definido.  " };
            return null;
          },
        },
        reset: vi.fn(),
      },
    });

    expect(onSave).toHaveBeenCalledWith({
      status: "rejected",
      reason: "Risco maior que o limite definido.",
    });
  });
});

interface FormProps {
  onSubmit: (event: {
    preventDefault: () => void;
    currentTarget: {
      elements: { namedItem: (name: string) => { value: string } | null };
      reset: () => void;
    };
  }) => void;
}

function findElementByType(node: ReactNode, type: string): ReactElement<FormProps> {
  const found = findElementByPredicate<FormProps>(node, (element) => element.type === type);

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
