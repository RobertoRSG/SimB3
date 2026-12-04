import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SimulatedOrderSide } from "../../account/accountTypes";
import type { CatalogAsset } from "../../catalog/assetCatalog";
import type { OperationalAccountViewModel } from "../operationalAccountViewModel";
import type { OperationalTimelineViewModel } from "../operationalTimelineViewModel";
import type {
  AssetQuoteBoardViewModel,
  DayResultViewModel,
  PerformanceCardViewModel,
  TickerRibbonItemViewModel,
  WatchlistRowViewModel,
} from "../tradingWidgetsViewModel";
import { handleTabKeyboardNavigation } from "../tabKeyboardNavigation";
import { AccountPositionsPanel } from "./AccountPositionsPanel";
import { AccountSummaryCard } from "./AccountSummaryCard";
import { AssetQuoteHeader } from "./AssetQuoteHeader";
import { ChartPanelChrome, type ChartRangeValue } from "./ChartPanelChrome";
import { CheckpointPanel } from "./CheckpointPanel";
import { OperationalTimelinePanel } from "./OperationalTimelinePanel";
import { OrderBookLadder } from "./OrderBookLadder";
import { PositionsTimelineTabs } from "./PositionsTimelineTabs";
import {
  SimulatedOrderTicket,
  type SimulatedOrderKind,
} from "./SimulatedOrderTicket";
import { SimulationDayIndicator } from "./SimulationDayIndicator";
import { SimulationNameEditor } from "./SimulationNameEditor";
import { TickerRibbon } from "./TickerRibbon";
import { WatchlistTable } from "./WatchlistTable";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

interface V2OperationalWorkspaceProps {
  account: OperationalAccountViewModel;
  timeline: OperationalTimelineViewModel;
  assets: readonly CatalogAsset[];
  simulationName: string;
  onRenameSimulation: (nextName: string) => void;
  currentDay: number;
  segmentEndDay: number | null;
  selectedTicker: string;
  orderAsset: CatalogAsset;
  orderKind: SimulatedOrderKind;
  orderSide: SimulatedOrderSide;
  orderQuantity: string;
  orderPrice: string;
  checkpointName: string;
  marketChart: ReactNode;
  playbackControls: ReactNode;
  pendingOrdersPanel?: ReactNode;
  payoffPanel?: ReactNode;
  riskPanel?: ReactNode;
  historyPanel?: ReactNode;
  analysisMode: "market" | "payoff" | "risk" | "history";
  onAnalysisModeChange: (mode: "market" | "payoff" | "risk" | "history") => void;
  isCheckpointCreationDisabled?: boolean;
  checkpoints: Array<{
    id: string;
    name: string;
    day: number;
    equity: number;
    cashBalance: number;
  }>;
  ribbonItems: readonly TickerRibbonItemViewModel[];
  watchlistRows: readonly WatchlistRowViewModel[];
  quoteBoard: AssetQuoteBoardViewModel;
  openOrdersCount: number;
  positionsValue: string;
  dayResult: DayResultViewModel;
  performanceCards: readonly PerformanceCardViewModel[];
  chartRange: ChartRangeValue;
  onChartRangeChange: (range: ChartRangeValue) => void;
  onSelectTicker: (ticker: string) => void;
  onOrderKindChange: (kind: SimulatedOrderKind) => void;
  onOrderSideChange: (side: SimulatedOrderSide) => void;
  onOrderQuantityChange: (value: string) => void;
  onOrderPriceChange: (value: string) => void;
  onSubmitOrder: () => void;
  onCheckpointNameChange: (value: string) => void;
  onCreateCheckpoint: () => void;
  onOpenOptions?: () => void;
  onOpenGuideTopic?: OpenGuideTopic;
}

type ChartFullscreenMode = "off" | "native" | "css";
const ANALYSIS_TABS = ["market", "payoff", "risk", "history"] as const;

