import { renderToStaticMarkup } from "react-dom/server";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { OperationalReplayViewModel } from "../../analysis/operationalReplay";
import { OperationalReplayPanel } from "./OperationalReplayPanel";

const replay: OperationalReplayViewModel = {
  selectedDay: 10,
  maxDay: 30,
  selectedPrice: 31,
  selectedPortfolioValue: 3090,
  selectedPnl: -110,
  selectedReturnPercent: -0.0344,
  daysElapsed: 10,
  nearestExpirationDaysRemaining: 20,
  relevantStrike: {
    strike: 34,
    distanceAmount: -3,
    distancePercent: -0.0882,
    relation: "below",
    label: "Abaixo do strike",
  },
  exerciseSummary: {
    status: "has-options",
    label: "Encerramento teórico acima do exercício",
    exerciseValue: 0,
    closeValue: -25,
    difference: -25,
    rows: [
      {
        legId: "call-1",
        label: "Call Venda",
        exerciseValue: 0,
        closeValue: -25,
        difference: -25,
      },
    ],
  },
  markers: [
    { id: "start", label: "Início", day: 0 },
    { id: "worst", label: "Pior ponto", day: 10 },
    { id: "final", label: "Final", day: 30 },
  ],
  legRows: [
    {
      legId: "stock-1",
      assetLabel: "Ação",
      operationLabel: "Compra",
      quantity: 100,
      entryValue: 3200,
      selectedValue: 3100,
      pnlContribution: -100,
      strike: null,
      daysRemaining: null,
      intrinsicValue: null,
    },
    {
      legId: "call-1",
      assetLabel: "Call",
      operationLabel: "Venda",
      quantity: 100,
      entryValue: -43,
      selectedValue: -33,
      pnlContribution: 10,
      strike: 34,
      daysRemaining: 20,
      intrinsicValue: 0,
    },
  ],
  reading:
    "Dia 10: a estratégia mostra resultado negativo no cenário, com o ativo abaixo do strike e 20 dias até o vencimento mais próximo.",
};

describe("OperationalReplayPanel", () => {
  it("renders the selected day summary, slider, markers and collapsed details", () => {
    const markup = renderToStaticMarkup(
      <OperationalReplayPanel
        replay={replay}
        onSelectedDayChange={() => undefined}
      />,
    );

    expect(markup).toContain('class="operational-replay-panel"');
    expect(markup).toMatch(/<h2[^>]*>Replay do dia 10<\/h2>/);
    expect(markup).toContain("Navegar no tempo");
    expect(markup).toContain("Ativo no dia");
    expect(markup).toContain("Carteira no dia");
    expect(markup).toContain("Resultado até o dia");
    expect(markup).toContain("Vencimento relevante");
    expect(markup).toContain("R$ 31,00");
    expect(markup).toContain("-R$ 110,00");
    expect(markup).toContain("Abaixo do strike");
    expect(markup).toContain("20 dias");
    expect(markup).toContain('type="range"');
    expect(markup).toContain("Início");
    expect(markup).toContain("Pior ponto");
    expect(markup).toContain("Final");
    expect(markup).toContain("<details");
    expect(markup).toContain("Ver detalhes da posição");
    expect(markup).toContain("Leitura de vencimento");
    expect(markup).toContain("Call");
    expect(markup).toContain("Venda");
    expect(markup).toContain("Replay do dia 10");
    expect(markup).toContain("Navegar no tempo");
    expect(markup).toContain("Ver detalhes da posição");
    expect(markup).toContain("Leitura de vencimento");
    expectNoRecommendationLanguage(markup);
  });

  it("emits selected day changes from the slider and marker buttons", () => {
    const onSelectedDayChange = vi.fn();
    const tree = OperationalReplayPanel({ replay, onSelectedDayChange });
    const slider = findElementByType<RangeInputProps>(tree, "input");
    const finalMarkerButton = findButtonByText(tree, "Final");

    slider.props.onChange({ currentTarget: { value: "24" } });
    finalMarkerButton.props.onClick();

    expect(onSelectedDayChange).toHaveBeenCalledTimes(2);
    expect(onSelectedDayChange).toHaveBeenNthCalledWith(1, 24);
    expect(onSelectedDayChange).toHaveBeenNthCalledWith(2, 30);
  });
});

interface RangeInputProps {
  type?: string;
  onChange: (event: { currentTarget: { value: string } }) => void;
}

interface ButtonProps {
  onClick: () => void;
}

function findElementByType<Props>(node: ReactNode, type: string): ReactElement<Props> {
  const found = findElementByTypeOrNull<Props>(node, type);
  if (!found) {
    throw new Error(`Element not found: ${type}`);
  }

  return found;
}

function findElementByTypeOrNull<Props>(
  node: ReactNode,
  type: string,
): ReactElement<Props> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElementByTypeOrNull<Props>(child, type);
      if (found) return found;
    }

    return null;
  }

  if (!isValidElement(node)) {
    return null;
  }

  if (node.type === type) {
    return node as ReactElement<Props>;
  }

  return findElementByTypeOrNull<Props>((node.props as { children?: ReactNode }).children, type);
}

function findButtonByText(node: ReactNode, text: string): ReactElement<ButtonProps> {
  const found = findButtonByTextOrNull(node, text);
  if (!found) {
    throw new Error(`Button not found: ${text}`);
  }

  return found;
}

function findButtonByTextOrNull(node: ReactNode, text: string): ReactElement<ButtonProps> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findButtonByTextOrNull(child, text);
      if (found) return found;
    }

    return null;
  }

  if (!isValidElement(node)) {
    return null;
  }

  const children = (node.props as { children?: ReactNode }).children;

  if (node.type === "button" && nodeContainsText(children, text)) {
    return node as ReactElement<ButtonProps>;
  }

  return findButtonByTextOrNull(children, text);
}

function nodeContainsText(node: ReactNode, text: string): boolean {
  if (Array.isArray(node)) {
    return node.some((child) => nodeContainsText(child, text));
  }

  if (typeof node === "string" || typeof node === "number") {
    return String(node).includes(text);
  }

  if (!isValidElement(node)) {
    return false;
  }

  return nodeContainsText((node.props as { children?: ReactNode }).children, text);
}

function expectNoRecommendationLanguage(markup: string): void {
  const forbidden = [
    "compre agora",
    "venda agora",
    "recomendamos",
    "garantido",
    "sem risco",
    "lucro certo",
    "vale a pena operar",
    "enviar ordem",
    "executar ordem",
  ];

  for (const term of forbidden) {
    expect(markup.toLowerCase()).not.toContain(term);
  }
}
