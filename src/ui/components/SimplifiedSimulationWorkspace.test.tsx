import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Portfolio, Simulation } from "../../domain/types";
import type { SimplifiedWorkspaceViewModel } from "../simplifiedWorkspaceViewModel";
import { SimplifiedSimulationWorkspace } from "./SimplifiedSimulationWorkspace";

const simulation: Simulation = {
  id: "simulation-1",
  name: "Estudo PETR4",
  createdAt: "2026-05-22T00:00:00.000Z",
  updatedAt: "2026-05-22T00:00:00.000Z",
  baseAsset: {
    ticker: "PETR4",
    name: "PETR4 sintética",
    initialPrice: 32,
  },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-calm_sideways",
  portfolioIds: ["portfolio-1"],
  runIds: [],
  journalEntryIds: [],
};

const portfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: "simulation-1",
  name: "Ação + call vendida",
  createdAt: "2026-05-22T00:00:00.000Z",
  updatedAt: "2026-05-22T00:00:00.000Z",
  legs: [
    {
      id: "stock-1",
      assetClass: "stock",
      side: "buy",
      quantity: 100,
      entryPrice: 32,
      theoreticalPrice: null,
      manualPriceOverride: null,
      strike: null,
      expirationDays: null,
      volatility: null,
    },
  ],
};

const viewModel: SimplifiedWorkspaceViewModel = {
  header: {
    studyName: "Estudo PETR4",
    assetTicker: "PETR4",
    initialPrice: 32,
    strategyName: "Ação + call vendida",
    scenarioName: "Choque sintético",
    durationDays: 30,
    dataStatus: "Simulação local com dados sintéticos",
  },
  metrics: {
    totalResult: 150,
    returnPercent: 0.046875,
    maxDrawdownAmount: -200,
    maxDrawdownPercent: -0.0625,
    monthlyProjectedReturn: 0.75,
    annualProjectedReturn: 4.2,
    additionalAssets: 4,
  },
  insight: {
    status: "promising",
    title: "Promissora com atenção",
    interpretation: "Gerou lucro, mas sofreu perda no caminho.",
  },
  scenario: {
    title: "Choque sintético",
    context: "Queda rápida e recuperação parcial.",
    usefulFor: "Testar resistência.",
    syntheticWarning:
      "Cenário sintético inspirado em contextos reais. Não usa dados históricos reais nesta versão.",
  },
  mainChart: {
    scenarioName: "Choque sintético",
    pricePath: [{ day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 }],
    portfolioValuations: [{ day: 0, portfolioId: "portfolio-1", value: 3200, pnl: 0 }],
    bestPoint: { day: 2, portfolioId: "portfolio-1", value: 3350, pnl: 150 },
    worstPoint: { day: 1, portfolioId: "portfolio-1", value: 3000, pnl: -200 },
    finalPoint: { day: 2, portfolioId: "portfolio-1", value: 3350, pnl: 150 },
  },
  scenarioMatrix: {
    portfolioId: "portfolio-1",
    portfolioName: "Ação + call vendida",
    baseAssetTicker: "PETR4",
    baseAssetName: "PETR4 sintética",
    rows: [
      {
        scenarioId: "scenario-calm_sideways",
        scenarioName: "Lateral calmo",
        scenarioBehavior: "Lateralidade com baixa volatilidade",
        finalResult: 150,
        returnPercent: 0.046875,
        maxDrawdownAmount: 200,
        maxDrawdownPercent: 0.0625,
        bestPnl: 180,
        worstPnl: -200,
        finalUnderlyingPrice: 32,
        statusLabel: "Resultado positivo com oscilação",
        interpretation: "O cenário encerrou com resultado positivo.",
      },
      {
        scenarioId: "scenario-crisis_recovery",
        scenarioName: "Crise e recuperação",
        scenarioBehavior: "Estresse inicial seguido de recuperação",
        finalResult: -300,
        returnPercent: -0.09375,
        maxDrawdownAmount: 550,
        maxDrawdownPercent: 0.171875,
        bestPnl: 20,
        worstPnl: -550,
        finalUnderlyingPrice: 28,
        statusLabel: "Resultado negativo no cenário",
        interpretation: "O cenário encerrou com resultado negativo.",
      },
    ],
    summary: {
      totalScenarios: 2,
      positiveScenarios: 1,
      negativeScenarios: 1,
      neutralScenarios: 0,
      bestScenario: null,
      worstScenario: null,
      largestDrawdownScenario: null,
      dominantPattern: "Distribuição mista de resultados nos cenários sintéticos.",
      summaryText: "1 cenário positivo, 1 negativo e 0 neutros.",
    },
  },
  positionExposure: {
    stockExposure: 0,
    premiumsPaid: 0,
    premiumsReceived: 0,
    netPremium: 0,
    netInitialCashImpact: 0,
    nearestExpirationDays: null,
    optionLegCount: 0,
  },
  positions: [],
};

