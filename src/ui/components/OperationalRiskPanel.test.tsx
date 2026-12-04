// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  OperationalMonteCarloInput,
  OperationalMonteCarloResult,
} from "../../analysis/operationalMonteCarlo";
import type { OperationalAnalysisState } from "../operationalMonteCarloController";
import { OperationalRiskPanel } from "./OperationalRiskPanel";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

const input = {
  account: {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Carteira operacional",
    initialCapital: 100_000,
    cashBalance: 90_000,
    currentDay: 12,
    positions: [],
    createdAt: "2026-07-17T12:00:00.000Z",
    updatedAt: "2026-07-17T12:00:00.000Z",
  },
  contracts: [],
  assets: [],
  initialPrices: {},
  riskFreeRate: 0.105,
  parameters: { simulationCount: 1000, seed: 42, durationDays: 90 },
} satisfies OperationalMonteCarloInput;

const operationalRiskResult: OperationalMonteCarloResult = {
  parameters: input.parameters,
  baseDay: 12,
  currentEquity: 101_500,
  currentResult: 1_500,
  summary: {
    simulationCount: 1000,
    initialCapital: 100_000,
    bands: [
      {
        id: "loss5",
        lossPercent: 0.05,
        thresholdEquity: 95_000,
        touchProbability: 0.46,
        endBelowProbability: 0.21,
        recoveryRate: 0.54,
        medianFirstTouchDay: 8,
      },
      {
        id: "loss10",
        lossPercent: 0.1,
        thresholdEquity: 90_000,
        touchProbability: 0.28,
        endBelowProbability: 0.11,
        recoveryRate: 0.61,
        medianFirstTouchDay: 17,
      },
      {
        id: "loss20",
        lossPercent: 0.2,
        thresholdEquity: 80_000,
        touchProbability: 0.07,
        endBelowProbability: 0.03,
        recoveryRate: null,
        medianFirstTouchDay: null,
      },
    ],
    terminal: { p5: 78_000, p25: 94_000, p50: 106_500, p75: 117_000, p95: 131_000 },
    medianFinalEquity: 106_500,
    medianFinalResult: 6_500,
    finishAboveInitialProbability: 0.58,
    expectedShortfall5: -26_250,
    medianMinimumEquity: 91_500,
    medianMinimumLoss: -8_500,
    equityPercentiles: [
      { dayOffset: 0, p5: 100_000, p25: 100_000, p50: 100_000, p75: 100_000, p95: 100_000 },
      { dayOffset: 90, p5: 78_000, p25: 94_000, p50: 106_500, p75: 117_000, p95: 131_000 },
    ],
    histogramBins: [
      { min: 70_000, max: 90_000, count: 110, probability: 0.11 },
      { min: 90_000, max: 110_000, count: 510, probability: 0.51 },
      { min: 110_000, max: 130_000, count: 380, probability: 0.38 },
    ],
  },
};

