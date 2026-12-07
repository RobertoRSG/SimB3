// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SimulatedAccount } from "../account/accountTypes";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import {
  createDefaultPortfolio,
  createDefaultSimulation,
  createDefaultTradeThesis,
} from "../domain/factories";
import type { ProjectState, Simulation } from "../domain/types";
import { V2_GUIDED_ONBOARDING_STORAGE_KEY } from "../onboarding/onboardingPreference";
import { buildOptionQuote } from "../options/optionQuote";
import { generateSyntheticMarketSegment } from "../simulation/syntheticMarket";
import App, { synchronizeSimulationRiskFreeRateForDay } from "../App";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const storageHarness = vi.hoisted(() => ({
  project: null as ProjectState | null,
  updateStoredProjectState: vi.fn(),
  replaceStoredProjectState: vi.fn(),
  clearStoredProjectState: vi.fn(),
  saveSimulationWithPortfolios: vi.fn(),
  saveTradeThesis: vi.fn(),
  saveJournalEntryWithSimulation: vi.fn(),
  saveSimulationRunWithJournalEntry: vi.fn(),
}));

const monteCarloHarness = vi.hoisted(() => ({
  snapshots: [] as Array<{ enabled: boolean; input: unknown }>,
}));

vi.mock("echarts/core", () => ({
  use: vi.fn(),
  init: vi.fn(() => {
    let disposed = false;
    return {
      dispose: () => {
        disposed = true;
      },
      isDisposed: () => disposed,
      off: vi.fn(),
      on: vi.fn(),
      resize: vi.fn(),
      setOption: vi.fn(),
    };
  }),
}));

vi.mock("../storage/indexedDb", () => ({
  listSimulations: vi.fn(async () => storageHarness.project?.simulations ?? []),
  listPortfoliosBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.portfolios.filter((item) => item.simulationId === simulationId) ?? []),
  listRunsBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.runs.filter((item) => item.simulationId === simulationId) ?? []),
  listJournalEntriesBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.journalEntries.filter((item) => item.simulationId === simulationId) ?? []),
  listTradeThesesBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.tradeTheses.filter((item) => item.simulationId === simulationId) ?? []),
  listSimulatedAccountsBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.simulatedAccounts.filter((item) => item.simulationId === simulationId) ?? []),
  listSimulatedOrdersBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.simulatedOrders.filter((item) => item.simulationId === simulationId) ?? []),
  listPendingOrdersBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.pendingOrders.filter((item) => item.simulationId === simulationId) ?? []),
  listTimelineEventsBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.timelineEvents.filter((item) => item.simulationId === simulationId) ?? []),
  listAccountCheckpointsBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.accountCheckpoints.filter((item) => item.simulationId === simulationId) ?? []),
  listMarketSegmentsBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.marketSegments.filter((item) => item.simulationId === simulationId) ?? []),
  listMarketCandlesBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.marketCandles.filter((item) => item.simulationId === simulationId) ?? []),
  listDailyAccountSnapshotsBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.dailyAccountSnapshots.filter((item) => item.simulationId === simulationId) ?? []),
  listOptionContractsBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.optionContracts.filter((item) => item.simulationId === simulationId) ?? []),
  listOptionQuotesBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.optionQuotes.filter((item) => item.simulationId === simulationId) ?? []),
  listAssumptionRevisionsBySimulation: vi.fn(async (simulationId: string) =>
    storageHarness.project?.assumptionRevisions.filter((item) => item.simulationId === simulationId) ?? []),
  updateStoredProjectState: storageHarness.updateStoredProjectState,
  replaceStoredProjectState: storageHarness.replaceStoredProjectState,
  clearStoredProjectState: storageHarness.clearStoredProjectState,
  saveSimulationWithPortfolios: storageHarness.saveSimulationWithPortfolios,
  saveTradeThesis: storageHarness.saveTradeThesis,
  saveJournalEntryWithSimulation: storageHarness.saveJournalEntryWithSimulation,
  saveSimulationRunWithJournalEntry: storageHarness.saveSimulationRunWithJournalEntry,
}));

vi.mock("../ui/useOperationalMonteCarlo", () => ({
  useOperationalMonteCarlo: (input: { enabled: boolean; input: unknown }) => {
    monteCarloHarness.snapshots.push({ enabled: input.enabled, input: input.input });
    return { state: { status: "idle" as const }, recalculate: () => {} };
  },
}));

const mountedRoots: Root[] = [];

beforeAll(async () => {
  await import("../ui/components/GuideAndSettingsWorkspace");
});

beforeEach(() => {
  storageHarness.project = null;
  storageHarness.updateStoredProjectState.mockReset().mockResolvedValue(undefined);
  storageHarness.replaceStoredProjectState.mockReset().mockResolvedValue(undefined);
  storageHarness.clearStoredProjectState.mockReset().mockResolvedValue(undefined);
  storageHarness.saveSimulationWithPortfolios.mockReset().mockResolvedValue(undefined);
  storageHarness.saveTradeThesis.mockReset().mockResolvedValue(undefined);
  storageHarness.saveJournalEntryWithSimulation.mockReset().mockResolvedValue(undefined);
  storageHarness.saveSimulationRunWithJournalEntry.mockReset().mockResolvedValue(undefined);
  monteCarloHarness.snapshots.length = 0;
  vi.restoreAllMocks();
  window.confirm = vi.fn(() => true);
  window.localStorage.clear();
  window.localStorage.setItem(
    V2_GUIDED_ONBOARDING_STORAGE_KEY,
    JSON.stringify({ version: 1, status: "completed" }),
  );
});