describe("SimplifiedSimulationWorkspace", () => {
  it("puts result reading before advanced technical content", () => {
    const markup = renderToStaticMarkup(
      <SimplifiedSimulationWorkspace
        viewModel={viewModel}
        simulation={simulation}
        portfolio={portfolio}
        selectedScenarioId="scenario-covid_shock"
        monteCarloPanel={<p>Probabilidade da estratégia</p>}
        strategyPanel={<p>Posição simulada</p>}
        advancedDrawer={<p>Avançado técnico</p>}
        onScenarioChange={() => undefined}
        onScenarioSelect={() => undefined}
        onDurationDaysChange={vi.fn()}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    const mainChartIndex = markup.indexOf("Evolução da simulação");
    const advancedIndex = markup.indexOf("Avançado técnico");

    expect(mainChartIndex).toBeGreaterThanOrEqual(0);
    expect(advancedIndex).toBeGreaterThanOrEqual(0);
    expect(mainChartIndex).toBeLessThan(advancedIndex);
    expect(markup).toContain("Estudo PETR4");
    expect(markup).toContain("Leitura da simulação");
    expect(markup).toContain("Replay operacional");
    const replayIndex = markup.indexOf("Replay operacional");
    const scenarioComparisonIndex = markup.indexOf("Comparação de cenários");
    const simulatedScenariosIndex = markup.indexOf("Cenários simulados");
    const monteCarloIndex = markup.indexOf("Probabilidade da estratégia");

    expect(replayIndex).toBeGreaterThanOrEqual(0);
    expect(scenarioComparisonIndex).toBeGreaterThanOrEqual(0);
    expect(simulatedScenariosIndex).toBeGreaterThanOrEqual(0);
    expect(monteCarloIndex).toBeGreaterThanOrEqual(0);
    const positionIndex = markup.indexOf("Posição simulada");

    expect(positionIndex).toBeGreaterThanOrEqual(0);
    expect(positionIndex).toBeLessThan(replayIndex);
    expect(positionIndex).toBeLessThan(scenarioComparisonIndex);
    expect(replayIndex).toBeLessThan(scenarioComparisonIndex);
    expect(scenarioComparisonIndex).toBeLessThan(monteCarloIndex);
    expect(markup).toContain('class="operational-station-grid"');
    expect(markup).toContain('class="operational-chart-stack"');
    expect(markup).toContain('class="operational-results-stack"');
    expect(markup).toContain("Comparação de cenários");
    expect(markup).toContain("Cenários simulados");
    expect(markup).toContain("Posição simulada");
    expect(markup).toContain("Cenário");
    expect(markup).toContain("Resultado");
    expect(markup).toContain("Rentabilidade");
    expect(markup).toContain("Pior queda");
    expect(markup).toContain("Ativos acumulados");
    expect(markup.indexOf("Leitura da simulação")).toBeLessThan(
      markup.indexOf("Replay operacional"),
    );
    expect(markup.indexOf("Replay operacional")).toBeLessThan(
      markup.indexOf("Comparação de cenários"),
    );
    expectNoRecommendationLanguage(markup);
  });

  it("uses the calm sideways fallback consistently in quick switch and matrix selection", () => {
    const markup = renderToStaticMarkup(
      <SimplifiedSimulationWorkspace
        viewModel={viewModel}
        simulation={simulation}
        portfolio={portfolio}
        selectedScenarioId={null}
        monteCarloPanel={<p>Probabilidade da estratégia</p>}
        strategyPanel={<p>Posição simulada</p>}
        advancedDrawer={<p>Avançado técnico</p>}
        onScenarioChange={() => undefined}
        onScenarioSelect={() => undefined}
        onDurationDaysChange={vi.fn()}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain(
      '<option value="scenario-calm_sideways" selected="">Lateral calmo</option>',
    );
    expect(markup).toContain('class="is-selected"');
    expect(markup).toContain('aria-pressed="true"');
  });
});

function expectNoRecommendationLanguage(markup: string): void {
  const forbidden = [
    "compre agora",
    "venda agora",
    "recomendamos",
    "garantido",
    "sem risco",
    "lucro certo",
    "vale a pena operar",
    "enviar ordem",
    "executar ordem",
  ];

  for (const term of forbidden) {
    expect(markup.toLowerCase()).not.toContain(term);
  }
}
