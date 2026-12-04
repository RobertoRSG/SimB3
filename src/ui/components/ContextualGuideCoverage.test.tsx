// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StrategyAnalysis } from "../../analysis/analysisTypes";
import type { OperationalReplayViewModel } from "../../analysis/operationalReplay";
import { ASSET_CATALOG } from "../../catalog/assetCatalog";
import type { SimulationRun } from "../../domain/types";
import { GUIDE_METRICS } from "../../guide/guideMetricInventory";
import type { GuideSurface, GuideTopicId } from "../../guide/guideTypes";
import type { OperationalAccountViewModel } from "../operationalAccountViewModel";
import type { OpenGuideTopic } from "./GuideTopicLink";
import { AccountPositionsPanel } from "./AccountPositionsPanel";
import { MainSimulationView } from "./MainSimulationView";
import { OperationalReplayPanel } from "./OperationalReplayPanel";
import { RunHistory } from "./RunHistory";
import { StrategyAnalysisPanel } from "./StrategyAnalysisPanel";
import { V2OperationalWorkspace } from "./V2OperationalWorkspace";

vi.mock("./TemporalChart", () => ({
  TemporalChart: () => <div data-testid="temporal-chart-placeholder" />,
}));

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const roots: Root[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.replaceChildren();
});

interface ContextualGroup {
  label: string;
  surface: GuideSurface;
  topicId: GuideTopicId;
  expectedLinkCount: number;
  render: (onOpen: OpenGuideTopic) => ReactNode;
}

const contextualGroups: readonly ContextualGroup[] = [
  {
    label: "V2 daily result and drawdown",
    surface: "v2-market",
    topicId: "daily-result-drawdown",
    expectedLinkCount: 1,
    render: (onOpen) => renderV2Workspace(onOpen),
  },
  {
    label: "V2 position value and allocation",
    surface: "v2-market",
    topicId: "allocation-weight",
    expectedLinkCount: 1,
    render: (onOpen) => <AccountPositionsPanel viewModel={account} onOpenGuideTopic={onOpen} />,
  },
  {
    label: "V1 break-even and bounded results",
    surface: "v1-legacy",
    topicId: "breakeven-max-gain-loss",
    expectedLinkCount: 1,
    render: (onOpen) => <StrategyAnalysisPanel analysis={strategyAnalysis} onOpenGuideTopic={onOpen} />,
  },
  {
    label: "V1 temporal simulation and replay",
    surface: "v1-legacy",
    topicId: "temporal-simulation",
    expectedLinkCount: 2,
    render: (onOpen) => (
      <>
        <MainSimulationView chart={mainChart} onOpenGuideTopic={onOpen} />
        <OperationalReplayPanel
          replay={replay}
          onSelectedDayChange={() => {}}
          onOpenGuideTopic={onOpen}
        />
      </>
    ),
  },
  {
    label: "V1 saved-run provenance",
    surface: "v1-legacy",
    topicId: "run-history-provenance",
    expectedLinkCount: 1,
    render: (onOpen) => (
      <RunHistory
        runs={[savedRun]}
        simulationId="simulation-1"
        canSaveRun
        onSaveRun={() => {}}
        onOpenGuideTopic={onOpen}
      />
    ),
  },
];

describe("mounted contextual guide coverage", () => {
  it.each(contextualGroups)(
    "maps $label inventory metrics to a mounted, typed surface link",
    async ({ surface, topicId, expectedLinkCount, render }) => {
      const metrics = GUIDE_METRICS.filter(
        (metric) => metric.surface === surface && metric.topicId === topicId,
      );
      expect(metrics.length).toBeGreaterThan(0);

      const onOpen = vi.fn<OpenGuideTopic>();
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      roots.push(root);
      await act(async () => root.render(render(onOpen)));

      const links = [
        ...container.querySelectorAll<HTMLButtonElement>(`[data-topic-id="${topicId}"]`),
      ];
      expect(links).toHaveLength(expectedLinkCount);
      for (const link of links) {
        expect(link.getAttribute("aria-label")).not.toContain(topicId);
        await act(async () => link.click());
      }
      expect(onOpen).toHaveBeenCalledTimes(expectedLinkCount);
      expect(onOpen).toHaveBeenLastCalledWith(topicId);
    },
  );
});

const account: OperationalAccountViewModel = {
  title: "Carteira simulada",
  dayLabel: "Dia 2",
  initialCapital: "R$ 50.000,00",
  cashBalance: "R$ 46.800,00",
  equity: "R$ 50.100,00",
  result: { value: "R$ 100,00", percent: "+0,20%", positive: true },
  allocation: [],
  positions: [{
    id: "position-1",
    ticker: "PETR4",
    name: "PETR4 sintetica",
    sector: "Energia",
    quantity: "100,00",
    averagePrice: "R$ 32,00",
    lastPrice: "R$ 33,00",
    value: "R$ 3.300,00",
    allocation: "6,59%",
  }],
};