afterEach(() => {
  for (const root of mountedRoots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
});

describe("App option ticket lifecycle", () => {
  it.each(["call", "put"] as const)("clears a confirmed %s sale but preserves cancelled and failed drafts", async (type) => {
    storageHarness.project = buildReservedFutureProject();
    const { container } = await mountApp(false);
    await clickButton(container, "Opções");
    const sell = [...container.querySelectorAll<HTMLButtonElement>('button[aria-label]')]
      .find((button) => button.getAttribute("aria-label")?.startsWith(`Vender PETR4-${type === "call" ? "C" : "P"}-`));
    expect(sell).toBeDefined();
    await act(async () => sell!.click());
    const selector = 'input[aria-label="Quantidade de opções"]';
    await changeInputBySelector(container, selector, "100");

    window.confirm = vi.fn(() => false);
    await clickButton(container, "Confirmar venda");
    expect(requiredInput(container, "", selector).value).toBe("100");

    window.confirm = vi.fn(() => true);
    storageHarness.updateStoredProjectState.mockRejectedValueOnce(new Error("test storage failure"));
    await clickButton(container, "Confirmar venda");
    expect(container.textContent).toContain("test storage failure");
    expect(requiredInput(container, "", selector).value).toBe("100");

    await clickButton(container, "Confirmar venda");
    expect(container.textContent).toContain("Ordem de opção simulada registrada.");
    expect(requiredInput(container, "", selector).value).toBe("");
    expect(findButton(container, "Confirmar venda").disabled).toBe(true);
    expect(container.querySelector(".option-risk-warning")).toBeNull();
    expect(container.querySelector(".option-detail-band")?.textContent).toContain("Coberta");

    if (type === "call") {
      await changeInputBySelector(container, selector, "100");
      expect(container.querySelector(".option-risk-warning")?.textContent).toContain("parcialmente coberta");
      expect(container.querySelector(".option-order-preview")?.textContent).toContain("-100 → -200");
    }
  });
});

describe("App guide and settings integration", () => {
  it("keeps the public build on V2 without legacy controls or labels", async () => {
    const { container } = await mountApp(false);

    expect(container.textContent).not.toContain("Abrir V1 legado");
    expect(container.textContent).not.toContain("V1 Beta");
    expect(container.querySelector(".account-onboarding")).not.toBeNull();

    await clickButton(container, "Guia e configurações");
    await vi.waitFor(() =>
      expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull(),
    );
    await changeInput(container, "guide-search-input", "Monte Carlo da estratégia V1");
    expect(container.textContent).toContain("Nenhum assunto encontrado");
    expect(container.textContent).not.toContain("Monte Carlo da estratégia V1");
  });

  it("keeps project state and restores onboarding preference when complete reset fails", async () => {
    const reloadPage = vi.fn();
    storageHarness.clearStoredProjectState.mockRejectedValueOnce(
      new Error("transaction aborted"),
    );
    const { container } = await mountApp(false, reloadPage);

    await clickButton(container, "Recomeçar do zero");
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    await clickButton(container, "Cancelar");
    expect(storageHarness.clearStoredProjectState).not.toHaveBeenCalled();

    await clickButton(container, "Recomeçar do zero");
    await clickButton(container, "Apagar dados locais");
    await vi.waitFor(() => expect(container.querySelector('[role="alert"]')).not.toBeNull());

    expect(container.textContent).toContain("transaction aborted");
    expect(container.querySelector(".account-onboarding")).not.toBeNull();
    expect(window.localStorage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY)).toBe(
      JSON.stringify({ version: 1, status: "completed" }),
    );
    expect(reloadPage).not.toHaveBeenCalled();

    storageHarness.clearStoredProjectState.mockResolvedValueOnce(undefined);
    await clickButton(container, "Apagar dados locais");
    await vi.waitFor(() => expect(reloadPage).toHaveBeenCalledOnce());
    expect(storageHarness.clearStoredProjectState).toHaveBeenCalledTimes(2);
    expect(window.localStorage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY)).toBeNull();
  });

  it("opens the isolated guided onboarding on the first visit and suppresses it after skip", async () => {
    window.localStorage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    const { container } = await mountApp();

    expect(container.querySelector(".guided-onboarding-shell")).not.toBeNull();
    expect(container.textContent).toContain("Boas-vindas ao SimB3");
    expectProjectPersistenceUntouched();

    await clickButton(container, "Pular apresentação");
    expect(container.querySelector(".guided-onboarding-shell")).toBeNull();
    expect(container.querySelector(".account-onboarding")).not.toBeNull();
    expect(document.activeElement).toBe(findButton(container, "Guia e configurações"));
    expect(window.localStorage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY)).toBe(
      JSON.stringify({ version: 1, status: "skipped" }),
    );
    expectProjectPersistenceUntouched();
  });

  it("restarts manually from the Guide even after skip", async () => {
    window.localStorage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    const { container } = await mountApp();
    await clickButton(container, "Pular apresentação");
    await clickButton(container, "Guia e configurações");
    await vi.waitFor(() =>
      expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull(),
    );

    await clickButton(container, "Conhecer o simulador");
    expect(container.querySelector(".guided-onboarding-shell")).not.toBeNull();
    expectProjectPersistenceUntouched();
  });

  it("keeps a dirty Guide draft visible when manual onboarding restart is cancelled", async () => {
    storageHarness.project = buildReservedFutureProject();
    const { container } = await mountApp();
    await clickButton(container, "Guia e configurações");
    await vi.waitFor(() =>
      expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull(),
    );
    await openSettings(container);
    await changeInput(container, "simulation-settings-risk-free-rate-input", "15");
    await clickButton(container, "Visão geral");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);

    await clickButton(container, "Conhecer o simulador");

    expect(confirm).toHaveBeenCalledOnce();
    expect(container.querySelector(".guided-onboarding-shell")).toBeNull();
    expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull();
    await openSettings(container);
    expect(requiredInput(container, "simulation-settings-risk-free-rate-input").value).toBe("15");
  });

  it("discards a demo on reload instead of resuming its selected thesis", async () => {
    window.localStorage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    const first = await mountApp();
    await advanceWelcomePrelude(first.container);
    await clickButton(first.container, "Explorar esta tese");
    await clickButton(first.container, "Enviar ordem simulada");
    expect(first.container.textContent).toContain("Estabilidade em mercado volátil");
    expect(first.container.textContent).toContain("Resultado do ativo");
    expect(first.container.querySelector(".guided-onboarding-demo")).not.toBeNull();

    const second = await mountApp();
    expect(second.container.querySelector(".guided-onboarding-welcome")).not.toBeNull();
    expect(second.container.querySelector(".guided-onboarding-demo")).toBeNull();
    expectProjectPersistenceUntouched();
  });

  it("discards the temporary purchase when the presentation is skipped", async () => {
    window.localStorage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    const { container } = await mountApp();
    await advanceWelcomePrelude(container);
    await clickButton(container, "Explorar esta tese");
    await clickButton(container, "Enviar ordem simulada");
    expect(container.textContent).toContain("Resultado do ativo");

    await clickButton(container, "Pular apresentação");

    expect(container.querySelector(".guided-onboarding-shell")).toBeNull();
    expect(container.querySelector(".account-onboarding")).not.toBeNull();
    expectProjectPersistenceUntouched();
  });

  it("completes 30 + 150 days without touching project persistence, import or export", async () => {
    window.localStorage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    const { container } = await mountApp();
    await advanceWelcomePrelude(container);
    await clickButton(container, "Explorar esta tese");
    await clickButton(container, "Enviar ordem simulada");
    expect(container.textContent).toContain("100 PETR4");
    expect(container.textContent).toContain("R$ 3.200,00");
    expectProjectPersistenceUntouched();
    await clickButton(container, "Próximo");
    await clickButton(container, "Gerar segmento");
    await clickButton(container, "Próximo");
    await clickButton(container, "Avançar dia");
    await clickButton(container, "Próximo");
    await clickButton(container, "Final");
    await clickButton(container, "Próximo");
    await advanceTutorialReadings(container);
    expect(container.textContent).toContain("Amplie o mesmo cenário até 180 dias");

    await clickButton(container, "Gerar segmento");
    const finalButton = findButton(container, "Ir direto ao dia 180");
    expect(finalButton.disabled).toBe(false);
    finalButton.focus();
    expect(document.activeElement).toBe(finalButton);
    await act(async () => finalButton.click());
    expect(document.activeElement).toBe(container.querySelector("#guided-tutorial-card-title"));
    await clickButton(container, "Próximo");
    await advanceTutorialReadings(container);
    expect(container.textContent).toContain("180 dias confirmados");
    expect(document.activeElement).toBe(container.querySelector("#guided-tutorial-card-title"));
    await clickButton(container, "Criar minha simulação");

    expect(container.querySelector(".guided-onboarding-shell")).toBeNull();
    expect(container.querySelector(".account-onboarding")).not.toBeNull();
    expect(window.localStorage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY)).toBe(
      JSON.stringify({ version: 1, status: "completed" }),
    );
    expectProjectPersistenceUntouched();
  });

  it("discards the completed demo when exploring another thesis", async () => {
    window.localStorage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    const { container } = await mountApp();
    await advanceWelcomePrelude(container);
    await clickButton(container, "Explorar esta tese");
    await completeGuidedJourney(container);

    await clickButton(container, "Explorar outra tese");
    expect(container.querySelector(".guided-onboarding-thesis-picker")).not.toBeNull();
    expect(container.querySelector(".guided-onboarding-demo")).toBeNull();
    expect(window.localStorage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY)).toBeNull();
    expectProjectPersistenceUntouched();
  });

  it("returns to an existing real workspace without creating another account", async () => {
    storageHarness.project = buildReservedFutureProject();
    const realAccountCount = storageHarness.project.simulatedAccounts.length;
    window.localStorage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    const { container } = await mountApp();
    storageHarness.updateStoredProjectState.mockClear();
    storageHarness.replaceStoredProjectState.mockClear();

    await advanceWelcomePrelude(container);
    await clickButton(container, "Explorar esta tese");
    await completeGuidedJourney(container);
    await clickButton(container, "Criar minha simulação");

    expect(container.querySelector(".v2-operational-workspace")).not.toBeNull();
    expect(storageHarness.project.simulatedAccounts).toHaveLength(realAccountCount);
    expectProjectPersistenceUntouched();
  });

  it("treats invalid local onboarding storage as a safe first visit", async () => {
    window.localStorage.setItem(V2_GUIDED_ONBOARDING_STORAGE_KEY, "invalid-json");
    const { container } = await mountApp();

    expect(container.querySelector(".guided-onboarding-shell")).not.toBeNull();
    expectProjectPersistenceUntouched();
  });

  it("keeps permanent guide actions in the global topbar and onboarding", async () => {
    const { container } = await mountApp();
    const guideActions = [...container.querySelectorAll<HTMLButtonElement>("button")].filter(
      (button) => button.textContent === "Guia e configurações",
    );

    expect(guideActions).toHaveLength(2);

    await act(async () => guideActions[0].click());
    await vi.waitFor(() =>
      expect(container.querySelector(".guide-settings-workspace")).not.toBeNull(),
    );
  });

  it("routes permanent guide actions and restores each operational origin", async () => {
    const { container } = await mountApp();

    await clickGuideTopic(container, "synthetic-market");
    await expectGuideLocation(container, "understand", "synthetic-market");
    await returnFromGuide(container);
    expect(container.querySelector(".account-onboarding")).not.toBeNull();

    await clickButton(container, "Iniciar carteira simulada");
    await vi.waitFor(() =>
      expect(container.querySelector(".v2-operational-workspace")).not.toBeNull(),
    );

    const routes = [
      {
        openSurface: async () => {},
        topicId: "synthetic-market",
        section: "understand",
        originSelector: ".v2-operational-workspace",
      },
      {
        openSurface: async () => clickButton(container, "Opções"),
        topicId: "option-chain",
        section: "understand",
        originSelector: ".options-workspace",
      },
      {
        openSurface: async () => {
          await clickButtonContaining(container, "Voltar ao mercado");
          await clickButton(container, "Risco da carteira");
        },
        topicId: "risk-percentiles-p5",
        section: "calculations",
        originSelector: ".operational-risk-panel",
      },
    ] as const;

    for (const route of routes) {
      await route.openSurface();
      await vi.waitFor(() =>
        expect(container.querySelector(route.originSelector)).not.toBeNull(),
      );
      await clickGuideTopic(container, route.topicId);
      await expectGuideLocation(container, route.section, route.topicId);
      await returnFromGuide(container);
      expect(container.querySelector(route.originSelector)).not.toBeNull();
    }
  });

  it("returns an Exercise guide topic to V1 after switching from V2", async () => {
    const { container } = await mountApp();

    await clickButton(container, "Abrir V1 legado");
    await clickButton(container, "Leitura de vencimento");
    await vi.waitFor(() =>
      expect(container.querySelector('button[data-topic-id="exercise-vs-close"]')).not.toBeNull(),
    );

    await clickGuideTopic(container, "exercise-vs-close");
    await expectGuideLocation(container, "calculations", "exercise-vs-close");
    await returnFromGuide(container);

    expect(container.querySelector(".workspace")).not.toBeNull();
    expect(container.textContent).toContain("Voltar para V2 operacional");
  });

  it("restores the materialized simulation rate from the retained historical revision", () => {
    const project = buildTwoSimulationProject();
    const target = project.simulations[0];
    const initialRevision = project.assumptionRevisions.find(
      (revision) => revision.simulationId === target.id,
    )!;
    const futureRevision = {
      ...initialRevision,
      id: "revision-future",
      effectiveFromDay: 12,
      previousRevisionId: initialRevision.id,
      riskFreeRate: 0.2,
      createdAt: "2026-07-21T13:00:00.000Z",
    };
    const currentSimulations = project.simulations.map((simulation) =>
      simulation.id === target.id ? { ...simulation, riskFreeRate: 0.2 } : simulation,
    );

    const restored = synchronizeSimulationRiskFreeRateForDay({
      simulations: currentSimulations,
      assumptionRevisions: [...project.assumptionRevisions, futureRevision],
      simulationId: target.id,
      day: 5,
      updatedAt: "2026-07-21T14:00:00.000Z",
    });

    expect(restored.find((simulation) => simulation.id === target.id)).toMatchObject({
      riskFreeRate: initialRevision.riskFreeRate,
      updatedAt: "2026-07-21T14:00:00.000Z",
    });
    expect(restored.find((simulation) => simulation.id !== target.id)).toBe(
      currentSimulations.find((simulation) => simulation.id !== target.id),
    );
    expect(currentSimulations.find((simulation) => simulation.id === target.id)?.riskFreeRate).toBe(
      0.2,
    );
  });

  it("does not create a revision for an in-range formatting-equivalent draft", async () => {
    const { container } = await mountApp();
    await openGuideFromLegacy(container);
    await openSettings(container);

    await changeInput(container, "simulation-settings-risk-free-rate-input", "10,5");

    expect(findButton(container, "Revisar e aplicar").disabled).toBe(true);
    expect(container.textContent).toContain("Nenhuma alteração pendente");
    expect(storageHarness.updateStoredProjectState).not.toHaveBeenCalled();
  });

  it("renders the lazy guide before onboarding and applies a day-one revision to the first market", async () => {
    const { container } = await mountApp();
    expect(container.textContent).toContain("Quanto você quer simular?");

    await openGuideFromLegacy(container);
    expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull();
    expect(container.textContent).not.toContain("Quanto você quer simular?");

    await openSettings(container);
    await changeInput(container, "simulation-settings-petr4-volatility-annual-input", "80");
    await clickButton(container, "Revisar e aplicar");
    await clickButton(container, "Aplicar alterações");

    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledOnce());
    const persistedAfterApply = storageHarness.updateStoredProjectState.mock.calls[0][1] as ProjectState;
    expect(Object.keys(persistedAfterApply).sort()).toEqual(projectStateKeys);
    expect(persistedAfterApply.assumptionRevisions).toHaveLength(2);
    expect(persistedAfterApply.assumptionRevisions[1]).toMatchObject({
      effectiveFromDay: 1,
      previousRevisionId: persistedAfterApply.assumptionRevisions[0].id,
    });
    expect(
      persistedAfterApply.assumptionRevisions[1].assets.find((asset) => asset.ticker === "PETR4"),
    ).toMatchObject({ volatilityAnnual: 0.8 });
    expect(persistedAfterApply.timelineEvents).toContainEqual(
      expect.objectContaining({
        accountId: null,
        day: 0,
        kind: "assumptions_changed",
        metadata: expect.objectContaining({ effectiveFromDay: 1 }),
      }),
    );
    expect(persistedAfterApply.timelineEvents.some((event) => event.kind === "future_discarded")).toBe(false);

    await vi.waitFor(() =>
      expect(container.textContent).toContain("Os novos valores começam no próximo dia"),
    );

    await changeInput(container, "simulation-settings-petr4-volatility-annual-input", "90");
    await clickButton(container, "Revisar e aplicar");
    await clickButton(container, "Aplicar alterações");

    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledTimes(2));
    const persistedAfterSecondApply = storageHarness.updateStoredProjectState.mock.calls[1][1] as ProjectState;
    expect(persistedAfterSecondApply.assumptionRevisions).toHaveLength(3);
    expect(persistedAfterSecondApply.assumptionRevisions[2]).toMatchObject({
      effectiveFromDay: 1,
      previousRevisionId: persistedAfterSecondApply.assumptionRevisions[1].id,
    });
    expect(
      persistedAfterSecondApply.timelineEvents[persistedAfterSecondApply.timelineEvents.length - 1],
    ).toMatchObject({
      detail: expect.stringContaining("80.00% -> 90.00%"),
      metadata: expect.objectContaining({
        previousRevisionId: persistedAfterSecondApply.assumptionRevisions[1].id,
      }),
    });
    await vi.waitFor(() =>
      expect(container.textContent).toContain("Os novos valores começam no próximo dia"),
    );
    await clickButton(container, "Voltar à simulação");
    expect(container.textContent).toContain("Voltar para V2 operacional");
    await clickButton(container, "Voltar para V2 operacional");
    await clickButton(container, "Iniciar carteira simulada");
    await vi.waitFor(() => expect(container.textContent).toContain("Controles de mercado"));
    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledTimes(3));
    await clickButton(container, "Opções");

    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledTimes(4));
    const persistedDayZeroOptions = storageHarness.updateStoredProjectState.mock.calls[3][1] as ProjectState;
    const dayZeroCall = persistedDayZeroOptions.optionContracts.find(
      (contract) => contract.underlyingTicker === "PETR4" && contract.type === "call",
    )!;
    const dayZeroQuote = persistedDayZeroOptions.optionQuotes.find(
      (quote) => quote.contractId === dayZeroCall.id && quote.day === 0,
    )!;
    expect(dayZeroQuote.volatilityAnnual).toBe(
      persistedAfterApply.assumptionRevisions[0].assets.find(
        (asset) => asset.ticker === "PETR4",
      )?.volatilityAnnual,
    );

    await clickButtonContaining(container, "Voltar ao mercado");
    await clickButton(container, "Gerar segmento");

    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledTimes(5));
    const persistedAfterMarket = storageHarness.updateStoredProjectState.mock.calls[4][1] as ProjectState;
    const firstPetrCandle = persistedAfterMarket.marketCandles.find(
      (candle) => candle.ticker === "PETR4" && candle.day === 1,
    );
    expect(firstPetrCandle?.effectiveVolatilityAnnual).toBe(0.54);
  });

  it("keeps a missing day-zero option quote on day-zero assumptions while day one uses the applied revision", async () => {
    storageHarness.project = {
      ...buildReservedFutureProject(),
      marketSegments: [],
      marketCandles: [],
    };
    const initialRevision = storageHarness.project.assumptionRevisions[0];
    const { container } = await mountApp();

    await openGuideFromLegacy(container);
    await openSettings(container);
    await changeInput(container, "simulation-settings-risk-free-rate-input", "20");
    await changeInput(container, "simulation-settings-petr4-volatility-annual-input", "80");
    expect(findButton(container, "Revisar e aplicar").disabled).toBe(false);
    await clickButton(container, "Revisar e aplicar");
    await vi.waitFor(() =>
      expect(container.querySelector(".simulation-settings-review")).not.toBeNull(),
    );
    await clickButton(container, "Aplicar alterações");
    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledOnce());

    const applied = storageHarness.updateStoredProjectState.mock.calls[0][1] as ProjectState;
    const appliedRevision = applied.assumptionRevisions[1];
    expect(appliedRevision).toMatchObject({ effectiveFromDay: 1, riskFreeRate: 0.2 });
    expect(
      appliedRevision.assets.find((asset) => asset.ticker === "PETR4")?.volatilityAnnual,
    ).toBe(0.8);

    await returnFromGuide(container);
    await clickButton(container, "Voltar para V2 operacional");
    await clickButton(container, "Opções");
    await vi.waitFor(() =>
      expect(storageHarness.updateStoredProjectState).toHaveBeenCalledTimes(2),
    );
    const withDayZeroOptions = storageHarness.updateStoredProjectState.mock.calls[1][1] as ProjectState;
    const call = withDayZeroOptions.optionContracts.find(
      (contract) => contract.underlyingTicker === "PETR4" && contract.type === "call",
    )!;
    const dayZeroQuote = withDayZeroOptions.optionQuotes.find(
      (quote) => quote.contractId === call.id && quote.day === 0,
    )!;
    const initialPetr4 = initialRevision.assets.find((asset) => asset.ticker === "PETR4")!;
    const expectedDayZero = buildOptionQuote({
      contract: call,
      day: 0,
      spot: dayZeroQuote.underlyingPrice,
      volatility: initialPetr4.volatilityAnnual,
      riskFreeRate: initialRevision.riskFreeRate,
      seed: 0,
    });

    expect(dayZeroQuote).toMatchObject({
      volatilityAnnual: initialPetr4.volatilityAnnual,
      theoreticalPrice: expectedDayZero.theoreticalPrice,
      marketPrice: expectedDayZero.marketPrice,
    });

    await clickButtonContaining(container, "Voltar ao mercado");
    await clickButton(container, "Gerar segmento");
    await vi.waitFor(() =>
      expect(storageHarness.updateStoredProjectState).toHaveBeenCalledTimes(3),
    );
    await clickButton(container, "Avançar dia");
    await vi.waitFor(() =>
      expect(storageHarness.updateStoredProjectState).toHaveBeenCalledTimes(4),
    );
    const afterDayOne = storageHarness.updateStoredProjectState.mock.calls[3][1] as ProjectState;
    const dayOneQuote = afterDayOne.optionQuotes.find(
      (quote) => quote.contractId === call.id && quote.day === 1,
    )!;
    const dayOneCandle = afterDayOne.marketCandles.find(
      (candle) => candle.ticker === "PETR4" && candle.day === 1,
    )!;
    const expectedDayOne = buildOptionQuote({
      contract: call,
      day: 1,
      spot: dayOneCandle.close,
      volatility: 0.8,
      riskFreeRate: 0.2,
      seed: afterDayOne.marketSegments[0].seed,
    });

    expect(dayOneQuote).toMatchObject({
      volatilityAnnual: 0.8,
      theoreticalPrice: expectedDayOne.theoreticalPrice,
      marketPrice: expectedDayOne.marketPrice,
    });
  });

  it("blocks every guide exit while apply persistence is pending and retains the review on rejection", async () => {
    storageHarness.project = buildTwoSimulationProject();
    let rejectFirstApply!: (reason: Error) => void;
    storageHarness.updateStoredProjectState.mockImplementationOnce(
      () => new Promise<void>((_resolve, reject) => {
        rejectFirstApply = reject;
      }),
    );
    const { container } = await mountApp();
    await openGuideFromLegacy(container);
    await openSettings(container);
    await changeInput(container, "simulation-settings-risk-free-rate-input", "15");
    await clickButton(container, "Revisar e aplicar");
    await clickButton(container, "Aplicar alterações");
    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledOnce());

    const confirm = vi.spyOn(window, "confirm");
    const returnButton = findButton(container, "Voltar à simulação");
    const workspaceToggle = findButton(container, "Abrir V1 legado");
    const createButton = container.querySelector<HTMLButtonElement>('button[aria-label="Nova simulação"]')!;
    const selectButton = [...container.querySelectorAll<HTMLButtonElement>(".simulation-item")].find(
      (button) => button.textContent?.includes("Estudo B"),
    )!;
    const deleteButton = container.querySelector<HTMLButtonElement>('button[aria-label="Remover Estudo B"]')!;
    const importButton = findButton(container, "Importar");
    const importInput = requiredInput(container, "", 'input[aria-label="Importar projeto JSON"]');

    for (const control of [
      returnButton,
      workspaceToggle,
      createButton,
      selectButton,
      deleteButton,
      importButton,
      importInput,
    ]) {
      expect(control.disabled).toBe(true);
      await act(async () => control.click());
    }
    Object.defineProperty(importInput, "files", {
      configurable: true,
      value: [new File(["{}"], "projeto.json", { type: "application/json" })],
    });
    await act(async () => importInput.dispatchEvent(new Event("change", { bubbles: true })));

    expect(confirm).not.toHaveBeenCalled();
    expect(storageHarness.updateStoredProjectState).toHaveBeenCalledOnce();
    expect(storageHarness.replaceStoredProjectState).not.toHaveBeenCalled();
    expect(storageHarness.saveSimulationWithPortfolios).not.toHaveBeenCalled();
    expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull();
    expect(container.textContent).toContain("Confira o que muda no próximo dia");
    expect(findButton(container, "Aplicando...").disabled).toBe(true);

    await act(async () => rejectFirstApply(new Error("IndexedDB indisponível")));
    await vi.waitFor(() => expect(container.textContent).toContain("O rascunho foi mantido"));
    expect(findButton(container, "Aplicar alterações").disabled).toBe(false);
    expect(returnButton.disabled).toBe(false);

    let resolveRecovery!: () => void;
    storageHarness.replaceStoredProjectState.mockImplementationOnce(
      () => new Promise<void>((resolve) => {
        resolveRecovery = resolve;
      }),
    );
    await clickButton(container, "Aplicar alterações");
    await vi.waitFor(() => expect(storageHarness.replaceStoredProjectState).toHaveBeenCalledOnce());
    expect(findButton(container, "Voltar à simulação").disabled).toBe(true);
    await act(async () => resolveRecovery());
    await vi.waitFor(() =>
      expect(container.textContent).toContain("Os novos valores começam no próximo dia"),
    );
    expect(findButton(container, "Voltar à simulação").disabled).toBe(false);
    await clickButton(container, "Voltar à simulação");
    expect(container.textContent).toContain("Voltar para V2 operacional");
  });

  it("does not let a V1 rename enter the persistence queue during a V2 commit", async () => {
    const project = buildReservedFutureProject();
    storageHarness.project = {
      ...project,
      marketSegments: [],
      marketCandles: [],
    };
    let resolveMarketCommit!: () => void;
    storageHarness.updateStoredProjectState.mockImplementationOnce(
      () => new Promise<void>((resolve) => {
        resolveMarketCommit = resolve;
      }),
    );
    const { container } = await mountApp();

    await clickButton(container, "Gerar segmento");
    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledOnce());
    await clickButton(container, "Renomear");
    await changeInputBySelector(container, 'input[aria-label="Nome da simulação"]', "Nome concorrente");
    await clickButton(container, "Salvar");

    expect(container.textContent).not.toContain("Nome concorrente");
    expect(storageHarness.saveSimulationWithPortfolios).not.toHaveBeenCalled();
    await act(async () => resolveMarketCommit());
    await vi.waitFor(() => expect(container.textContent).toContain("Controles de mercado"));
    expect(storageHarness.saveSimulationWithPortfolios).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Estudo reservado");

    await clickButton(container, "Renomear");
    await changeInputBySelector(container, 'input[aria-label="Nome da simulação"]', "Nome confirmado");
    await clickButton(container, "Salvar");
    await vi.waitFor(() => expect(storageHarness.saveSimulationWithPortfolios).toHaveBeenCalledOnce());
    expect(container.textContent).toContain("Nome confirmado");
  });

  it("keeps confirmed React state and the draft intact when persistence fails, then recovers by replacement", async () => {
    storageHarness.updateStoredProjectState.mockRejectedValueOnce(new Error("IndexedDB indisponível"));
    const { container } = await mountApp();
    await openGuideFromLegacy(container);
    await openSettings(container);
    await changeInput(container, "simulation-settings-risk-free-rate-input", "15");
    await clickButton(container, "Revisar e aplicar");
    await clickButton(container, "Aplicar alterações");

    await vi.waitFor(() => expect(container.textContent).toContain("O rascunho foi mantido"));
    expect(storageHarness.updateStoredProjectState).toHaveBeenCalledOnce();
    expect(storageHarness.replaceStoredProjectState).not.toHaveBeenCalled();
    await clickButton(container, "Voltar e editar");
    expect(requiredInput(container, "simulation-settings-risk-free-rate-input").value).toBe("15");
    expect(container.textContent).toContain("Valor vigente");
    expect(container.textContent).toContain("10,5%");

    await clickButton(container, "Revisar e aplicar");
    await clickButton(container, "Aplicar alterações");
    await vi.waitFor(() => expect(storageHarness.replaceStoredProjectState).toHaveBeenCalledOnce());
    expect(storageHarness.updateStoredProjectState).toHaveBeenCalledOnce();
    const recovered = storageHarness.replaceStoredProjectState.mock.calls[0][0] as ProjectState;
    expect(recovered.simulations[0].riskFreeRate).toBe(0.15);
    expect(recovered.assumptionRevisions).toHaveLength(2);
    await vi.waitFor(() =>
      expect(container.textContent).toContain("Os novos valores começam no próximo dia"),
    );
  });

  it("requires reserved-future acknowledgement and disables the worker while the guide is active", async () => {
    storageHarness.project = buildReservedFutureProject();
    const { container } = await mountApp();

    await clickButton(container, "Risco da carteira");
    await vi.waitFor(() =>
      expect(monteCarloHarness.snapshots.some((snapshot) => snapshot.enabled)).toBe(true),
    );
    await clickButton(container, "Abrir V1 legado");
    await clickButton(container, "Ajustar em Guia e configurações");
    await vi.waitFor(() =>
      expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull(),
    );
    expect(
      monteCarloHarness.snapshots[monteCarloHarness.snapshots.length - 1]?.enabled,
    ).toBe(false);

    await openSettings(container);
    await changeInput(container, "simulation-settings-risk-free-rate-input", "15");
    await clickButton(container, "Revisar e aplicar");
    const applyButton = findButton(container, "Aplicar alterações");
    expect(applyButton.disabled).toBe(true);
    const acknowledgement = requiredInput(
      container,
      "simulation-settings-confirm-reserved-future",
    );
    await act(async () => acknowledgement.click());
    expect(applyButton.disabled).toBe(false);
    await act(async () => applyButton.click());

    await vi.waitFor(() => expect(storageHarness.updateStoredProjectState).toHaveBeenCalledOnce());
    const persisted = storageHarness.updateStoredProjectState.mock.calls[0][1] as ProjectState;
    expect(persisted.marketSegments).toEqual([]);
    expect(persisted.marketCandles).toEqual([]);
    expect(persisted.timelineEvents.map((event) => event.kind)).toEqual(
      expect.arrayContaining(["future_discarded", "assumptions_changed"]),
    );
    expect(
      persisted.timelineEvents.find((event) => event.kind === "assumptions_changed")?.metadata,
    ).toMatchObject({ discardedReservedFuture: true });
  });

  it("routes every dirty exit through one guard and restores the captured origin without mutation on cancel", async () => {
    storageHarness.project = buildTwoSimulationProject();
    const { container } = await mountApp();
    await openGuideFromLegacy(container);
    await openSettings(container);
    await changeInput(container, "simulation-settings-risk-free-rate-input", "15");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const selectedBefore = activeSimulationName(container);

    await clickButtonContaining(container, "Estudo B");
    expect(activeSimulationName(container)).toBe(selectedBefore);
    expect(requiredInput(container, "simulation-settings-risk-free-rate-input").value).toBe("15");

    const simulationCount = container.querySelectorAll(".simulation-item-row").length;
    await clickButtonByAriaLabel(container, "Nova simulação");
    expect(container.querySelectorAll(".simulation-item-row")).toHaveLength(simulationCount);

    await clickButton(container, "Abrir V1 legado");
    expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull();

    const importInput = requiredInput(container, "", 'input[aria-label="Importar projeto JSON"]');
    Object.defineProperty(importInput, "files", {
      configurable: true,
      value: [new File(["{}"], "projeto.json", { type: "application/json" })],
    });
    await act(async () => importInput.dispatchEvent(new Event("change", { bubbles: true })));
    expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull();

    confirm.mockReset().mockReturnValueOnce(true).mockReturnValueOnce(false);
    await clickButtonByAriaLabel(container, "Remover Estudo B");
    expect(container.querySelectorAll(".simulation-item-row")).toHaveLength(simulationCount);
    expect(activeSimulationName(container)).toBe(selectedBefore);

    confirm.mockReset();
    const beforeUnload = new Event("beforeunload", { bubbles: false, cancelable: true });
    window.dispatchEvent(beforeUnload);
    expect(beforeUnload.defaultPrevented).toBe(true);
    expect(confirm).not.toHaveBeenCalled();

    confirm.mockReturnValue(false);
    const dirtyReturnButton = findButton(container, "Voltar à simulação");
    dirtyReturnButton.focus();
    expect(document.activeElement).toBe(dirtyReturnButton);
    await act(async () => dirtyReturnButton.click());
    expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull();
    expect(requiredInput(container, "simulation-settings-risk-free-rate-input").value).toBe("15");
    expect(document.activeElement).toBe(dirtyReturnButton);

    confirm.mockReturnValue(true);
    await clickButton(container, "Voltar à simulação");
    expect(container.textContent).toContain("Voltar para V2 operacional");
    expect(activeSimulationName(container)).toBe(selectedBefore);
  });
});

