// @vitest-environment happy-dom

import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type {
  OperationalMonteCarloInput,
  OperationalMonteCarloResult,
} from "../../analysis/operationalMonteCarlo";
import { ASSET_CATALOG } from "../../catalog/assetCatalog";
import type { OperationalAccountViewModel } from "../operationalAccountViewModel";
import { buildAssetQuoteBoard, buildWatchlistRows } from "../tradingWidgetsViewModel";
import { OperationalRiskPanel } from "./OperationalRiskPanel";
import { V2OperationalWorkspace } from "./V2OperationalWorkspace";

vi.mock("echarts/core", () => ({
  use: vi.fn(),
  init: vi.fn(() => ({
    isDisposed: () => false,
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
  })),
}));

beforeAll(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.body.replaceChildren();
});

const accountViewModel: OperationalAccountViewModel = {
  title: "Carteira simulada",
  dayLabel: "Dia 0",
  initialCapital: "R$ 50.000,00",
  cashBalance: "R$ 50.000,00",
  equity: "R$ 50.000,00",
  result: { value: "R$ 0,00", percent: "+0,00%", positive: true },
  allocation: [],
  positions: [],
};

const quoteBoard = buildAssetQuoteBoard(ASSET_CATALOG[0], []);
const watchlistRows = buildWatchlistRows(ASSET_CATALOG, []);
const ribbonItems = watchlistRows.map(({ volume: _volume, ...item }) => item);

const riskInput: OperationalMonteCarloInput = {
  account: {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Carteira operacional",
    initialCapital: 100_000,
    cashBalance: 100_000,
    currentDay: 0,
    positions: [],
    createdAt: "2026-07-17T12:00:00.000Z",
    updatedAt: "2026-07-17T12:00:00.000Z",
  },
  contracts: [],
  assets: [],
  initialPrices: {},
  riskFreeRate: 0.105,
  parameters: { simulationCount: 500, seed: 42, durationDays: 30 },
};

const riskResult: OperationalMonteCarloResult = {
  parameters: riskInput.parameters,
  baseDay: 0,
  currentEquity: 100_000,
  currentResult: 0,
  summary: {
    simulationCount: 500,
    initialCapital: 100_000,
    bands: [
      { id: "loss5", lossPercent: 0.05, thresholdEquity: 95_000, touchProbability: 0.2, endBelowProbability: 0.1, recoveryRate: 0.5, medianFirstTouchDay: 5 },
      { id: "loss10", lossPercent: 0.1, thresholdEquity: 90_000, touchProbability: 0.1, endBelowProbability: 0.05, recoveryRate: 0.5, medianFirstTouchDay: 10 },
      { id: "loss20", lossPercent: 0.2, thresholdEquity: 80_000, touchProbability: 0.02, endBelowProbability: 0.01, recoveryRate: 0.5, medianFirstTouchDay: 15 },
    ],
    terminal: { p5: 90_000, p25: 97_000, p50: 101_000, p75: 105_000, p95: 110_000 },
    medianFinalEquity: 101_000,
    medianFinalResult: 1_000,
    finishAboveInitialProbability: 0.55,
    expectedShortfall5: -12_000,
    medianMinimumEquity: 96_000,
    medianMinimumLoss: -4_000,
    equityPercentiles: [
      { dayOffset: 0, p5: 100_000, p25: 100_000, p50: 100_000, p75: 100_000, p95: 100_000 },
      { dayOffset: 30, p5: 90_000, p25: 97_000, p50: 101_000, p75: 105_000, p95: 110_000 },
    ],
    histogramBins: [{ min: 90_000, max: 110_000, count: 500, probability: 1 }],
  },
};

