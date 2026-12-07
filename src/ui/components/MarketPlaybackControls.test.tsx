import { readFileSync } from "node:fs";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MarketPlaybackControls } from "./MarketPlaybackControls";

const baseProps = {
  scenarioKind: "calm_sideways" as const,
  durationDays: "30",
  seed: "20260615",
  speed: 1 as const,
  currentDay: 2,
  endDay: 30,
  onScenarioKindChange: vi.fn(),
  onDurationDaysChange: vi.fn(),
  onSeedChange: vi.fn(),
  onSpeedChange: vi.fn(),
  onGenerate: vi.fn(),
  onPlay: vi.fn(),
  onPause: vi.fn(),
  onStep: vi.fn(),
  onSkipToEnd: vi.fn(),
  onOpenGuideTopic: vi.fn(),
};

describe("MarketPlaybackControls", () => {
  it("links playback and reserved future explanations by exact typed IDs", () => {
    const markup = renderToStaticMarkup(
      <MarketPlaybackControls {...baseProps} segmentStatus="reserved" />,
    );

    expect(markup).toContain("playback-controls");
    expect(markup).toContain("reserved-future");
  });

  it.each([
    ["reserved", "Reproduzir"],
    ["playing", "Pausar"],
    ["paused", "Reproduzir"],
    ["completed", "Gerar segmento"],
    ["none", "Gerar segmento"],
  ] as const)("renders the %s playback state", (segmentStatus, expectedLabel) => {
    const markup = renderToStaticMarkup(
      <MarketPlaybackControls {...baseProps} segmentStatus={segmentStatus} />,
    );

    expect(markup).toContain(expectedLabel);
    expect(markup).toContain("market-playback-status");
    expect(markup).toContain("market-playback-primary-action");
    expect(markup).toContain("Configurar segmento");
    expect(markup).toContain("Avançar dia");
    expect(markup).toContain("Final");
    expect(markup).toContain("Seed");
    expect(markup).toContain("Cenário");
    expect(markup).toContain("Duração");
    expect(markup).toContain("1x");
    expect(markup).toContain("2x");
    expect(markup).toContain("5x");
    expect(markup).toContain("10x");
  });

  it("shows progress only when a segment exists", () => {
    const reservedMarkup = renderToStaticMarkup(
      <MarketPlaybackControls {...baseProps} segmentStatus="reserved" />,
    );
    const noneMarkup = renderToStaticMarkup(
      <MarketPlaybackControls {...baseProps} segmentStatus="none" endDay={null} />,
    );

    expect(reservedMarkup).toContain("Dia 2 de 30");
    expect(noneMarkup).not.toContain("Dia 2 de 30");
  });

  it("keeps Final by default and accepts a contextual skip label", () => {
    const defaultMarkup = renderToStaticMarkup(
      <MarketPlaybackControls {...baseProps} segmentStatus="reserved" />,
    );
    const guidedMarkup = renderToStaticMarkup(
      <MarketPlaybackControls
        {...baseProps}
        segmentStatus="reserved"
        skipToEndLabel="Ir direto ao dia 180"
      />,
    );

    expect(defaultMarkup).toContain(">Final<");
    expect(defaultMarkup).not.toContain("Ir direto ao dia 180");
    expect(guidedMarkup).toContain(">Ir direto ao dia 180<");
    expect(guidedMarkup).not.toContain(">Final<");
  });

  it("enables pause and navigation commands while the segment is playing", () => {
    const tree = MarketPlaybackControls({ ...baseProps, segmentStatus: "playing" });
    const buttons = findAllByType(tree, "button");

    expect(findByText(buttons, "Pausar").props.disabled).toBe(false);
    expect(findByText(buttons, "Avançar dia").props.disabled).toBe(false);
    expect(findByText(buttons, "Final").props.disabled).toBe(false);
  });

  it("keeps pause and navigation commands enabled while playing during a pending V2 commit", () => {
    const tree = MarketPlaybackControls({
      ...baseProps,
      segmentStatus: "playing",
      isCommitPending: true,
    });
    const buttons = findAllByType(tree, "button");

    expect(findByText(buttons, "Pausar").props.disabled).toBe(false);
    expect(findByText(buttons, "Avançar dia").props.disabled).toBe(false);
    expect(findByText(buttons, "Final").props.disabled).toBe(false);
  });

  it.each([
    ["playing", false],
    ["paused", false],
    ["reserved", true],
    ["completed", false],
    ["none", true],
  ] as const)("keeps playback speeds enabled for %s", (segmentStatus, isCommitPending) => {
    const tree = MarketPlaybackControls({
      ...baseProps,
      segmentStatus,
      endDay: segmentStatus === "none" ? null : 30,
      isCommitPending,
    });
    const buttons = findAllByType(tree, "button");

    for (const speed of ["1x", "2x", "5x", "10x"]) {
      expect(findByText(buttons, speed).props.disabled).toBeUndefined();
    }
  });

  it("disables mutable commands while a V2 commit is pending outside playback", () => {
    const pausedTree = MarketPlaybackControls({
      ...baseProps,
      segmentStatus: "paused",
      isCommitPending: true,
    });
    const reservedTree = MarketPlaybackControls({
      ...baseProps,
      segmentStatus: "reserved",
      isCommitPending: true,
    });
    const completedTree = MarketPlaybackControls({
      ...baseProps,
      segmentStatus: "completed",
      isCommitPending: true,
    });
    const pausedButtons = findAllByType(pausedTree, "button");
    const reservedButtons = findAllByType(reservedTree, "button");
    const completedButtons = findAllByType(completedTree, "button");

    expect(findByText(completedButtons, "Gerar segmento").props.disabled).toBe(true);
    expect(findByText(pausedButtons, "Reproduzir").props.disabled).toBe(true);
    expect(findByText(pausedButtons, "Avançar dia").props.disabled).toBe(true);
    expect(findByText(pausedButtons, "Final").props.disabled).toBe(true);
    expect(findByText(reservedButtons, "Reproduzir").props.disabled).toBe(true);
    expect(findByText(reservedButtons, "Avançar dia").props.disabled).toBe(true);
    expect(findByText(reservedButtons, "Final").props.disabled).toBe(true);
  });

  it("can lock the guided configuration and require a confirmed day before Final", () => {
    const tree = MarketPlaybackControls({
      ...baseProps,
      segmentStatus: "reserved",
      isConfigurationLocked: true,
      isSkipToEndDisabled: true,
    });
    const controls = findAllByType(tree, "select").concat(findAllByType(tree, "input"));
    const buttons = findAllByType(tree, "button");

    expect(controls.every((control) => control.props.disabled === true)).toBe(true);
    expect(findByText(buttons, "Final").props.disabled).toBe(true);
    expect(findByText(buttons, "Avançar dia").props.disabled).toBe(false);
  });

  it("supports a granular tutorial policy without changing the default availability", () => {
    const restrictedTree = MarketPlaybackControls({
      ...baseProps,
      segmentStatus: "reserved",
      isPlayDisabled: true,
      isStepDisabled: true,
      isSpeedDisabled: true,
    });
    const normalTree = MarketPlaybackControls({ ...baseProps, segmentStatus: "reserved" });
    const restrictedButtons = findAllByType(restrictedTree, "button");
    const normalButtons = findAllByType(normalTree, "button");

    expect(findByText(restrictedButtons, "Reproduzir").props.disabled).toBe(true);
    expect(findByText(restrictedButtons, "Avançar dia").props.disabled).toBe(true);
    for (const speed of ["1x", "2x", "5x", "10x"]) {
      expect(findByText(restrictedButtons, speed).props.disabled).toBe(true);
      expect(findByText(normalButtons, speed).props.disabled).toBeUndefined();
    }
    expect(findByText(normalButtons, "Reproduzir").props.disabled).toBe(false);
    expect(findByText(normalButtons, "Avançar dia").props.disabled).toBe(false);
  });

  it.each(["completed", "none"] as const)("disables navigation commands when the segment is %s", (segmentStatus) => {
    const tree = MarketPlaybackControls({
      ...baseProps,
      segmentStatus,
      endDay: segmentStatus === "none" ? null : 30,
    });
    const buttons = findAllByType(tree, "button");

    expect(findByText(buttons, "Avançar dia").props.disabled).toBe(true);
    expect(findByText(buttons, "Final").props.disabled).toBe(true);
  });

  it("calls form, speed, and command handlers", () => {
    const handlers = {
      onScenarioKindChange: vi.fn(),
      onDurationDaysChange: vi.fn(),
      onSeedChange: vi.fn(),
      onSpeedChange: vi.fn(),
      onGenerate: vi.fn(),
      onPlay: vi.fn(),
      onPause: vi.fn(),
      onStep: vi.fn(),
      onSkipToEnd: vi.fn(),
    };
    const tree = MarketPlaybackControls({ ...baseProps, ...handlers, segmentStatus: "paused" });
    const completedTree = MarketPlaybackControls({ ...baseProps, ...handlers, segmentStatus: "completed" });
    const playingTree = MarketPlaybackControls({ ...baseProps, ...handlers, segmentStatus: "playing" });
    const select = findAllByType(tree, "select")[0];
    const inputs = findAllByType(tree, "input");
    const buttons = findAllByType(tree, "button");
    const completedButtons = findAllByType(completedTree, "button");
    const playingButtons = findAllByType(playingTree, "button");

    select.props.onChange({ target: { value: "gradual_up" } });
    inputs[0].props.onChange({ target: { value: "45" } });
    inputs[1].props.onChange({ target: { value: "123" } });
    findByText(buttons, "10x").props.onClick();
    findByText(buttons, "Reproduzir").props.onClick();
    findByText(buttons, "Avançar dia").props.onClick();
    findByText(buttons, "Final").props.onClick();
    findByText(completedButtons, "Gerar segmento").props.onClick();
    findByText(playingButtons, "Pausar").props.onClick();

    expect(handlers.onScenarioKindChange).toHaveBeenCalled();
    expect(handlers.onDurationDaysChange).toHaveBeenCalled();
    expect(handlers.onSeedChange).toHaveBeenCalled();
    expect(handlers.onSpeedChange).toHaveBeenCalledWith(10);
    expect(handlers.onGenerate).toHaveBeenCalled();
    expect(handlers.onPlay).toHaveBeenCalled();
    expect(handlers.onPause).toHaveBeenCalled();
    expect(handlers.onStep).toHaveBeenCalled();
    expect(handlers.onSkipToEnd).toHaveBeenCalled();
  });

  it("ignores invalid scenario select values", () => {
    const handlers = {
      onScenarioKindChange: vi.fn(),
    };
    const tree = MarketPlaybackControls({ ...baseProps, ...handlers, segmentStatus: "paused" });
    const select = findAllByType(tree, "select")[0];

    select.props.onChange({ target: { value: "invalid-kind" } });

    expect(handlers.onScenarioKindChange).not.toHaveBeenCalled();
  });

  it("stacks the controls dock so buttons never overflow the narrow chart column", () => {
    // Regressao do retema terminal: o grid de 3 trilhas com minimos de 600px
    // estourava a coluna do grafico e os botoes de velocidade cobriam
    // Gerar/Avancar/Final, bloqueando os cliques reais.
    const styles = readFileSync(new URL("../../styles.css", import.meta.url), "utf8");

    const dockRule = styles.match(
      /\.v2-market-controls-dock \.market-playback-controls \{[^}]*\}/,
    )?.[0] ?? "";
    expect(dockRule).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(dockRule).not.toContain("minmax(180px");
    expect(dockRule).not.toContain("minmax(240px");

    const speedRule = styles.match(
      /\.v2-market-controls-dock \.market-playback-speed button \{[^}]*\}/,
    )?.[0] ?? "";
    expect(speedRule).toContain("flex: 1 1 0");

    const commandRule = styles.match(
      /\.v2-market-controls-dock \.market-playback-command-row \{[^}]*\}/,
    )?.[0] ?? "";
    expect(commandRule).toContain("flex-wrap: wrap");
  });
});

type TestElement = ReactElement<Record<string, any>>;

function findAllByType(node: ReactNode, type: string): TestElement[] {
  if (Array.isArray(node)) {
    return node.flatMap((child) => findAllByType(child, type));
  }
  if (!isValidElement(node)) {
    return [];
  }

  const element = node as TestElement;
  const matches = element.type === type ? [element] : [];
  return matches.concat(findAllByType(element.props.children, type));
}

function findByText(elements: TestElement[], text: string): TestElement {
  const found = elements.find((element) => flattenText(element.props.children) === text);
  if (!found) {
    throw new Error(`Unable to find element with text: ${text}`);
  }
  return found;
}

function flattenText(node: ReactNode): string {
  if (Array.isArray(node)) {
    return node.map(flattenText).join("");
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  return "";
}