function expectProjectPersistenceUntouched(): void {
  expect(storageHarness.updateStoredProjectState).not.toHaveBeenCalled();
  expect(storageHarness.replaceStoredProjectState).not.toHaveBeenCalled();
  expect(storageHarness.saveSimulationWithPortfolios).not.toHaveBeenCalled();
  expect(storageHarness.saveTradeThesis).not.toHaveBeenCalled();
  expect(storageHarness.saveJournalEntryWithSimulation).not.toHaveBeenCalled();
  expect(storageHarness.saveSimulationRunWithJournalEntry).not.toHaveBeenCalled();
}

async function completeGuidedJourney(container: ParentNode): Promise<void> {
  await clickButton(container, "Enviar ordem simulada");
  await clickButton(container, "Próximo");
  await clickButton(container, "Gerar segmento");
  await clickButton(container, "Próximo");
  await clickButton(container, "Avançar dia");
  await clickButton(container, "Próximo");
  await clickButton(container, "Final");
  await clickButton(container, "Próximo");
  await advanceTutorialReadings(container);
  await clickButton(container, "Gerar segmento");
  await clickButton(container, "Ir direto ao dia 180");
  await clickButton(container, "Próximo");
  await advanceTutorialReadings(container);
  expect(container.textContent).toContain("180 dias confirmados");
}