describe("operational tab keyboard semantics", () => {
  it("moves focus and selection through the main tabs with arrows, Home and End", async () => {
    const onAnalysisModeChange = vi.fn();
    const mounted = await mount(
      <V2OperationalWorkspace
        account={accountViewModel}
        timeline={{ events: [] }}
        assets={ASSET_CATALOG}
        simulationName="Teste"
        onRenameSimulation={() => {}}
        currentDay={0}
        segmentEndDay={null}
        selectedTicker="PETR4"
        orderAsset={ASSET_CATALOG[0]}
        orderKind="market"
        orderSide="buy"
        orderQuantity="1"
        orderPrice="32"
        checkpointName=""
        marketChart={<div>Gráfico</div>}
        playbackControls={<div>Controles</div>}
        payoffPanel={<div>Payoff</div>}
        riskPanel={<div>Risco</div>}
        historyPanel={<div>Histórico</div>}
        analysisMode="market"
        onAnalysisModeChange={onAnalysisModeChange}
        checkpoints={[]}
        ribbonItems={ribbonItems}
        watchlistRows={watchlistRows}
        quoteBoard={quoteBoard}
        openOrdersCount={0}
        positionsValue="R$ 0,00"
        dayResult={{ value: "R$ 0,00", percent: "+0,00%", positive: true }}
        performanceCards={[]}
        chartRange="all"
        onChartRangeChange={() => {}}
        onSelectTicker={() => {}}
        onOrderKindChange={() => {}}
        onOrderSideChange={() => {}}
        onOrderQuantityChange={() => {}}
        onOrderPriceChange={() => {}}
        onSubmitOrder={() => {}}
        onCheckpointNameChange={() => {}}
        onCreateCheckpoint={() => {}}
      />,
    );
    const marketTab = requiredTab(mounted.container, "#operational-market-tab");
    const payoffTab = requiredTab(mounted.container, "#operational-payoff-tab");
    const riskTab = requiredTab(mounted.container, "#operational-risk-tab");
    const historyTab = requiredTab(mounted.container, "#operational-history-tab");

    marketTab.focus();
    await press(marketTab, "ArrowRight");
    expect(document.activeElement).toBe(payoffTab);
    expect(onAnalysisModeChange).toHaveBeenLastCalledWith("payoff");
    await press(payoffTab, "ArrowRight");
    expect(document.activeElement).toBe(riskTab);
    expect(onAnalysisModeChange).toHaveBeenLastCalledWith("risk");
    await press(riskTab, "ArrowRight");
    expect(document.activeElement).toBe(historyTab);
    expect(onAnalysisModeChange).toHaveBeenLastCalledWith("history");
    await press(historyTab, "Home");
    expect(document.activeElement).toBe(marketTab);
    expect(onAnalysisModeChange).toHaveBeenLastCalledWith("market");
    await press(marketTab, "End");
    expect(document.activeElement).toBe(historyTab);
    expect(onAnalysisModeChange).toHaveBeenLastCalledWith("history");

    await mounted.unmount();
  });

  it("roves focus and activates the secondary risk tabs from the keyboard", async () => {
    const mounted = await mount(
      <OperationalRiskPanel
        state={{ status: "ready", fingerprint: "risk", result: riskResult }}
        input={riskInput}
        hasPendingOrders={false}
        parameters={riskInput.parameters}
        onParametersChange={() => {}}
        onRecalculate={() => {}}
      />,
    );
    const distributionTab = requiredTab(mounted.container, "#risk-distribution-tab");
    const bandsTab = requiredTab(mounted.container, "#risk-bands-tab");

    expect(distributionTab.tabIndex).toBe(0);
    expect(bandsTab.tabIndex).toBe(-1);
    distributionTab.focus();
    await press(distributionTab, "ArrowRight");
    expect(document.activeElement).toBe(bandsTab);
    expect(bandsTab.getAttribute("aria-selected")).toBe("true");
    expect(mounted.container.querySelector("#risk-bands-panel")?.hasAttribute("hidden")).toBe(false);
    await press(bandsTab, "Home");
    expect(document.activeElement).toBe(distributionTab);
    expect(distributionTab.getAttribute("aria-selected")).toBe("true");

    await mounted.unmount();
  });
});

async function mount(element: ReactElement): Promise<{
  container: HTMLDivElement;
  root: Root;
  unmount: () => Promise<void>;
}> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(element));
  return {
    container,
    root,
    unmount: async () => act(async () => root.unmount()),
  };
}

function requiredTab(container: HTMLElement, selector: string): HTMLButtonElement {
  const tab = container.querySelector<HTMLButtonElement>(selector);
  expect(tab).not.toBeNull();
  if (tab === null) throw new Error(`Missing tab ${selector}`);
  return tab;
}

async function press(tab: HTMLButtonElement, key: string): Promise<void> {
  await act(async () => {
    tab.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
}