function notifyChartResize() {
  // Espera o layout do modo tela cheia aplicar antes de pedir o resize do
  // ECharts. Timers em vez de requestAnimationFrame: rAF nao dispara em abas
  // sem pintura (segundo plano/headless). O segundo disparo cobre commits
  // lentos; resize repetido e inofensivo.
  window.setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
  window.setTimeout(() => window.dispatchEvent(new Event("resize")), 250);
}

function getAvatarInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0) {
    return "SB";
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function V2OperationalWorkspace({
  account,
  timeline,
  assets,
  simulationName,
  onRenameSimulation,
  currentDay,
  segmentEndDay,
  selectedTicker,
  orderAsset,
  orderKind,
  orderSide,
  orderQuantity,
  orderPrice,
  checkpointName,
  marketChart,
  playbackControls,
  pendingOrdersPanel,
  payoffPanel,
  riskPanel,
  historyPanel,
  analysisMode,
  onAnalysisModeChange,
  isCheckpointCreationDisabled = false,
  checkpoints,
  ribbonItems,
  watchlistRows,
  quoteBoard,
  openOrdersCount,
  positionsValue,
  dayResult,
  performanceCards,
  chartRange,
  onChartRangeChange,
  onSelectTicker,
  onOrderKindChange,
  onOrderSideChange,
  onOrderQuantityChange,
  onOrderPriceChange,
  onSubmitOrder,
  onCheckpointNameChange,
  onCreateCheckpoint,
  onOpenOptions,
  onOpenGuideTopic,
}: V2OperationalWorkspaceProps) {
  const fullscreenHostRef = useRef<HTMLDivElement | null>(null);
  const [fullscreenMode, setFullscreenMode] = useState<ChartFullscreenMode>("off");
  const isChartFullscreen = fullscreenMode !== "off";

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = document.fullscreenElement === fullscreenHostRef.current;
      setFullscreenMode((mode) => {
        if (mode === "css") {
          return mode;
        }
        return active ? "native" : "off";
      });
      notifyChartResize();
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (fullscreenMode !== "css") {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFullscreenMode("off");
        notifyChartResize();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [fullscreenMode]);

  const toggleChartFullscreen = () => {
    const host = fullscreenHostRef.current;
    if (!host) {
      return;
    }
    if (!isChartFullscreen) {
      if (typeof host.requestFullscreen === "function") {
        host
          .requestFullscreen()
          .then(() => {
            setFullscreenMode("native");
            notifyChartResize();
          })
          .catch(() => {
            // Fullscreen API bloqueada (permissao/iframe): usa overlay CSS.
            setFullscreenMode("css");
            notifyChartResize();
          });
      } else {
        setFullscreenMode("css");
        notifyChartResize();
      }
      return;
    }
    if (fullscreenMode === "native" && document.fullscreenElement) {
      void document.exitFullscreen();
    }
    setFullscreenMode("off");
    notifyChartResize();
  };

  return (
    <main className="v2-operational-workspace">
      <header className="v2-terminal-topbar">
        <strong className="v2-terminal-brand">SimB3</strong>
        <SimulationNameEditor name={simulationName} onRename={onRenameSimulation} />
        <dl className="v2-terminal-stats">
          <div>
            <dt>Saldo</dt>
            <dd>{account.cashBalance}</dd>
          </div>
          <div>
            <dt>Ordens</dt>
            <dd>{openOrdersCount} aberta(s)</dd>
          </div>
          <div>
            <dt>Patrimonio</dt>
            <dd>{account.equity}</dd>
          </div>
          <div>
            <dt>Posicao</dt>
            <dd>{positionsValue}</dd>
          </div>
        </dl>
        <div className="v2-terminal-day-result">
          <span>Resultado do dia</span>
          <strong className={dayResult.positive ? "is-positive" : "is-negative"}>
            {dayResult.value} <small>{dayResult.percent}</small>
          </strong>
        </div>
        <SimulationDayIndicator currentDay={currentDay} endDay={segmentEndDay} />
        <div className="v2-terminal-topbar-actions">
          {onOpenGuideTopic ? (
            <GuideTopicLink topicId="synthetic-market" onOpen={onOpenGuideTopic}>
              Guia e configurações
            </GuideTopicLink>
          ) : null}
          {onOpenOptions ? (
            <button type="button" onClick={onOpenOptions}>Opções</button>
          ) : null}
          <div className="v2-terminal-avatar" aria-hidden="true">
            {getAvatarInitials(account.title)}
          </div>
        </div>
      </header>

      <TickerRibbon items={ribbonItems} />

      <div className="v2-terminal-grid">
        <div className="v2-terminal-col v2-terminal-col-chart">
          <div
            className="v2-analysis-mode-tabs"
            role="tablist"
            aria-label="Visualizacao principal"
          >
            <button
              type="button"
              role="tab"
              id="operational-market-tab"
              aria-controls="operational-market-panel"
              aria-selected={analysisMode === "market"}
              tabIndex={analysisMode === "market" ? 0 : -1}
              onClick={() => onAnalysisModeChange("market")}
              onKeyDown={(event) =>
                handleTabKeyboardNavigation({
                  event,
                  tabs: ANALYSIS_TABS,
                  currentIndex: 0,
                  onActivate: onAnalysisModeChange,
                })
              }
            >
              Mercado
            </button>
            <button
              type="button"
              role="tab"
              id="operational-payoff-tab"
              aria-controls="operational-payoff-panel"
              aria-selected={analysisMode === "payoff"}
              tabIndex={analysisMode === "payoff" ? 0 : -1}
              onClick={() => onAnalysisModeChange("payoff")}
              onKeyDown={(event) =>
                handleTabKeyboardNavigation({
                  event,
                  tabs: ANALYSIS_TABS,
                  currentIndex: 1,
                  onActivate: onAnalysisModeChange,
                })
              }
            >
              Payoff da estratégia
            </button>
            <button
              type="button"
              role="tab"
              id="operational-risk-tab"
              aria-controls="operational-risk-panel"
              aria-selected={analysisMode === "risk"}
              tabIndex={analysisMode === "risk" ? 0 : -1}
              onClick={() => onAnalysisModeChange("risk")}
              onKeyDown={(event) =>
                handleTabKeyboardNavigation({
                  event,
                  tabs: ANALYSIS_TABS,
                  currentIndex: 2,
                  onActivate: onAnalysisModeChange,
                })
              }
            >
              Risco da carteira
            </button>
            <button
              type="button"
              role="tab"
              id="operational-history-tab"
              aria-controls="operational-history-panel"
              aria-selected={analysisMode === "history"}
              tabIndex={analysisMode === "history" ? 0 : -1}
              onClick={() => onAnalysisModeChange("history")}
              onKeyDown={(event) =>
                handleTabKeyboardNavigation({
                  event,
                  tabs: ANALYSIS_TABS,
                  currentIndex: 3,
                  onActivate: onAnalysisModeChange,
                })
              }
            >
              Historico
            </button>
          </div>

          <div
            id="operational-market-panel"
            role="tabpanel"
            aria-labelledby="operational-market-tab"
            className="v2-analysis-stage-panel"
            hidden={analysisMode !== "market"}
          >
            {analysisMode === "market" ? (
              <>
              <div
                ref={fullscreenHostRef}
                className={
                  fullscreenMode === "css"
                    ? "v2-chart-fullscreen-host is-fullscreen is-css-fullscreen"
                    : isChartFullscreen
                      ? "v2-chart-fullscreen-host is-fullscreen"
                      : "v2-chart-fullscreen-host"
                }
              >
                <ChartPanelChrome
                  ticker={selectedTicker}
                  selectedRange={chartRange}
                  onRangeChange={onChartRangeChange}
                  isFullscreen={isChartFullscreen}
                  onToggleFullscreen={toggleChartFullscreen}
                >
                  {marketChart}
                </ChartPanelChrome>

                <section className="v2-market-controls-dock">
                  {playbackControls}
                </section>
              </div>

              <div className="v2-terminal-metric-row">
                {performanceCards.map((card) => (
                  <div
                    className={
                      card.tone ? `metric-card is-${card.tone}` : "metric-card"
                    }
                    key={card.label}
                  >
                    <span>{card.label}</span>
                    <strong>{card.value}</strong>
                    {card.detail ? <small>{card.detail}</small> : null}
                  </div>
                ))}
              </div>
              {onOpenGuideTopic ? (
                <GuideTopicLink topicId="daily-result-drawdown" onOpen={onOpenGuideTopic}>
                  Entenda resultado e pior queda
                </GuideTopicLink>
              ) : null}
              </>
            ) : null}
          </div>
          <div
            id="operational-payoff-panel"
            role="tabpanel"
            aria-labelledby="operational-payoff-tab"
            className="v2-analysis-stage-panel"
            hidden={analysisMode !== "payoff"}
          >
            {analysisMode === "payoff" ? payoffPanel : null}
          </div>
          <div
            id="operational-risk-panel"
            role="tabpanel"
            aria-labelledby="operational-risk-tab"
            className="v2-analysis-stage-panel"
            hidden={analysisMode !== "risk"}
          >
            {analysisMode === "risk" ? riskPanel : null}
          </div>
          <div
            id="operational-history-panel"
            role="tabpanel"
            aria-labelledby="operational-history-tab"
            className="v2-analysis-stage-panel"
            hidden={analysisMode !== "history"}
          >
            {analysisMode === "history" ? historyPanel : null}
          </div>
        </div>

        <div className="v2-terminal-col v2-terminal-col-side">
          <div className="panel v2-quote-panel">
            <AssetQuoteHeader {...quoteBoard} onOpenGuideTopic={onOpenGuideTopic} />
          </div>

          <AccountSummaryCard viewModel={account} onOpenGuideTopic={onOpenGuideTopic} />

          <SimulatedOrderTicket
            asset={orderAsset}
            assets={assets}
            orderKind={orderKind}
            side={orderSide}
            quantity={orderQuantity}
            price={orderPrice}
            onTickerChange={onSelectTicker}
            onOrderKindChange={onOrderKindChange}
            onSideChange={onOrderSideChange}
            onQuantityChange={onOrderQuantityChange}
            onPriceChange={onOrderPriceChange}
            onSubmit={onSubmitOrder}
          />

          <PositionsTimelineTabs
            positionsPanel={(
              <AccountPositionsPanel
                viewModel={account}
                onOpenGuideTopic={onOpenGuideTopic}
              />
            )}
            timelinePanel={
              <OperationalTimelinePanel
                viewModel={timeline}
                onExpand={() => onAnalysisModeChange("history")}
              />
            }
          />

          {pendingOrdersPanel}

          <WatchlistTable
            rows={watchlistRows}
            selectedTicker={selectedTicker}
            onSelect={onSelectTicker}
          />

          <details className="v2-collapsible">
            <summary>Livro de ofertas</summary>
            <OrderBookLadder
              bids={quoteBoard.bids}
              asks={quoteBoard.asks}
              bidDepthPercent={quoteBoard.bidDepthPercent}
              askDepthPercent={quoteBoard.askDepthPercent}
            />
          </details>

          <details className="v2-collapsible">
            <summary>Checkpoints</summary>
            <CheckpointPanel
              checkpointName={checkpointName}
              onCheckpointNameChange={onCheckpointNameChange}
              onCreateCheckpoint={onCreateCheckpoint}
              checkpoints={checkpoints}
              isCreateDisabled={isCheckpointCreationDisabled}
            />
          </details>

          {onOpenOptions ? (
            <button
              type="button"
              className="v2-open-options-secondary"
              onClick={onOpenOptions}
            >
              Abrir mercado de opcoes →
            </button>
          ) : null}
        </div>
      </div>

      <p className="v2-terminal-disclaimer">
        Simulacao sintetica — usa referencias iniciais datadas, sem cotacoes ao vivo da B3 ou
        recomendacao de investimento.
      </p>
    </main>
  );
}