async function advanceWelcomePrelude(container: ParentNode): Promise<void> {
  await clickButton(container, "Próximo");
  await clickButton(container, "Próximo");
  await clickButton(container, "Próximo");
  await clickButton(container, "Escolher uma trajetória");
}

async function advanceTutorialReadings(container: ParentNode): Promise<void> {
  await clickButton(container, "Próximo");
  await clickButton(container, "Próximo");
  await clickButton(container, "Próximo");
  await clickButton(container, "Próximo");
}

const projectStateKeys = [
  "accountCheckpoints",
  "assumptionRevisions",
  "dailyAccountSnapshots",
  "journalEntries",
  "marketCandles",
  "marketSegments",
  "optionContracts",
  "optionQuotes",
  "pendingOrders",
  "portfolios",
  "runs",
  "simulatedAccounts",
  "simulatedOrders",
  "simulations",
  "timelineEvents",
  "tradeTheses",
].sort();

async function mountApp(
  legacyV1Enabled = true,
  reloadPage: () => void = vi.fn(),
): Promise<{ container: HTMLDivElement; root: Root }> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mountedRoots.push(root);
  await act(async () => root.render(
    <App legacyV1Enabled={legacyV1Enabled} reloadPage={reloadPage} />,
  ));
  await vi.waitFor(() => expect(container.textContent).not.toContain("Preparando o estado local"));
  return { container, root };
}

