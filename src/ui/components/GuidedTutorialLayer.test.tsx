// @vitest-environment happy-dom

import { act } from "react";
import type { ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GuidedTutorialPresentation } from "../../onboarding/guidedOnboardingTutorial";
import { GuidedTutorialLayer } from "./GuidedTutorialLayer";

const presentation: GuidedTutorialPresentation = {
  stepNumber: 2,
  totalSteps: 8,
  title: "Revele o primeiro dia",
  body: "Escolha como avançar.",
  targetId: "market-playback",
  canAdvance: true,
  blockedReason: null,
  allowedActions: ["play", "pause", "step", "speed"],
  readingPosition: null,
  readingTotal: null,
};

const roots: Root[] = [];

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.replaceChildren();
});

describe("GuidedTutorialLayer", () => {
  it("renders a non-modal contextual card and focuses its title", async () => {
    const target = document.createElement("div");
    target.dataset.onboardingTarget = "market-playback";
    target.innerHTML = '<button type="button">Reproduzir</button>';
    document.body.append(target);
    const { container } = await renderLayer();

    expect(container.querySelector('[role="dialog"]')?.getAttribute("aria-modal")).toBe("false");
    expect(container.textContent).toContain("Passo 2 de 8");
    expect(document.activeElement).toBe(container.querySelector("#guided-tutorial-card-title"));
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain(
      "Revele o primeiro dia",
    );
  });

  it("keeps Back and Skip available while a missing target blocks Next", async () => {
    const { container } = await renderLayer();

    expect(container.textContent).toContain("Alvo temporariamente indisponível");
    expect(findButton(container, "Voltar").disabled).toBe(false);
    expect(findButton(container, "Pular apresentação").disabled).toBe(false);
    expect(findButton(container, "Próximo").disabled).toBe(true);
  });

  it("supports arrows outside form controls and Escape to skip", async () => {
    const target = document.createElement("div");
    target.dataset.onboardingTarget = "market-playback";
    document.body.append(target);
    const onNext = vi.fn();
    const onBack = vi.fn();
    const onSkip = vi.fn();
    await renderLayer({ onNext, onBack, onSkip });

    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" })));
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" })));
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));

    expect(onNext).toHaveBeenCalledOnce();
    expect(onBack).toHaveBeenCalledOnce();
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it("keeps Tab away from controls hidden inside the highlighted target", async () => {
    const target = document.createElement("div");
    target.dataset.onboardingTarget = "market-playback";
    target.innerHTML = `
      <button type="button">Controle visível</button>
      <div style="display: none"><button type="button">Controle oculto</button></div>
    `;
    document.body.append(target);
    const { container } = await renderLayer();

    for (let index = 0; index < 4; index += 1) {
      await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" })));
    }
    expect(document.activeElement?.textContent).toBe("Controle visível");

    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" })));
    expect(document.activeElement).toBe(findButton(container, "Voltar"));
  });

  it("keeps an allowed playback target keyboard-accessible while spotlighting the chart", async () => {
    const chart = document.createElement("div");
    chart.dataset.onboardingTarget = "chart";
    document.body.append(chart);
    const playback = document.createElement("div");
    playback.dataset.onboardingTarget = "market-playback";
    playback.innerHTML = '<button type="button">Pausar playback</button>';
    document.body.append(playback);

    const { container } = await renderLayer({
      presentation: {
        ...presentation,
        targetId: "chart",
        interactiveTargetIds: ["market-playback"],
      },
    });

    expect(container.querySelector(".guided-tutorial-layer")?.getAttribute("data-interaction-passthrough")).toBe("true");
    for (let index = 0; index < 4; index += 1) {
      await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" })));
    }
    expect(document.activeElement?.textContent).toBe("Pausar playback");
  });

  it("retargets consecutive readings without leaving Next blocked in fallback", async () => {
    const timeline = document.createElement("div");
    timeline.dataset.onboardingTarget = "timeline";
    document.body.append(timeline);
    const position = document.createElement("div");
    position.dataset.onboardingTarget = "position-result";
    document.body.append(position);
    const { container, root } = await renderLayer({
      presentation: {
        ...presentation,
        stepNumber: 5,
        totalSteps: 8,
        targetId: "timeline",
        readingPosition: 1,
        readingTotal: 4,
      },
    });

    await act(async () => root.render(
      <GuidedTutorialLayer
        presentation={{
          ...presentation,
          stepNumber: 5,
          totalSteps: 8,
          targetId: "position-result",
          readingPosition: 2,
          readingTotal: 4,
        }}
        canGoBack
        onNext={vi.fn()}
        onBack={vi.fn()}
        onSkip={vi.fn()}
      />,
    ));

    expect(position.classList.contains("guided-tutorial-target-active")).toBe(true);
    expect(container.textContent).not.toContain("Alvo temporariamente indisponível");
    expect(findButton(container, "Próximo").disabled).toBe(false);
  });

  it("expands the desktop card to its content instead of trapping short copy in the fallback height", async () => {
    const target = document.createElement("div");
    target.dataset.onboardingTarget = "market-playback";
    document.body.append(target);
    const rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function mockRect(this: HTMLElement) {
        return this.classList.contains("guided-tutorial-card")
          ? domRect(500, 120, 360, 280)
          : domRect(80, 100, 600, 240);
      });
    const scrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");
    const clientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
      configurable: true,
      get() {
        return this instanceof HTMLElement && this.classList.contains("guided-tutorial-card")
          ? 355
          : 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      configurable: true,
      get() {
        return this instanceof HTMLElement && this.classList.contains("guided-tutorial-card")
          ? 277
          : 0;
      },
    });

    const { container } = await renderLayer();

    expect((container.querySelector(".guided-tutorial-card") as HTMLElement).style.height)
      .toBe("358px");
    rectSpy.mockRestore();
    if (scrollHeight) {
      Object.defineProperty(HTMLElement.prototype, "scrollHeight", scrollHeight);
    } else {
      Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
        configurable: true,
        get: () => 0,
      });
    }
    if (clientHeight) {
      Object.defineProperty(HTMLElement.prototype, "clientHeight", clientHeight);
    } else {
      Object.defineProperty(HTMLElement.prototype, "clientHeight", {
        configurable: true,
        get: () => 0,
      });
    }
  });

  it("uses instant scrolling when reduced motion is requested", async () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    });
    const target = document.createElement("div");
    target.dataset.onboardingTarget = "market-playback";
    target.scrollIntoView = vi.fn();
    document.body.append(target);

    await renderLayer();

    expect(target.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: "auto" }),
    );
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: originalMatchMedia,
    });
  });

  it("aligns a mobile target to the top so the bottom sheet does not cover it", async () => {
    const originalInnerWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    const target = document.createElement("div");
    target.dataset.onboardingTarget = "market-playback";
    target.scrollIntoView = vi.fn();
    document.body.append(target);

    const { container } = await renderLayer();

    expect(target.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: "start" }),
    );
    expect(container.querySelector(".guided-tutorial-layer")?.getAttribute("data-layout")).toBe(
      "bottom-sheet",
    );
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: originalInnerWidth,
    });
  });

  it("centers the enabled mobile action inside a tall target above the bottom sheet", async () => {
    const originalInnerWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    const target = document.createElement("section");
    target.dataset.onboardingTarget = "market-playback";
    target.scrollIntoView = vi.fn();
    const locked = document.createElement("button");
    locked.disabled = true;
    target.append(locked);
    const action = document.createElement("button");
    action.textContent = "Enviar ordem simulada";
    action.scrollIntoView = vi.fn();
    target.append(action);
    document.body.append(target);

    await renderLayer();

    expect(action.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: "center" }),
    );
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: originalInnerWidth,
    });
  });

  it("defines the blocking mask, mobile bottom sheet and reduced-motion fallback", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.guided-tutorial-mask[\s\S]*pointer-events:\s*auto/);
    expect(styles).toMatch(/\.guided-tutorial-card[\s\S]*position:\s*fixed/);
    expect(styles).toMatch(/@media \(max-width: 640px\)[\s\S]*\.guided-tutorial-layer\[data-layout="bottom-sheet"\]/);
    expect(styles).toMatch(
      /@media \(max-width: 640px\)[\s\S]*\.guided-onboarding-chart \.operational-market-toolbar[\s\S]*display:\s*none/,
    );
    expect(styles).toMatch(
      /@media \(max-width: 640px\)[\s\S]*\.guided-onboarding-chart \.operational-market-chart[\s\S]*height:\s*300px/,
    );
    expect(styles).toMatch(
      /@media \(max-width: 640px\)[\s\S]*\.guided-onboarding-demo[\s\S]*padding-bottom:\s*min\(54vh, 420px\)/,
    );
    expect(styles).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.guided-tutorial-/);
  });
});

async function renderLayer(overrides: Partial<ComponentProps<typeof GuidedTutorialLayer>> = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () =>
    root.render(
      <GuidedTutorialLayer
        presentation={presentation}
        canGoBack
        onNext={vi.fn()}
        onBack={vi.fn()}
        onSkip={vi.fn()}
        {...overrides}
      />,
    ),
  );
  return { container, root };
}

function findButton(container: ParentNode, name: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) => candidate.textContent?.trim() === name,
  );
  if (!button) throw new Error(`Expected button ${name}`);
  return button;
}

function domRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  } as DOMRect;
}
