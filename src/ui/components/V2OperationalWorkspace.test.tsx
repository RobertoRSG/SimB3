// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, type ReactElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ASSET_CATALOG } from "../../catalog/assetCatalog";
import type { OperationalAccountViewModel } from "../operationalAccountViewModel";
import type { OperationalTimelineViewModel } from "../operationalTimelineViewModel";
import { buildAssetQuoteBoard, buildWatchlistRows } from "../tradingWidgetsViewModel";
import { V2OperationalWorkspace } from "./V2OperationalWorkspace";

// A happy-dom test environment replaces the global `URL` constructor with its
// browser shim, so `new URL(..., import.meta.url)` no longer produces an
// object Node's `fs.readFileSync` recognizes as a `file:` URL. Resolve the
// path with `fileURLToPath`/`node:path` instead, which parses the
// `import.meta.url` string via Node's own (unshimmed) URL parsing.
const STYLES_PATH = join(dirname(fileURLToPath(import.meta.url)), "../../styles.css");

beforeAll(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.body.replaceChildren();
});

const account: OperationalAccountViewModel = {
  title: "Carteira simulada",
  dayLabel: "Dia 0",
  initialCapital: "R$ 50.000,00",
  cashBalance: "R$ 50.000,00",
  equity: "R$ 50.000,00",
  result: { value: "R$ 0,00", percent: "+0,00%", positive: true },
  allocation: [],
  positions: [],
};

const timeline: OperationalTimelineViewModel = {
  events: [],
};

const quoteBoard = buildAssetQuoteBoard(ASSET_CATALOG[0], []);
const watchlistRows = buildWatchlistRows(ASSET_CATALOG, []);
const ribbonItems = watchlistRows.map(({ volume: _volume, ...item }) => item);

