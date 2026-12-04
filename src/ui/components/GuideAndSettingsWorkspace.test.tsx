// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SimulationAssumptionRevision } from "../../assumptions/assumptionTypes";
import { GUIDE_TOPICS } from "../../guide/guideCatalog";
import { GUIDE_TOPIC_SECTION } from "../../guide/guideTopicRoutes";
import type { GuideLocation } from "../v2GuideNavigation";
import type { SimulationSettingsViewModel } from "../simulationSettingsViewModel";
import { GuideAndSettingsWorkspace } from "./GuideAndSettingsWorkspace";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mountedRoots: Root[] = [];

afterEach(() => {
  for (const root of mountedRoots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
});

describe("GuideAndSettingsWorkspace", () => {
  it("defines a fluid two-column reader shell with sticky orientation and a one-column mobile mode", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const shellRule = styles.match(/\.guide-settings-workspace \{[^}]*\}/)?.[0] ?? "";
    const layoutRule = styles.match(/\.guide-settings-workspace-layout \{[^}]*\}/)?.[0] ?? "";
    const railRule = styles.match(/\.guide-orientation-rail \{[^}]*\}/)?.[0] ?? "";
    const readerRule = styles.match(/\.guide-reader-plane \{[^}]*\}/)?.[0] ?? "";
    const mobileRule = styles.match(
      /@media \(max-width: 820px\) \{[\s\S]*?\.guide-settings-workspace-layout \{[^}]*grid-template-columns: minmax\(0, 1fr\)[^}]*\}/,
    )?.[0] ?? "";
    const intermediateHeaderRule = styles.match(
      /@media \(max-width: 1100px\) and \(min-width: 821px\) \{[\s\S]*?\.guide-settings-workspace-header \{[^}]*\}[\s\S]*?\.guide-settings-workspace-header \.guide-search \{[^}]*\}/,
    )?.[0] ?? "";

    expect(layoutRule).toContain(
      "grid-template-columns: minmax(210px, 260px) minmax(0, 1fr)",
    );
    expect(layoutRule).toContain("min-width: 0");
    expect(readerRule).toContain("min-width: 0");
    expect(railRule).toContain("position: sticky");
    expect(railRule).toContain("top:");
    expect(mobileRule).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(intermediateHeaderRule).toContain("grid-template-columns: minmax(0, 1fr) auto");
    expect(intermediateHeaderRule).toContain("grid-column: 1 / -1");
    expect(shellRule).not.toMatch(/overflow(?:-x|-y)?:/);
    expect(styles).toContain("html {");
    expect(styles).toContain("overflow-x: clip");
  });

  it("keeps every guide control visibly focused and disables study-mode motion when requested", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(
      /\.guide-settings-workspace[\s\S]*?:focus-visible[\s\S]*?outline: 3px solid var\(--accent\)/,
    );
    expect(styles).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.guide-settings-workspace/,
    );
  });

  it("provides four orientation sections, search and a predictable return action", async () => {
    const onLocationChange = vi.fn();
    const onReturn = vi.fn();
    const { container } = await mountWorkspace({
      location: { section: "overview", topicId: null },
      onLocationChange,
      onReturn,
    });

    const navigation = container.querySelector('nav[aria-label="Seções do guia"]');
    expect(
      [...(navigation?.querySelectorAll("button") ?? [])].map((button) => button.textContent?.trim()),
    ).toEqual([
      "Visão geral",
      "Configurar minha simulação",
      "Entender o simulador",
      "Cálculos e limitações",
    ]);
    expect(container.querySelector('input[type="search"]')).not.toBeNull();

    await act(async () => findButton(container, "Voltar à simulação").click());
    expect(onReturn).toHaveBeenCalledOnce();

    await act(async () => findButton(container, "Configurar minha simulação").click());
    expect(onLocationChange).toHaveBeenCalledWith({ section: "settings", topicId: null });
  });

  it("exposes native section controls and activates a focused search result semantically", async () => {
    const onLocationChange = vi.fn();
    const { container } = await mountWorkspace({ onLocationChange });
    const navigation = container.querySelector('nav[aria-label="Seções do guia"]');
    const sectionButtons = [...(navigation?.querySelectorAll("button") ?? [])];
    expect(sectionButtons).toHaveLength(4);
    for (const button of sectionButtons) {
      expect(button.type).toBe("button");
      expect(button.tabIndex).toBe(0);
    }

    sectionButtons[0].focus();
    expect(document.activeElement).toBe(sectionButtons[0]);
    await act(async () => sectionButtons[1].click());
    expect(onLocationChange).toHaveBeenLastCalledWith({ section: "settings", topicId: null });

    const search = requiredInput(container, "guide-search-input");
    search.focus();
    expect(document.activeElement).toBe(search);
    await changeInput(search, "juros");
    const result = findButton(container, "Taxa livre de risco");
    result.focus();
    expect(document.activeElement).toBe(result);
    await act(async () => result.click());
    expect(onLocationChange).toHaveBeenLastCalledWith({
      section: "calculations",
      topicId: "risk-free-rate",
    });
  });

  it.each(["understand", "calculations"] as const)(
    "uses the canonical topic route map for the %s section index",
    async (section) => {
      const onLocationChange = vi.fn();
      const { container } = await mountWorkspace({
        location: { section, topicId: null },
        onLocationChange,
      });
      const topicButtons = [
        ...container.querySelectorAll<HTMLButtonElement>(".guide-section-topic-list button"),
      ];
      const expectedTopics = GUIDE_TOPICS.filter(
        (topic) => GUIDE_TOPIC_SECTION[topic.id] === section,
      );

      expect(topicButtons.map((button) => button.querySelector("strong")?.textContent)).toEqual(
        expectedTopics.map((topic) => topic.title),
      );

      for (const [index, button] of topicButtons.entries()) {
        await act(async () => button.click());
        expect(onLocationChange).toHaveBeenNthCalledWith(index + 1, {
          section,
          topicId: expectedTopics[index].id,
        });
      }
    },
  );

  it("opens a legacy out-of-range revision cleanly and only reports dirt after a real edit", async () => {
    const legacyRevision = createRevision("legacy", 6, 12);
    const onDirtyChange = vi.fn();
    const onApply = vi.fn(async () => {});
    const { container } = await mountWorkspace({
      location: { section: "settings", topicId: null },
      settings: { ...settings, hasReservedFuture: false },
      initialRevision: legacyRevision,
      currentRevision: legacyRevision,
      onDirtyChange,
      onApply,
    });
    const rateInput = requiredInput(container, "simulation-settings-risk-free-rate-input");

    expect(rateInput.value).toBe("600");
    expect(container.textContent).not.toContain("1 alteração pendente");
    expect(onDirtyChange).not.toHaveBeenCalled();

    await changeInput(
      requiredInput(container, "simulation-settings-petr4-drift-annual-input"),
      "7",
    );
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(container.textContent).toContain("1 alteração pendente");

    await act(async () => findButton(container, "Revisar e aplicar").click());
    await act(async () => findButton(container, "Aplicar alterações").click());
    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ riskFreeRate: 6 }),
      false,
    );

    await act(async () => findButton(container, "Voltar e editar").click());
    const editedRateInput = requiredInput(container, "simulation-settings-risk-free-rate-input");
    await changeInput(editedRateInput, "600,0");
    expect(container.textContent).toContain("limite técnico do simulador");
    expect(findButton(container, "Revisar e aplicar").disabled).toBe(true);

    await act(async () => findButton(container, "Restaurar padrão da taxa de juros").click());
    await act(async () => findButton(container, "Descartar alterações").click());
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    expect(requiredInput(container, "simulation-settings-risk-free-rate-input").value).toBe("600");
  });

  it("preserves focus context across the editor-review round trip", async () => {
    const { container } = await mountWorkspace({
      location: { section: "settings", topicId: null },
    });
    await changeInput(requiredInput(container, "simulation-settings-risk-free-rate-input"), "15");

    const reviewAction = findButton(container, "Revisar e aplicar");
    reviewAction.focus();
    await act(async () => reviewAction.click());
    const reviewTitle = container.querySelector<HTMLHeadingElement>(
      "#simulation-settings-review-title",
    );
    expect(reviewTitle?.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(reviewTitle);

    await act(async () => findButton(container, "Voltar e editar").click());
    const editorTitle = container.querySelector<HTMLHeadingElement>(
      "#simulation-settings-editor-title",
    );
    expect(editorTitle?.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(editorTitle);
  });

  it("reports dirty transitions once and retains review after failure or unconfirmed success", async () => {
    const firstApply = deferred<void>();
    const secondApply = deferred<void>();
    const onApply = vi
      .fn()
      .mockImplementationOnce(() => firstApply.promise)
      .mockImplementationOnce(() => secondApply.promise);
    const onDirtyChange = vi.fn();
    const props = {
      location: { section: "settings", topicId: null } satisfies GuideLocation,
      onDirtyChange,
      onApply,
    };
    const mounted = await mountWorkspace(props);
    const input = requiredInput(mounted.container, "simulation-settings-risk-free-rate-input");

    await changeInput(input, "15");
    await changeInput(input, "15");
    expect(onDirtyChange.mock.calls).toEqual([[true]]);

    await act(async () => findButton(mounted.container, "Revisar e aplicar").click());
    expect(mounted.container.textContent).toContain("Confira o que muda no próximo dia");
    const acknowledgement = requiredInput(
      mounted.container,
      "simulation-settings-confirm-reserved-future",
    );
    await act(async () => acknowledgement.click());

    await act(async () => {
      findButton(mounted.container, "Aplicar alterações").click();
      await Promise.resolve();
    });
    expect(onApply).toHaveBeenCalledWith(
      {
        riskFreeRate: 0.15,
        assets: [
          { ticker: "PETR4", volatilityAnnual: 0.32, driftAnnual: 0.06 },
          { ticker: "VALE3", volatilityAnnual: 0.34, driftAnnual: 0.05 },
        ],
      },
      true,
    );

    await act(async () => {
      firstApply.reject(new Error("write failed"));
      await firstApply.promise.catch(() => undefined);
      await Promise.resolve();
    });
    expect(mounted.container.textContent).toContain("O rascunho foi mantido");
    expect(mounted.container.textContent).toContain("Confira o que muda no próximo dia");
    expect(onDirtyChange.mock.calls).toEqual([[true]]);

    await act(async () => {
      findButton(mounted.container, "Aplicar alterações").click();
      await Promise.resolve();
      secondApply.resolve();
      await secondApply.promise;
      await Promise.resolve();
    });
    expect(mounted.container.textContent).toContain("Confira o que muda no próximo dia");
    expect(onDirtyChange.mock.calls).toEqual([[true]]);

    const confirmedRevision = createRevision("confirmed", 0.15, 13);
    await act(async () =>
      mounted.root.render(
        <GuideAndSettingsWorkspace
          {...baseProps}
          {...props}
          currentRevision={confirmedRevision}
          isApplying={false}
        />,
      ),
    );
    expect(mounted.container.textContent).toContain("Valores usados nos próximos cálculos");
    expect(requiredInput(mounted.container, "simulation-settings-risk-free-rate-input").value).toBe(
      "15",
    );
    expect(onDirtyChange.mock.calls).toEqual([[true], [false]]);
  });

  it("does not discard a dirty draft when an unrelated revision prop arrives", async () => {
    const onDirtyChange = vi.fn();
    const props = {
      location: { section: "settings", topicId: null } satisfies GuideLocation,
      onDirtyChange,
    };
    const mounted = await mountWorkspace(props);
    await changeInput(
      requiredInput(mounted.container, "simulation-settings-risk-free-rate-input"),
      "16",
    );

    await act(async () =>
      mounted.root.render(
        <GuideAndSettingsWorkspace
          {...baseProps}
          {...props}
          currentRevision={createRevision("external", 0.14, 13)}
        />,
      ),
    );

    expect(requiredInput(mounted.container, "simulation-settings-risk-free-rate-input").value).toBe(
      "16",
    );
    expect(onDirtyChange.mock.calls).toEqual([[true]]);
  });

  it("adopts a new confirmed revision without reporting a transient dirty state when clean", async () => {
    const onDirtyChange = vi.fn();
    const props = {
      location: { section: "settings", topicId: null } satisfies GuideLocation,
      onDirtyChange,
    };
    const mounted = await mountWorkspace(props);

    await act(async () =>
      mounted.root.render(
        <GuideAndSettingsWorkspace
          {...baseProps}
          {...props}
          currentRevision={createRevision("external-clean", 0.14, 13)}
        />,
      ),
    );

    expect(requiredInput(mounted.container, "simulation-settings-risk-free-rate-input").value).toBe(
      "14",
    );
    expect(onDirtyChange).not.toHaveBeenCalled();
  });
});