async function openGuideFromLegacy(container: ParentNode): Promise<void> {
  await clickButton(container, "Abrir V1 legado");
  await clickButton(container, "Ajustar em Guia e configurações");
  await vi.waitFor(() =>
    expect(container.querySelector('[aria-label="Guia e configurações"]')).not.toBeNull(),
  );
}

async function openSettings(container: ParentNode): Promise<void> {
  await clickButtonContaining(container, "Configurar minha simula");
  await vi.waitFor(() =>
    expect(container.querySelector("#simulation-settings-risk-free-rate-input")).not.toBeNull(),
  );
}

async function changeInput(container: ParentNode, id: string, value: string): Promise<void> {
  const input = requiredInput(container, id);
  await setInputValue(input, value);
}

async function changeInputBySelector(
  container: ParentNode,
  selector: string,
  value: string,
): Promise<void> {
  const input = requiredInput(container, "", selector);
  await setInputValue(input, value);
}

async function setInputValue(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (!setter) throw new Error("Expected native input value setter.");
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function clickButton(container: ParentNode, name: string): Promise<void> {
  await act(async () => findButton(container, name).click());
}

async function clickButtonContaining(container: ParentNode, text: string): Promise<void> {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find((candidate) =>
    candidate.textContent?.includes(text),
  );
  if (!button) throw new Error(`Expected button containing ${text}.`);
  await act(async () => button.click());
}

async function clickButtonByAriaLabel(container: ParentNode, name: string): Promise<void> {
  const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
  if (!button) throw new Error(`Expected button ${name}.`);
  await act(async () => button.click());
}

async function clickGuideTopic(container: ParentNode, topicId: string): Promise<void> {
  const button = container.querySelector<HTMLButtonElement>(
    `button[data-topic-id="${topicId}"]`,
  );
  if (!button) throw new Error(`Expected guide topic action ${topicId}.`);
  await act(async () => button.click());
}

async function expectGuideLocation(
  container: ParentNode,
  section: string,
  topicId: string,
): Promise<void> {
  await vi.waitFor(() => {
    expect(
      container.querySelector(".guide-settings-workspace")?.getAttribute("data-guide-section"),
    ).toBe(section);
    expect(
      container.querySelector(".guide-topic-reader")?.getAttribute("data-guide-topic-id"),
    ).toBe(topicId);
  });
}

async function returnFromGuide(container: ParentNode): Promise<void> {
  const button = container.querySelector<HTMLButtonElement>(
    ".guide-settings-workspace-header > button",
  );
  if (!button) throw new Error("Expected guide return action.");
  await act(async () => button.click());
}

function findButton(container: ParentNode, name: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) =>
      candidate.getAttribute("aria-label") === name || candidate.textContent?.trim() === name,
  );
  if (!button) throw new Error(`Expected button ${name}.`);
  return button;
}

