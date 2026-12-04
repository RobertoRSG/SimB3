// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SimulationAssumptionRevision } from "../../assumptions/assumptionTypes";
import type { GuideTopicId } from "../../guide/guideTypes";
import {
  createSimulationSettingsDraft,
  decimalRatioToPercent,
  updateSimulationSettingsDraft,
  updateSimulationSettingsDraftRiskFreeRate,
  validateSimulationSettingsDraft,
  type SimulationSettingsDraft,
} from "../simulationSettingsDraft";
import type { SimulationSettingsViewModel } from "../simulationSettingsViewModel";
import { SimulationSettingsEditor } from "./SimulationSettingsEditor";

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

describe("SimulationSettingsEditor", () => {
  it("keeps settings as fluid cards and the pending actions within sticky reach", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const cardsRule = styles.match(/\.simulation-settings-asset-cards \{[^}]*\}/)?.[0] ?? "";
    const cardRule = styles.match(/\.simulation-asset-settings-card \{[^}]*\}/)?.[0] ?? "";
    const pendingRule = styles.match(/\.simulation-settings-pending-bar \{[^}]*\}/)?.[0] ?? "";

    expect(cardsRule).toContain("display: grid");
    expect(cardsRule).toContain("minmax(min(100%, 430px), 1fr)");
    expect(cardRule).toContain("min-width: 0");
    expect(pendingRule).toContain("position: sticky");
    expect(pendingRule).toContain("bottom:");
    expect(styles).not.toMatch(/\.simulation-settings-(?:asset-cards|used-assets)[^{]*\{[^}]*display: table/);
  });

  it("renders tiny valid ratio percentages as full pt-BR decimals in mounted labels", async () => {
    const tinyRatio = 1e-9;
    const tinyPercent = decimalRatioToPercent(tinyRatio);
    const initialRevision = createRevision("initial", tinyRatio, tinyRatio, 0.06, 0.34, 0.05);
    const currentRevision = createRevision("current", tinyRatio, tinyRatio, 0.06, 0.34, 0.05);
    const draft = createSimulationSettingsDraft(currentRevision);
    const viewModel = createViewModel();
    viewModel.riskFreeRate = {
      defaultPercent: tinyPercent,
      currentPercent: tinyPercent,
      newPercent: null,
    };
    viewModel.usedAssets[0].volatilityAnnual = {
      defaultPercent: tinyPercent,
      currentPercent: tinyPercent,
      newPercent: null,
    };

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mountedRoots.push(root);
    await act(async () =>
      root.render(
        <SimulationSettingsEditor
          viewModel={viewModel}
          initialRevision={initialRevision}
          currentRevision={currentRevision}
          draft={draft}
          review={validateSimulationSettingsDraft(draft, currentRevision)}
          onDraftChange={() => {}}
          onOpenTopic={() => {}}
          onReview={() => {}}
        />,
      ),
    );

    expect(
      [...container.querySelectorAll("#simulation-settings-risk-free-rate-values dd")].map(
        (value) => value.textContent,
      ),
    ).toEqual(["0,0000001%", "0,0000001%"]);
    expect(
      [
        ...container.querySelectorAll(
          "#simulation-settings-petr4-volatility-annual-values dd",
        ),
      ].map((value) => value.textContent),
    ).toEqual(["0,0000001%", "0,0000001%"]);
    expect(container.textContent).not.toMatch(/e-7/i);
  });

  it("renders the settings in comprehension order with stable accessible field relationships", () => {
    const initialRevision = createRevision("initial", 0.1, 0.32, 0.06, 0.34, 0.05);
    const currentRevision = createRevision("current", 0.12, 0.4, 0.07, 0.36, 0.08);
    let draft = createSimulationSettingsDraft(currentRevision);
    draft = updateSimulationSettingsDraftRiskFreeRate(draft, "101");
    draft = updateSimulationSettingsDraft(draft, "PETR4", "volatilityAnnualPercent", "1001");
    draft = updateSimulationSettingsDraft(draft, "PETR4", "driftAnnualPercent", "101");
    draft = updateSimulationSettingsDraft(draft, "VALE3", "volatilityAnnualPercent", "200");
    draft = updateSimulationSettingsDraft(draft, "VALE3", "driftAnnualPercent", "501");
    const review = validateSimulationSettingsDraft(draft, currentRevision);

    const markup = renderToStaticMarkup(
      <SimulationSettingsEditor
        viewModel={createViewModel()}
        initialRevision={initialRevision}
        currentRevision={currentRevision}
        draft={draft}
        review={review}
        onDraftChange={() => {}}
        onOpenTopic={() => {}}
        onReview={() => {}}
      />,
    );
    const container = document.createElement("div");
    container.innerHTML = markup;

    expect(container.textContent).toContain("somente a esta simulação");
    expect(container.textContent).toContain("não recalculam dias já confirmados");
    expect(markup.indexOf("Taxa de juros")).toBeLessThan(markup.indexOf("Ativos usados"));
    expect(markup.indexOf("Ativos usados")).toBeLessThan(markup.indexOf("<details"));
    expect(container.querySelector("details summary")?.textContent).toContain(
      "Ver todos os ativos sintéticos",
    );
    expect(container.querySelectorAll(".simulation-asset-settings-card")).toHaveLength(2);
    const usedAssets = container.querySelector(".simulation-settings-used-assets");
    const allAssets = container.querySelector("details.simulation-settings-all-assets");
    if (!usedAssets || !allAssets) throw new Error("Expected both asset regions.");
    expect(usedAssets.querySelector('[data-ticker="PETR4"]')).not.toBeNull();
    expect(usedAssets.querySelector('[data-ticker="VALE3"]')).toBeNull();
    expect(allAssets.querySelector('[data-ticker="VALE3"]')).not.toBeNull();
    expect(allAssets.querySelector('[data-ticker="PETR4"]')).toBeNull();
    expect(container.querySelector("table")).toBeNull();
    expect(container.textContent).toContain("Valor vigente");
    expect(container.textContent).toContain("Padrão da aplicação");
    expect(container.textContent).toContain("Novo valor");
    expect(container.textContent).toContain("%");
    expect(container.textContent).toContain("Entenda este valor");
    expect(container.textContent).toContain("Restaurar padrão");
    expect(container.querySelector('input[type="range"]')).toBeNull();

    const assessedInputs = [
      { id: "simulation-settings-risk-free-rate-input", assessmentRole: "status", invalid: "false" },
      {
        id: "simulation-settings-petr4-volatility-annual-input",
        assessmentRole: "alert",
        invalid: "true",
      },
      {
        id: "simulation-settings-petr4-drift-annual-input",
        assessmentRole: "status",
        invalid: "false",
      },
      {
        id: "simulation-settings-vale3-volatility-annual-input",
        assessmentRole: "status",
        invalid: "false",
      },
      {
        id: "simulation-settings-vale3-drift-annual-input",
        assessmentRole: "alert",
        invalid: "true",
      },
    ] as const;
    for (const expected of assessedInputs) {
      const input = requiredInput(container, expected.id);
      expect(input.type).toBe("text");
      expect(input.inputMode).toBe("decimal");
      expect(input.getAttribute("aria-invalid")).toBe(expected.invalid);
      assertDescribedByTargetsExist(container, input);
      const assessmentId = expected.id.replace(/-input$/, "-assessment");
      expect(container.querySelector(`#${assessmentId}`)?.getAttribute("role")).toBe(
        expected.assessmentRole,
      );
      expect(input.getAttribute("aria-describedby")?.split(/\s+/)).toContain(assessmentId);
    }
    const pendingBar = container.querySelector(".simulation-settings-pending-bar");
    const pendingMessage = container.querySelector(".simulation-settings-pending-message");
    expect(pendingBar?.getAttribute("role")).toBeNull();
    expect(pendingBar?.getAttribute("aria-live")).toBeNull();
    expect(pendingMessage?.getAttribute("role")).toBe("status");
    expect(pendingMessage?.getAttribute("aria-live")).toBe("polite");
    expect(pendingMessage?.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("a partir do próximo dia");
  });

  it("keeps draft state in the parent while editing, restoring, opening help, discarding and reviewing", async () => {
    const initialRevision = createRevision("initial", 0.1, 0.32, 0.06, 0.34, 0.05);
    const currentRevision = createRevision("current", 0.12, 0.4, 0.07, 0.36, 0.08);
    const onOpenTopic = vi.fn<(topicId: GuideTopicId) => void>();
    const onReview = vi.fn();
    let latestDraft = createSimulationSettingsDraft(currentRevision);

    function Harness() {
      const [draft, setDraft] = useState<SimulationSettingsDraft>(() => latestDraft);
      const review = validateSimulationSettingsDraft(draft, currentRevision);
      const onDraftChange = (next: SimulationSettingsDraft) => {
        latestDraft = next;
        setDraft(next);
      };
      return (
        <SimulationSettingsEditor
          viewModel={createViewModel()}
          initialRevision={initialRevision}
          currentRevision={currentRevision}
          draft={draft}
          review={review}
          onDraftChange={onDraftChange}
          onOpenTopic={onOpenTopic}
          onReview={onReview}
        />
      );
    }

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mountedRoots.push(root);
    await act(async () => root.render(<Harness />));

    const rateInput = requiredInput(container, "simulation-settings-risk-free-rate-input");
    rateInput.focus();
    expect(document.activeElement).toBe(rateInput);
    await changeInput(container, "simulation-settings-risk-free-rate-input", "14,5");
    await changeInput(container, "simulation-settings-petr4-volatility-annual-input", "200");
    await changeInput(container, "simulation-settings-vale3-drift-annual-input", "-25");
    expect(latestDraft.riskFreeRatePercent).toBe("14,5");
    expect(latestDraft.assets.PETR4.volatilityAnnualPercent).toBe("200");
    expect(latestDraft.assets.VALE3.driftAnnualPercent).toBe("-25");
    expect(
      container.querySelector("#simulation-settings-petr4-volatility-annual-assessment")?.getAttribute(
        "role",
      ),
    ).toBe("status");

    await clickButton(container, "Restaurar padrão de VALE3 tendência anual");
    expect(latestDraft.assets.VALE3.driftAnnualPercent).toBe("5");

    await clickButton(container, "Entenda este valor: taxa de juros");
    expect(onOpenTopic).toHaveBeenCalledWith("risk-free-rate");

    await changeInput(container, "simulation-settings-petr4-volatility-annual-input", "1001");
    expect(
      container.querySelector("#simulation-settings-petr4-volatility-annual-assessment")?.getAttribute(
        "role",
      ),
    ).toBe("alert");
    expect(
      requiredInput(container, "simulation-settings-petr4-volatility-annual-input").getAttribute(
        "aria-invalid",
      ),
    ).toBe("true");

    await clickButton(container, "Descartar alterações");
    expect(latestDraft.riskFreeRatePercent).toBe("12");
    expect(latestDraft.assets.PETR4.volatilityAnnualPercent).toBe("40");
    expect(latestDraft.assets.VALE3.driftAnnualPercent).toBe("8");

    await changeInput(container, "simulation-settings-risk-free-rate-input", "13");
    const reviewButton = findButton(container, "Revisar e aplicar");
    reviewButton.focus();
    expect(document.activeElement).toBe(reviewButton);
    expect(reviewButton.closest(".simulation-settings-pending-bar")).not.toBeNull();
    await act(async () => reviewButton.click());
    expect(onReview).toHaveBeenCalledOnce();
  });
});