const initialRevision = createRevision("initial", 0.1, 0);
const currentRevision = createRevision("current", 0.12, 12);

const settings: SimulationSettingsViewModel = {
  simulationId: "simulation-1",
  simulationName: "Estudo guiado",
  currentDay: 12,
  customizedValueCount: 1,
  hasReservedFuture: true,
  canEdit: true,
  riskFreeRate: { defaultPercent: 10, currentPercent: 12, newPercent: null },
  usedAssets: [
    {
      ticker: "PETR4",
      name: "PETR4 sintética",
      assetClass: "stock",
      isUsed: true,
      volatilityAnnual: { defaultPercent: 32, currentPercent: 32, newPercent: null },
      driftAnnual: { defaultPercent: 6, currentPercent: 6, newPercent: null },
    },
  ],
  otherAssets: [
    {
      ticker: "VALE3",
      name: "VALE3 sintética",
      assetClass: "stock",
      isUsed: false,
      volatilityAnnual: { defaultPercent: 34, currentPercent: 34, newPercent: null },
      driftAnnual: { defaultPercent: 5, currentPercent: 5, newPercent: null },
    },
  ],
};

const baseProps = {
  location: { section: "overview", topicId: null } satisfies GuideLocation,
  settings,
  initialRevision,
  currentRevision,
  isApplying: false,
  onLocationChange: () => {},
  onReturn: () => {},
  onDirtyChange: () => {},
  onApply: async () => {},
};