function requiredInput(
  container: ParentNode,
  id: string,
  selector = `#${id}`,
): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(selector);
  if (!input) throw new Error(`Expected input ${id || selector}.`);
  return input;
}

function activeSimulationName(container: ParentNode): string {
  const name = container.querySelector(".simulation-item-row.active strong")?.textContent;
  if (!name) throw new Error("Expected an active simulation.");
  return name;
}

function buildTwoSimulationProject(): ProjectState {
  const first = buildSimulationFixture("simulation-a", "Estudo A");
  const second = buildSimulationFixture("simulation-b", "Estudo B");
  const simulations = [first.simulation, second.simulation];
  return {
    simulations,
    portfolios: [first.portfolio, second.portfolio],
    runs: [],
    journalEntries: [],
    tradeTheses: [first.tradeThesis, second.tradeThesis],
    simulatedAccounts: [],
    simulatedOrders: [],
    pendingOrders: [],
    timelineEvents: [],
    accountCheckpoints: [],
    marketSegments: [],
    marketCandles: [],
    dailyAccountSnapshots: [],
    optionContracts: [],
    optionQuotes: [],
    assumptionRevisions: ensureInitialAssumptionRevisions(simulations, []).revisions,
  };
}

function buildReservedFutureProject(): ProjectState {
  const fixture = buildSimulationFixture("simulation-reserved", "Estudo reservado");
  const account: SimulatedAccount = {
    id: "account-reserved",
    simulationId: fixture.simulation.id,
    name: "Carteira simulada",
    initialCapital: 50_000,
    cashBalance: 46_800,
    currentDay: 0,
    positions: [
      {
        id: "position-petr4",
        accountId: "account-reserved",
        ticker: "PETR4",
        name: "PETR4 sintética",
        assetClass: "stock",
        sector: "Energia",
        quantity: 100,
        averagePrice: 32,
        lastPrice: 32,
        volatilityAnnual: 0.32,
        driftAnnual: 0.06,
        openedAtDay: 0,
        updatedAtDay: 0,
        optionContractId: null,
        underlyingTicker: null,
        strike: null,
        expirationDay: null,
      },
    ],
    createdAt: "2026-07-21T12:00:00.000Z",
    updatedAt: "2026-07-21T12:00:00.000Z",
  };
  const generated = generateSyntheticMarketSegment({
    simulationId: fixture.simulation.id,
    accountId: account.id,
    startDay: 0,
    durationDays: 30,
    seed: 73,
    scenario: {
      id: "scenario-calm_sideways",
      name: "Lateral calmo",
      kind: "calm_sideways",
      driftAnnual: 0,
      volatilityAnnual: 0.18,
      durationDays: 30,
      shockDay: null,
      shockPercent: null,
      volatilityShiftPercent: null,
    },
    assets: ASSET_CATALOG,
    initialPrices: Object.fromEntries(ASSET_CATALOG.map((asset) => [asset.ticker, asset.syntheticPrice])),
    segmentId: "segment-reserved",
    createdAt: "2026-07-21T12:00:00.000Z",
  });
  const project = buildTwoSimulationProject();
  return {
    ...project,
    simulations: [fixture.simulation],
    portfolios: [fixture.portfolio],
    tradeTheses: [fixture.tradeThesis],
    simulatedAccounts: [account],
    timelineEvents: [
      {
        id: "event-account-created",
        simulationId: fixture.simulation.id,
        accountId: account.id,
        day: 0,
        kind: "account_created",
        label: "Carteira criada",
        detail: "Carteira criada.",
        cashImpact: 0,
        portfolioValueAfter: 50_000,
        createdAt: account.createdAt,
        metadata: {},
      },
    ],
    marketSegments: [generated.segment],
    marketCandles: generated.candles,
    assumptionRevisions: ensureInitialAssumptionRevisions([fixture.simulation], []).revisions,
  };
}

function buildSimulationFixture(id: string, name: string) {
  const seed = createDefaultSimulation();
  const simulation: Simulation = { ...seed, id, name };
  const portfolio = { ...createDefaultPortfolio(id), id: `portfolio-${id}` };
  const linkedSimulation = { ...simulation, portfolioIds: [portfolio.id] };
  return {
    simulation: linkedSimulation,
    portfolio,
    tradeThesis: { ...createDefaultTradeThesis(linkedSimulation), id: `thesis-${id}` },
  };
}