function createRevision(
  id: string,
  riskFreeRate: number,
  petrVolatility: number,
  petrDrift: number,
  valeVolatility: number,
  valeDrift: number,
): SimulationAssumptionRevision {
  return {
    id,
    simulationId: "simulation-1",
    effectiveFromDay: id === "initial" ? 0 : 12,
    createdAt: "2026-07-21T12:00:00.000Z",
    previousRevisionId: id === "initial" ? null : "initial",
    riskFreeRate,
    assets: [
      { ticker: "PETR4", volatilityAnnual: petrVolatility, driftAnnual: petrDrift },
      { ticker: "VALE3", volatilityAnnual: valeVolatility, driftAnnual: valeDrift },
    ],
  };
}

function createViewModel(): SimulationSettingsViewModel {
  return {
    simulationId: "simulation-1",
    simulationName: "Estudo guiado",
    currentDay: 12,
    customizedValueCount: 5,
    hasReservedFuture: true,
    canEdit: true,
    riskFreeRate: { defaultPercent: 10, currentPercent: 12, newPercent: null },
    usedAssets: [
      {
        ticker: "PETR4",
        name: "PETR4 sintética",
        assetClass: "stock",
        isUsed: true,
        volatilityAnnual: { defaultPercent: 32, currentPercent: 40, newPercent: null },
        driftAnnual: { defaultPercent: 6, currentPercent: 7, newPercent: null },
      },
    ],
    otherAssets: [
      {
        ticker: "VALE3",
        name: "VALE3 sintética",
        assetClass: "stock",
        isUsed: false,
        volatilityAnnual: { defaultPercent: 34, currentPercent: 36, newPercent: null },
        driftAnnual: { defaultPercent: 5, currentPercent: 8, newPercent: null },
      },
    ],
  };
}

function requiredInput(container: ParentNode, id: string): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(`#${id}`);
  if (!input) throw new Error(`Expected input ${id}.`);
  return input;
}

function assertDescribedByTargetsExist(container: ParentNode, input: HTMLInputElement): void {
  const describedBy = input.getAttribute("aria-describedby")?.split(/\s+/).filter(Boolean) ?? [];
  expect(describedBy.length).toBeGreaterThanOrEqual(3);
  for (const id of describedBy) {
    expect(container.querySelector(`#${id}`), `Missing aria-describedby target ${id}`).not.toBeNull();
  }
}

async function changeInput(container: ParentNode, id: string, value: string): Promise<void> {
  const input = requiredInput(container, id);
  await act(async () => {
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (!valueSetter) throw new Error("Expected the native input value setter.");
    valueSetter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function clickButton(container: ParentNode, accessibleName: string): Promise<void> {
  const button = findButton(container, accessibleName);
  await act(async () => button.click());
}

function findButton(container: ParentNode, accessibleName: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) =>
      candidate.getAttribute("aria-label") === accessibleName ||
      candidate.textContent?.trim() === accessibleName,
  );
  if (!button) throw new Error(`Expected button ${accessibleName}.`);
  return button;
}