function createWorkspace(
  analysisMode: "market" | "payoff" | "risk" | "history" = "market",
  onAnalysisModeChange: (mode: "market" | "payoff" | "risk" | "history") => void = () => {},
  historyPanel?: ReactNode,
) {
  return (
    <V2OperationalWorkspace
      account={account}
      timeline={timeline}
      assets={ASSET_CATALOG}
      simulationName="Estudo PETR4 sintética"
      onRenameSimulation={() => {}}
      currentDay={18}
      segmentEndDay={30}
      selectedTicker="PETR4"
      orderAsset={ASSET_CATALOG[0]}
      orderKind="limit"
      orderSide="buy"
      orderQuantity="100"
      orderPrice="32"
      checkpointName="Início"
      marketChart={<section>Gráfico operacional</section>}
      playbackControls={<section>Controles de mercado <button>Gerar próximo segmento</button></section>}
      pendingOrdersPanel={<section>Ordens limitadas</section>}
      analysisMode={analysisMode}
      onAnalysisModeChange={onAnalysisModeChange}
      payoffPanel={<section>Curva de payoff operacional</section>}
      riskPanel={<section>Corredor de sobrevivência</section>}
      historyPanel={historyPanel}
      checkpoints={[]}
      ribbonItems={ribbonItems}
      watchlistRows={watchlistRows}
      quoteBoard={quoteBoard}
      openOrdersCount={2}
      positionsValue="R$ 0,00"
      dayResult={{ value: "R$ 680,50", percent: "+2,78%", positive: true }}
      performanceCards={[
        { label: "Resultado", value: "R$ 680,50", tone: "positive" },
        { label: "Rentabilidade", value: "+4,25%" },
        { label: "Pior queda", value: "-R$ 420,00", detail: "-4,20%", tone: "negative" },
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
      onOpenOptions={() => {}}
      onOpenGuideTopic={() => {}}
    />
  );
}

function renderWorkspace(analysisMode: "market" | "payoff" | "risk" | "history" = "market") {
  return renderToStaticMarkup(createWorkspace(analysisMode));
}

describe("V2OperationalWorkspace", () => {
  it("keeps a permanent guide action in the operational topbar", () => {
    const markup = renderWorkspace();

    expect(markup).toContain(">Guia e configurações<");
    expect(markup).toContain("synthetic-market");
    expect(markup).toContain("synthetic-book-volume");
  });

  it("renders the chart-centric shell with a two-column grid", () => {
    const markup = renderWorkspace();

    expect(markup).toContain("v2-terminal-topbar");
    expect(markup).toContain("simulation-day-indicator");
    expect(markup).toContain("ticker-ribbon");
    expect(markup).toContain("v2-terminal-grid");
    expect(markup).toContain("v2-terminal-col-chart");
    expect(markup).toContain("v2-terminal-col-side");
    expect(markup).not.toContain("v2-terminal-col-market");
    expect(markup).not.toContain("v2-terminal-col-ticket");
    expect(markup).not.toContain("v2-account-rail");
    expect(markup).toContain("chart-panel-chrome");
    expect(markup).toContain("asset-quote-header");
    expect(markup).toContain("positions-timeline-tabs");
    expect(markup).toContain("Ordem simulada");
    expect(markup).toContain("simulated-order-ticker-select");
    expect(markup).toContain(
      "Simulação sintética — usa referências iniciais datadas, sem cotações ao vivo da B3 ou",
    );
    expect(markup).toContain("recomendação de investimento.");
  });

  it("switches the dominant stage between market and portfolio risk", () => {
    const marketMarkup = renderWorkspace("market");
    const riskMarkup = renderWorkspace("risk");

    expect(marketMarkup).toContain("Gráfico operacional");
    expect(marketMarkup).toContain("Controles de mercado");
    expect(marketMarkup).not.toContain("Corredor de sobrevivência");
    expect(riskMarkup).toContain("Risco da carteira");
    expect(riskMarkup).toContain("Corredor de sobrevivência");
    expect(riskMarkup).not.toContain("Gráfico operacional");
    expect(riskMarkup).not.toContain("Controles de mercado");
    expect(riskMarkup).toContain("account-summary-card");
    expect(riskMarkup.match(/account-summary-card/g)).toHaveLength(1);
    expect(riskMarkup).not.toContain("v2-analysis-dock");
  });

  it("offers the payoff analysis as an accessible dominant-stage tab", () => {
    const marketMarkup = renderWorkspace("market");
    const payoffMarkup = renderWorkspace("payoff");

    expect(marketMarkup).toContain('id="operational-payoff-tab"');
    expect(marketMarkup).toContain('aria-controls="operational-payoff-panel"');
    expect(marketMarkup).not.toContain("Curva de payoff operacional");
    expect(payoffMarkup).toContain("Payoff da estratégia");
    expect(payoffMarkup).toContain("Curva de payoff operacional");
    expect(payoffMarkup).not.toContain("Gráfico operacional");
    expect(payoffMarkup).toContain(
      'id="operational-payoff-panel" role="tabpanel" aria-labelledby="operational-payoff-tab"',
    );
  });

  it("renders accessible mode tabs before the selected main content", () => {
    const marketMarkup = renderWorkspace("market");
    const riskMarkup = renderWorkspace("risk");

    expect(marketMarkup).toContain('role="tablist"');
    expect(marketMarkup).toContain('aria-label="Visualização principal"');
    expect(marketMarkup).toContain('id="operational-market-tab"');
    expect(marketMarkup).toContain('aria-controls="operational-market-panel"');
    expect(marketMarkup).toContain('aria-selected="true" tabindex="0"');
    expect(marketMarkup).toContain('id="operational-risk-tab"');
    expect(marketMarkup).toContain('aria-controls="operational-risk-panel"');
    expect(marketMarkup).toContain('aria-selected="false" tabindex="-1"');
    expect(marketMarkup).toContain(
      'id="operational-market-panel" role="tabpanel" aria-labelledby="operational-market-tab"',
    );
    expect(marketMarkup).toContain(
      'id="operational-risk-panel" role="tabpanel" aria-labelledby="operational-risk-tab"',
    );
    expect(riskMarkup).toContain(
      'id="operational-risk-panel" role="tabpanel" aria-labelledby="operational-risk-tab"',
    );
    expect(riskMarkup).toContain(
      'id="operational-market-panel" role="tabpanel" aria-labelledby="operational-market-tab"',
    );
    expect(riskMarkup.indexOf("v2-analysis-mode-tabs")).toBeLessThan(
      riskMarkup.indexOf("Corredor de sobrevivência"),
    );
  });

  it("renders the positions panel exactly once, inside the tabs", () => {
    const markup = renderWorkspace();

    expect(markup.match(/account-positions-panel/g)).toHaveLength(1);
    expect(markup.indexOf("positions-timeline-tabs")).toBeLessThan(
      markup.indexOf("account-positions-panel"),
    );
  });

  it("collapses the synthetic order book and the checkpoints by default", () => {
    const markup = renderWorkspace();

    expect(markup).toContain("v2-collapsible");
    expect(markup).toContain("Livro de ofertas");
    expect(markup).toContain("Checkpoints");
    expect(markup).not.toContain("<details open");
  });

  it("puts the chart ahead of the market context and the order ticket", () => {
    const markup = renderWorkspace();

    expect(markup.indexOf("chart-panel-chrome")).toBeLessThan(markup.indexOf("asset-quote-header"));
    expect(markup.indexOf("asset-quote-header")).toBeLessThan(markup.indexOf("Ordem simulada"));
  });

  it("keeps the account summary card visible above the order ticket", () => {
    const markup = renderWorkspace();

    expect(markup).toContain("account-summary-card");
    expect(markup.indexOf("asset-quote-header")).toBeLessThan(
      markup.indexOf("account-summary-card"),
    );
    expect(markup.indexOf("account-summary-card")).toBeLessThan(
      markup.indexOf("Ordem simulada"),
    );
  });

  it("shows the simulation name with a rename affordance in the topbar", () => {
    const markup = renderWorkspace();

    expect(markup).toContain("simulation-name-editor");
    expect(markup).toContain("Estudo PETR4 sintética");
    expect(markup).toContain("Renomear");
    expect(markup.indexOf("simulation-name-editor")).toBeLessThan(
      markup.indexOf("ticker-ribbon"),
    );
  });

  it("renders the performance metric cards in the chart column", () => {
    const markup = renderWorkspace();

    expect(markup).toContain("Resultado");
    expect(markup).toContain("Rentabilidade");
    expect(markup).toContain("Pior queda");
    expect(markup).toContain("-4,20%");
    expect(markup).toContain("v2-terminal-metric-row");
  });

  it("defines the V2 visual system without changing global app identity", () => {
    const styles = readFileSync(STYLES_PATH, "utf8");

    expect(styles).toContain("--v2-station-ink: var(--text-primary)");
    expect(styles).toContain("--v2-synthetic-blue: var(--accent)");
    expect(styles).toContain("--v2-equity-green: var(--pos)");
    expect(styles).toContain("--v2-risk-red: var(--neg)");
    expect(styles).toContain(".account-position-card");
  });

  it("defines the two-column terminal grid that stacks on narrow screens", () => {
    const styles = readFileSync(STYLES_PATH, "utf8");

    expect(styles).toContain(".v2-terminal-grid");
    expect(styles).toContain("grid-template-columns: minmax(0, 2.4fr) minmax(0, 1fr)");
    expect(styles).toContain("@media (max-width: 1040px)");
    expect(styles).toContain(".v2-terminal-disclaimer");
  });

  it("preserves the chart-stage grid spacing inside the visible ARIA panel", () => {
    const styles = readFileSync(STYLES_PATH, "utf8");
    const visibleStageRule =
      styles.match(/\.v2-analysis-stage-panel:not\(\[hidden\]\) \{[^}]*\}/)?.[0] ?? "";

    expect(visibleStageRule).toContain("display: grid");
    expect(visibleStageRule).toContain("gap: 14px");
    expect(visibleStageRule).toContain("align-content: start");
    expect(visibleStageRule).toContain("min-width: 0");
  });

  it("keeps the task context close: sticky topbar and sticky side column", () => {
    const styles = readFileSync(STYLES_PATH, "utf8");

    const topbarRule = styles.match(/\.v2-terminal-topbar \{[^}]*\}/)?.[0] ?? "";
    expect(topbarRule).toContain("position: sticky");
    expect(topbarRule).toContain("top: 0");

    const sideRule = styles.match(/\.v2-terminal-col-side \{[^}]*position: sticky[^}]*\}/)?.[0] ?? "";
    expect(sideRule).toContain("position: sticky");
  });

  it("keeps the risk stage fluid and stacks it on mobile", () => {
    const styles = readFileSync(STYLES_PATH, "utf8");
    const chartRule = styles.match(/\.operational-risk-chart \{[^}]*\}/)?.[0] ?? "";

    expect(styles).toContain(".v2-analysis-mode-tabs");
    expect(styles).toContain(".operational-risk-panel");
    for (const className of [
      "operational-risk-bands",
      "operational-risk-band",
      "operational-risk-tail",
      "operational-risk-secondary-tabs",
      "operational-risk-advanced",
    ]) {
      expect(styles).toMatch(new RegExp(`\\.${className}(?=[\\s,{.:#\\[])`));
    }
    for (const deadAlias of [
      "risk-band-grid",
      "risk-band-card",
      "risk-tail-grid",
      "risk-secondary-tabs",
      "risk-advanced-settings",
      "risk-stale-badge",
    ]) {
      expect(styles).not.toMatch(
        new RegExp(`\\.${deadAlias}(?=[\\s,{.:#\\[])`),
      );
    }
    expect(styles).toContain("@media (max-width: 720px)");
    expect(chartRule).toContain("min-width: 0");
    expect(chartRule).not.toMatch(/min-width:\s*\d+px/);
    expect(styles).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("gates the history panel content behind the history analysis mode", async () => {
    const historyContent = <div>Conteúdo do histórico</div>;

    const historyMounted = await mount(createWorkspace("history", undefined, historyContent));
    const historyPanel = historyMounted.container.querySelector("#operational-history-panel");
    expect(historyPanel).not.toBeNull();
    expect(historyPanel?.textContent).toContain("Conteúdo do histórico");
    expect(historyPanel?.hasAttribute("hidden")).toBe(false);
    await historyMounted.unmount();

    const marketMounted = await mount(createWorkspace("market", undefined, historyContent));
    expect(marketMounted.container.textContent).not.toContain("Conteúdo do histórico");
    await marketMounted.unmount();
  });

  it("wires the Timeline panel's Expandir button to switch into the history stage", async () => {
    const onAnalysisModeChange = vi.fn();
    const mounted = await mount(createWorkspace("market", onAnalysisModeChange));

    const timelineTab = findButtonByExactText(mounted.container, "Timeline");
    await click(timelineTab);

    const expandButton = findButtonByExactText(mounted.container, "Expandir");
    await click(expandButton);

    expect(onAnalysisModeChange).toHaveBeenCalledWith("history");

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

function findButtonByExactText(container: HTMLElement, text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (item) => (item.textContent ?? "").trim() === text,
  );
  if (!button) throw new Error(`Missing button with text "${text}"`);
  return button;
}

async function click(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}
