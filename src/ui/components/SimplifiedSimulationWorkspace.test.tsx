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
    name: "PETR4 sintetica",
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
  name: "Acao + call vendida",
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
    strategyName: "Acao + call vendida",
    scenarioName: "Choque sintetico",
    durationDays: 30,
    dataStatus: "Simulacao local com dados sinteticos",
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
    title: "Promissora com atencao",
    interpretation: "Gerou lucro, mas sofreu perda no caminho.",
  },
  scenario: {
    title: "Choque sintetico",
    context: "Queda rapida e recuperacao parcial.",
    usefulFor: "Testar resistencia.",
    syntheticWarning:
      "Cenario sintetico inspirado em contextos reais. Não usa dados históricos reais nesta versao.",
  },
  mainChart: {
    scenarioName: "Choque sintetico",
    pricePath: [{ day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 }],
    portfolioValuations: [{ day: 0, portfolioId: "portfolio-1", value: 3200, pnl: 0 }],
    bestPoint: { day: 2, portfolioId: "portfolio-1", value: 3350, pnl: 150 },
    worstPoint: { day: 1, portfolioId: "portfolio-1", value: 3000, pnl: -200 },
    finalPoint: { day: 2, portfolioId: "portfolio-1", value: 3350, pnl: 150 },
  },
  scenarioMatrix: {
    portfolioId: "portfolio-1",
    portfolioName: "Acao + call vendida",
    baseAssetTicker: "PETR4",
    baseAssetName: "PETR4 sintetica",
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
        statusLabel: "Resultado positivo com oscilacao",
        interpretation: "O cenario encerrou com resultado positivo.",
      },
      {
        scenarioId: "scenario-crisis_recovery",
        scenarioName: "Crise e recuperacao",
        scenarioBehavior: "Estresse inicial seguido de recuperacao",
        finalResult: -300,
        returnPercent: -0.09375,
        maxDrawdownAmount: 550,
        maxDrawdownPercent: 0.171875,
        bestPnl: 20,
        worstPnl: -550,
        finalUnderlyingPrice: 28,
        statusLabel: "Resultado negativo no cenario",
        interpretation: "O cenario encerrou com resultado negativo.",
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
      dominantPattern: "Distribuicao mista de resultados nos cenarios sinteticos.",
      summaryText: "1 cenario positivo, 1 negativo e 0 neutros.",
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
        monteCarloPanel={<p>Probabilidade da estrategia</p>}
        strategyPanel={<p>Posicao simulada</p>}
        advancedDrawer={<p>Avancado tecnico</p>}
        onScenarioChange={() => undefined}
        onScenarioSelect={() => undefined}
        onDurationDaysChange={vi.fn()}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    const mainChartIndex = markup.indexOf("Evolucao da simulacao");
    const advancedIndex = markup.indexOf("Avancado tecnico");

    expect(mainChartIndex).toBeGreaterThanOrEqual(0);
    expect(advancedIndex).toBeGreaterThanOrEqual(0);
    expect(mainChartIndex).toBeLessThan(advancedIndex);
    expect(markup).toContain("Estudo PETR4");
    expect(markup).toContain("Leitura da simulacao");
    expect(markup).toContain("Replay operacional");
    const replayIndex = markup.indexOf("Replay operacional");
    const scenarioComparisonIndex = markup.indexOf("Comparacao de cenarios");
    const simulatedScenariosIndex = markup.indexOf("Cenarios simulados");
    const monteCarloIndex = markup.indexOf("Probabilidade da estrategia");

    expect(replayIndex).toBeGreaterThanOrEqual(0);
    expect(scenarioComparisonIndex).toBeGreaterThanOrEqual(0);
    expect(simulatedScenariosIndex).toBeGreaterThanOrEqual(0);
    expect(monteCarloIndex).toBeGreaterThanOrEqual(0);
    const positionIndex = markup.indexOf("Posicao simulada");

    expect(positionIndex).toBeGreaterThanOrEqual(0);
    expect(positionIndex).toBeLessThan(replayIndex);
    expect(positionIndex).toBeLessThan(scenarioComparisonIndex);
    expect(replayIndex).toBeLessThan(scenarioComparisonIndex);
    expect(scenarioComparisonIndex).toBeLessThan(monteCarloIndex);
    expect(markup).toContain('class="operational-station-grid"');
    expect(markup).toContain('class="operational-chart-stack"');
    expect(markup).toContain('class="operational-results-stack"');
    expect(markup).toContain("Comparacao de cenarios");
    expect(markup).toContain("Cenarios simulados");
    expect(markup).toContain("Posicao simulada");
    expect(markup).toContain("Cenario");
    expect(markup).toContain("Resultado");
    expect(markup).toContain("Rentabilidade");
    expect(markup).toContain("Pior queda");
    expect(markup).toContain("Ativos acumulados");
    expect(markup.indexOf("Leitura da simulacao")).toBeLessThan(
      markup.indexOf("Replay operacional"),
    );
    expect(markup.indexOf("Replay operacional")).toBeLessThan(
      markup.indexOf("Comparacao de cenarios"),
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
        monteCarloPanel={<p>Probabilidade da estrategia</p>}
        strategyPanel={<p>Posicao simulada</p>}
        advancedDrawer={<p>Avancado tecnico</p>}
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