describe("OperationalRiskPanel", () => {
  it("renders the professional risk station without owning the Mercado tab", () => {
    const markup = renderToStaticMarkup(
      <OperationalRiskPanel
        state={{ status: "ready", fingerprint: "risk-1", result: operationalRiskResult }}
        input={input}
        hasPendingOrders={true}
        parameters={input.parameters}
        onParametersChange={vi.fn()}
        onRecalculate={vi.fn()}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain("Risco e sobrevivencia");
    expect(markup).toContain('class="operational-risk-bands"');
    expect(markup).toContain('class="operational-risk-band is-attention"');
    expect(markup).toContain('class="operational-risk-tail"');
    expect(markup).toContain('class="operational-risk-secondary-tabs"');
    expect(markup).toContain('class="operational-risk-advanced"');
    expect(markup).not.toContain(">Mercado<");
    for (const horizon of ["30d", "90d", "180d", "252d"]) {
      expect(markup).toContain(`>${horizon}<`);
    }
    expect(markup).toContain('aria-selected="true"');
    expect(markup).toContain("Perda de 5%");
    expect(markup).toContain("Perda de 10%");
    expect(markup).toContain("Perda de 20%");
    expect(markup).toContain("28,00% das trajetorias tocaram perda de 10%");
    expect(markup).toContain("Recuperacao entre trajetorias que tocaram a faixa");
    expect(markup).toContain("Distribuicao final");
    expect(markup).toContain("Detalhes das faixas");
    expect(markup).toContain("<table");
    expect(markup).toContain("<details");
    expect(markup).toContain("Configuracoes avancadas");
    expect(markup).toContain("operational-risk-paths");
    expect(markup).toContain("risk-loss-bands");
    expect(markup).toContain("expected-shortfall");
    expect(markup).toContain("risk-percentiles-p5");
    expect(markup).toContain("pending-orders-risk-exclusion");
    expect(markup).toContain("Dados e trajetorias sinteticos");
    expect(markup).toContain("ordens pendentes");
    expect(markup).toContain('data-testid="operational-risk-histogram"');
  });

  it("routes every permanent risk explanation through its exact topic id", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onOpenGuideTopic = vi.fn();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <OperationalRiskPanel
          state={{ status: "idle" }}
          input={input}
          hasPendingOrders={true}
          parameters={input.parameters}
          onParametersChange={vi.fn()}
          onRecalculate={vi.fn()}
          onOpenGuideTopic={onOpenGuideTopic}
        />,
      );
    });

    for (const topicId of [
      "operational-risk-paths",
      "risk-loss-bands",
      "risk-percentiles-p5",
      "expected-shortfall",
      "survival-corridor",
      "pending-orders-risk-exclusion",
    ]) {
      const button = container.querySelector<HTMLButtonElement>(
        `button[data-topic-id="${topicId}"]`,
      );
      expect(button, topicId).not.toBeNull();
      await act(async () => button?.click());
      expect(onOpenGuideTopic).toHaveBeenLastCalledWith(topicId);
    }

    act(() => root.unmount());
    container.remove();
  });

  it("exposes calculation progress and keeps the prior result visible", () => {
    const markup = renderToStaticMarkup(
      <OperationalRiskPanel
        state={{
          status: "running",
          requestId: "request-2",
          progress: 0.375,
          previous: operationalRiskResult,
        }}
        input={input}
        hasPendingOrders={false}
        parameters={input.parameters}
        onParametersChange={vi.fn()}
        onRecalculate={vi.fn()}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain('role="progressbar"');
    expect(markup).toContain('aria-valuenow="37.5"');
    expect(markup).toContain("37,50%");
    expect(markup).toContain('data-testid="operational-risk-chart"');
  });

  it("renders a directed empty state without charts or histogram", () => {
    const markup = renderToStaticMarkup(
      <OperationalRiskPanel
        state={{ status: "empty", message: "Monte uma posicao para analisar a carteira." }}
        input={input}
        hasPendingOrders={false}
        parameters={input.parameters}
        onParametersChange={vi.fn()}
        onRecalculate={vi.fn()}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain("Monte uma posicao para analisar a carteira.");
    expect(markup).not.toContain('data-testid="operational-risk-chart"');
    expect(markup).not.toContain('data-testid="operational-risk-histogram"');
  });

  it("renders idle without progress or fabricated result", () => {
    const markup = renderRiskPanel({ status: "idle" });

    expect(markup).toContain("Aguardando");
    expect(markup).toContain("Inicie a analise para projetar o risco da carteira.");
    expect(markup).not.toContain('role="progressbar"');
    expect(markup).not.toContain('data-testid="operational-risk-chart"');
    expect(markup).not.toContain('data-testid="operational-risk-histogram"');
  });

  it("keeps stale historical thresholds when the current account capital changed", () => {
    const markup = renderRiskPanel(
      { status: "stale", fingerprint: "historical", result: operationalRiskResult },
      {
        ...input,
        account: { ...input.account, initialCapital: 200_000 },
      },
    );

    expect(markup).toContain("Desatualizado");
    expect(markup).toContain("Limite R$ 95.000,00");
    expect(markup).not.toContain("Limite R$ 190.000,00");
    expect(markup).toContain('data-testid="operational-risk-chart"');
    expect(markup).toContain('data-testid="operational-risk-histogram"');
  });

  it("renders running without a previous result as progress-only analysis", () => {
    const markup = renderRiskPanel({
      status: "running",
      requestId: "request-without-result",
      progress: 0.25,
      previous: null,
    });

    expect(markup).toContain("Calculando");
    expect(markup).toContain('role="progressbar"');
    expect(markup).toContain('aria-valuenow="25"');
    expect(markup).not.toContain('data-testid="operational-risk-chart"');
    expect(markup).not.toContain('data-testid="operational-risk-histogram"');
  });

  it.each([
    { label: "without previous result", previous: null, showsResult: false },
    { label: "with previous result", previous: operationalRiskResult, showsResult: true },
  ])("announces a detailed error $label", ({ previous, showsResult }) => {
    const markup = renderRiskPanel({
      status: "error",
      message: "Worker interrompido durante a analise operacional.",
      previous,
    });

    expect(markup).toContain('role="alert"');
    expect(markup).toContain('aria-live="assertive"');
    expect(markup).toContain("Worker interrompido durante a analise operacional.");
    expect(markup.includes('data-testid="operational-risk-chart"')).toBe(showsResult);
    expect(markup.includes('data-testid="operational-risk-histogram"')).toBe(showsResult);
  });
});

function renderRiskPanel(
  state: OperationalAnalysisState,
  sourceInput: OperationalMonteCarloInput = input,
): string {
  return renderToStaticMarkup(
    <OperationalRiskPanel
      state={state}
      input={sourceInput}
      hasPendingOrders={false}
      parameters={sourceInput.parameters}
      onParametersChange={vi.fn()}
      onRecalculate={vi.fn()}
      onOpenGuideTopic={vi.fn()}
    />,
  );
}
