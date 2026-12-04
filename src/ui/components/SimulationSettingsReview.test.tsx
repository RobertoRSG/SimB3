// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ASSET_CATALOG } from "../../catalog/assetCatalog";
import { createSimulationAssumptionRevision } from "../../assumptions/simulationAssumptions";
import {
  createSimulationSettingsDraft,
  updateSimulationSettingsDraft,
  updateSimulationSettingsDraftRiskFreeRate,
  validateSimulationSettingsDraft,
  type SimulationSettingsReview as SettingsReviewModel,
} from "../simulationSettingsDraft";
import { SimulationSettingsReview } from "./SimulationSettingsReview";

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

describe("SimulationSettingsReview", () => {
  it("keeps review consequences in readable cards instead of a wide comparison table", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const changesRule = styles.match(/\.simulation-settings-review-changes \{[^}]*\}/)?.[0] ?? "";
    const impactRule = styles.match(/\.simulation-settings-impact-columns \{[^}]*\}/)?.[0] ?? "";

    expect(changesRule).toContain("display: grid");
    expect(impactRule).toContain("repeat(auto-fit, minmax(min(100%, 240px), 1fr))");
    expect(styles).not.toMatch(/\.simulation-settings-review[^{]*\{[^}]*display: table/);
  });

  it("shows before-to-after consequences and blocks reserved-future apply until acknowledgement", () => {
    const markup = renderToStaticMarkup(
      <SimulationSettingsReview
        review={validReview}
        hasReservedFuture
        confirmReservedFutureDiscard={false}
        isApplying={false}
        onConfirmReservedFutureDiscardChange={() => {}}
        onBack={() => {}}
        onApply={() => {}}
      />,
    );
    const container = document.createElement("div");
    container.innerHTML = markup;

    expect(container.textContent).toContain("12% → 15%");
    expect(container.textContent).toContain("Será afetado");
    expect(container.textContent).toContain("Não será afetado");
    expect(container.textContent).toContain("novas cotações teóricas de opções");
    expect(container.textContent).toContain("candles confirmados");
    expect(container.textContent).toContain("dias ocultos foram calculados com os valores anteriores");
    expect(container.querySelector<HTMLInputElement>("#simulation-settings-confirm-reserved-future")).not.toBeNull();
    expect(findButton(container, "Aplicar alterações").disabled).toBe(true);
  });

  it("renders a SMAL11 29% to 30% review without a binary percentage artifact", () => {
    const revision = createSimulationAssumptionRevision({
      simulation: {
        id: "simulation-a",
        riskFreeRate: 0.105,
        createdAt: "2026-07-21T12:00:00.000Z",
      },
      assets: ASSET_CATALOG,
      id: "revision-current",
      createdAt: "2026-07-21T12:00:00.000Z",
    });
    const review = validateSimulationSettingsDraft(
      updateSimulationSettingsDraft(
        createSimulationSettingsDraft(revision),
        "SMAL11",
        "volatilityAnnualPercent",
        "30",
      ),
      revision,
    );
    const change = review.changes.find((candidate) => candidate.key === "1:SMAL11:volatilityAnnual");
    const markup = renderToStaticMarkup(
      <SimulationSettingsReview
        review={review}
        hasReservedFuture={false}
        confirmReservedFutureDiscard={false}
        isApplying={false}
        onConfirmReservedFutureDiscardChange={() => {}}
        onBack={() => {}}
        onApply={() => {}}
      />,
    );
    const container = document.createElement("div");
    container.innerHTML = markup;

    expect(change).toMatchObject({ beforePercent: 29, afterPercent: 30 });
    expect(container.querySelector(".simulation-settings-before-after")?.textContent).toContain(
      "29% → 30%",
    );
    expect(container.textContent).not.toMatch(/28[,.]999/);
  });

  it("renders a tiny valid ratio as a full pt-BR decimal in the mounted review", async () => {
    const revision = createSimulationAssumptionRevision({
      simulation: {
        id: "simulation-a",
        riskFreeRate: 1e-9,
        createdAt: "2026-07-21T12:00:00.000Z",
      },
      assets: ASSET_CATALOG,
      id: "revision-current",
      createdAt: "2026-07-21T12:00:00.000Z",
    });
    const review = validateSimulationSettingsDraft(
      updateSimulationSettingsDraftRiskFreeRate(
        createSimulationSettingsDraft(revision),
        "0,0000002",
      ),
      revision,
    );
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mountedRoots.push(root);
    await act(async () =>
      root.render(
        <SimulationSettingsReview
          review={review}
          hasReservedFuture={false}
          confirmReservedFutureDiscard={false}
          isApplying={false}
          onConfirmReservedFutureDiscardChange={() => {}}
          onBack={() => {}}
          onApply={() => {}}
        />,
      ),
    );

    const beforeAfter = container.querySelector(".simulation-settings-before-after");
    expect(review.changes[0]).toMatchObject({ beforePercent: 1e-7, afterPercent: 2e-7 });
    expect(beforeAfter?.textContent).toContain("0,0000001% → 0,0000002%");
    expect(beforeAfter?.getAttribute("aria-label")).toContain(
      "antes 0,0000001%, depois 0,0000002%",
    );
    expect(container.textContent).not.toMatch(/e-7/i);
  });

  it("blocks apply when the review contains technical errors", () => {
    const markup = renderToStaticMarkup(
      <SimulationSettingsReview
        review={{ ...validReview, hasErrors: true, values: null }}
        hasReservedFuture={false}
        confirmReservedFutureDiscard={false}
        isApplying={false}
        onConfirmReservedFutureDiscardChange={() => {}}
        onBack={() => {}}
        onApply={() => {}}
      />,
    );
    const container = document.createElement("div");
    container.innerHTML = markup;

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Corrija os valores bloqueados",
    );
    expect(findButton(container, "Aplicar alterações").disabled).toBe(true);
  });

  it("returns to editing from the focused review action", async () => {
    const onBack = vi.fn();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mountedRoots.push(root);
    await act(async () =>
      root.render(
        <SimulationSettingsReview
          review={validReview}
          hasReservedFuture={false}
          confirmReservedFutureDiscard={false}
          isApplying={false}
          onConfirmReservedFutureDiscardChange={() => {}}
          onBack={onBack}
          onApply={() => {}}
        />,
      ),
    );

    const backButton = findButton(container, "Voltar e editar");
    backButton.focus();
    expect(document.activeElement).toBe(backButton);
    await act(async () => backButton.click());
    expect(onBack).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="status"]')?.textContent).toContain(
      "a partir do próximo dia",
    );
  });

  it("guards a deferred apply locally, releases controls after failure and retains the parent draft for retry", async () => {
    const failedApply = deferred<void>();
    const successfulRetry = deferred<void>();
    const applyRequest = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(() => failedApply.promise)
      .mockImplementationOnce(() => successfulRetry.promise);

    function Harness() {
      const [confirmed, setConfirmed] = useState(false);
      const [parentDraft, setParentDraft] = useState("15");
      const onApply = async () => {
        await applyRequest();
        setParentDraft("aplicado");
      };
      return (
        <>
          <output data-testid="parent-draft">{parentDraft}</output>
          <SimulationSettingsReview
            review={validReview}
            hasReservedFuture
            confirmReservedFutureDiscard={confirmed}
            isApplying={false}
            onConfirmReservedFutureDiscardChange={setConfirmed}
            onBack={() => {}}
            onApply={onApply}
          />
        </>
      );
    }

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mountedRoots.push(root);
    await act(async () => root.render(<Harness />));

    const acknowledgement = container.querySelector<HTMLInputElement>(
      "#simulation-settings-confirm-reserved-future",
    );
    if (!acknowledgement) throw new Error("Expected reserved-future acknowledgement.");
    await act(async () => {
      acknowledgement.click();
    });
    expect(acknowledgement.checked).toBe(true);
    expect(findButton(container, "Aplicar alterações").disabled).toBe(false);

    await act(async () => {
      const applyButton = findButton(container, "Aplicar alterações");
      applyButton.click();
      applyButton.click();
      await Promise.resolve();
    });
    expect(applyRequest).toHaveBeenCalledOnce();
    expect(findButton(container, "Aplicando...").disabled).toBe(true);
    expect(findButton(container, "Voltar e editar").disabled).toBe(true);
    expect(acknowledgement.disabled).toBe(true);
    expect(container.querySelector('[data-testid="parent-draft"]')?.textContent).toBe("15");

    await act(async () => {
      failedApply.reject(new Error("IndexedDB unavailable"));
      await failedApply.promise.catch(() => undefined);
      await Promise.resolve();
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "As alterações não foram aplicadas",
    );
    expect(container.querySelector('[data-testid="parent-draft"]')?.textContent).toBe("15");
    expect(findButton(container, "Aplicar alterações").disabled).toBe(false);
    expect(findButton(container, "Voltar e editar").disabled).toBe(false);
    expect(acknowledgement.disabled).toBe(false);

    await act(async () => {
      findButton(container, "Aplicar alterações").click();
      await Promise.resolve();
    });
    expect(findButton(container, "Aplicando...").disabled).toBe(true);
    expect(applyRequest).toHaveBeenCalledTimes(2);

    await act(async () => {
      successfulRetry.resolve();
      await successfulRetry.promise;
      await Promise.resolve();
    });
    expect(container.querySelector('[data-testid="parent-draft"]')?.textContent).toBe("aplicado");
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(findButton(container, "Aplicar alterações").disabled).toBe(false);
  });
});

const validReview: SettingsReviewModel = {
  changes: [
    {
      key: "0:riskFreeRate",
      label: "Taxa de juros",
      beforePercent: 12,
      afterPercent: 15,
      assessment: { kind: "valid" },
      affects: [
        "novas cotações teóricas de opções",
        "novas projeções de risco e Monte Carlo",
      ],
      doesNotAffect: ["candles confirmados", "eventos históricos"],
    },
  ],
  values: { riskFreeRate: 0.15, assets: [] },
  hasErrors: false,
  hasWarnings: false,
};

function findButton(container: ParentNode, name: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) => candidate.textContent?.trim() === name,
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