function renderV2Workspace(onOpenGuideTopic: OpenGuideTopic): ReactNode {
  return (
    <V2OperationalWorkspace
      account={account}
      timeline={{ events: [] }}
      assets={ASSET_CATALOG}
      simulationName="Estudo PETR4"
      onRenameSimulation={() => {}}
      currentDay={2}
      segmentEndDay={30}
      selectedTicker="PETR4"
      orderAsset={ASSET_CATALOG[0]}
      orderKind="market"
      orderSide="buy"
      orderQuantity="100"
      orderPrice="32"
      checkpointName=""
      marketChart={<p>Grafico</p>}
      playbackControls={<p>Playback</p>}
      analysisMode="market"
      onAnalysisModeChange={() => {}}
      checkpoints={[]}
      ribbonItems={[]}
      watchlistRows={[]}
      quoteBoard={{
        ticker: "PETR4",
        name: "PETR4 sintetica",
        exchange: "B3 sintetica",
        price: "R$ 32,00",
        changePercent: "+0,00%",
        positive: true,
        dayLow: "R$ 32,00",
        dayHigh: "R$ 32,00",
        bestBid: "R$ 31,99",
        bestAsk: "R$ 32,01",
        bids: [],
        asks: [],
        bidDepthPercent: 50,
        askDepthPercent: 50,
      }}
      openOrdersCount={0}
      positionsValue="R$ 3.300,00"
      dayResult={{ value: "R$ 100,00", percent: "+0,20%", positive: true }}
      performanceCards={[
        { label: "Resultado", value: "R$ 100,00", tone: "positive" },
        { label: "Rentabilidade", value: "+0,20%" },
        { label: "Pior queda", value: "-R$ 50,00", detail: "-0,10%", tone: "negative" },
      ]}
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
      onOpenGuideTopic={onOpenGuideTopic}
    />
  );
}

const strategyAnalysis: StrategyAnalysis = {
  summary: "Leitura sintetica.",
  metrics: {
    initialCost: 3200,
    payoffAtCurrentPrice: 0,
    maxGain: { kind: "unlimited", value: null },
    maxLoss: { kind: "finite", value: -3200 },
    breakevens: [32],
    riskProfile: "unlimited",
  },
  zones: { profit: ["Acima"], loss: ["Abaixo"], neutral: ["Equilibrio"] },
  expirationSummary: {
    hasOptions: false,
    nearestExpirationDays: null,
    optionLegCount: 0,
    soldOptionCount: 0,
    exerciseVsCloseText: null,
    summaryText: "Sem opcoes.",
  },
  warnings: ["Estudo sintetico."],
  suggestedAppActions: ["Compare cenarios no app."],
};

const mainChart = {
  scenarioName: "Lateral calmo",
  pricePath: [{ day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 }],
  portfolioValuations: [{ portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 }],
  bestPoint: { portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 },
  worstPoint: { portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 },
  finalPoint: { portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 },
};

const replay: OperationalReplayViewModel = {
  selectedDay: 0,
  maxDay: 0,
  selectedPrice: 32,
  selectedPortfolioValue: 3200,
  selectedPnl: 0,
  selectedReturnPercent: 0,
  daysElapsed: 0,
  nearestExpirationDaysRemaining: null,
  relevantStrike: null,
  exerciseSummary: {
    status: "no-options",
    label: "Sem opcoes.",
    exerciseValue: 0,
    closeValue: 0,
    difference: 0,
    rows: [],
  },
  markers: [{ id: "start", label: "Inicio", day: 0 }],
  legRows: [],
  reading: "Inicio da simulacao.",
};

const savedRun: SimulationRun = {
  id: "run-1",
  simulationId: "simulation-1",
  portfolioIds: ["portfolio-1"],
  type: "temporal",
  createdAt: "2026-07-21T12:00:00.000Z",
  parameters: {
    simulationName: "Estudo PETR4",
    portfolioNames: ["Carteira 1"],
    scenarioName: "Lateral calmo",
    baseAsset: "PETR4",
    initialPrice: 32,
    riskFreeRate: 0.105,
  },
  results: {
    temporal: {
      pricePath: [{ day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 }],
      portfolioValuations: [{ portfolioId: "portfolio-1", day: 0, value: 3200, pnl: 0 }],
      legValuations: [],
    },
  },
};