async function mountWorkspace(
  overrides: Partial<React.ComponentProps<typeof GuideAndSettingsWorkspace>>,
): Promise<{ container: HTMLDivElement; root: Root }> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mountedRoots.push(root);
  await act(async () =>
    root.render(<GuideAndSettingsWorkspace {...baseProps} {...overrides} />),
  );
  return { container, root };
}

function createRevision(
  id: string,
  riskFreeRate: number,
  effectiveFromDay: number,
): SimulationAssumptionRevision {
  return {
    id,
    simulationId: "simulation-1",
    effectiveFromDay,
    createdAt: "2026-07-21T12:00:00.000Z",
    previousRevisionId: id === "initial" ? null : "initial",
    riskFreeRate,
    assets: [
      { ticker: "PETR4", volatilityAnnual: 0.32, driftAnnual: 0.06 },
      { ticker: "VALE3", volatilityAnnual: 0.34, driftAnnual: 0.05 },
    ],
  };
}

function requiredInput(container: ParentNode, id: string): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(`#${id}`);
  if (!input) throw new Error(`Expected input ${id}.`);
  return input;
}

async function changeInput(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (!setter) throw new Error("Expected native input value setter.");
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function findButton(container: ParentNode, name: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) =>
      candidate.getAttribute("aria-label") === name || candidate.textContent?.trim() === name,
  );
  if (!button) throw new Error(`Expected button ${name}.`);
  return button;
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}
