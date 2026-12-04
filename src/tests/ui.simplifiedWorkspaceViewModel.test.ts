import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { createSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";
import {
  createDefaultPortfolio,
  createDefaultSimulation,
  createDefaultTradeThesis,
} from "../domain/factories";
import type { Portfolio } from "../domain/types";
import { buildScenarioMatrix } from "../analysis/scenarioMatrix";
import { getScenarioPreset } from "../simulation/scenarioPresets";
import {
  buildTemporalRunViewModel,
  type TemporalRunViewModel,
} from "../ui/runViewModel";
import { buildStudyViewModel, type StudyViewModel } from "../ui/studyViewModel";
import { buildSimplifiedWorkspaceViewModel } from "../ui/simplifiedWorkspaceViewModel";

describe("buildSimplifiedWorkspaceViewModel", () => {
  it("builds the compact Beta 4 reading model from existing study data", () => {
    const simulation = {
      ...createDefaultSimulation(),
      name: "Estudo PETR4",
      scenarioId: "scenario-crisis_recovery",
      baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
    };
    const portfolio: Portfolio = {
      ...createDefaultPortfolio(simulation.id),
      name: "Acao + call vendida",
      legs: [
        {
          id: "leg-stock",
          assetClass: "stock",
          side: "buy",
          quantity: 100,
          entryPrice: 32,
          strike: null,
          expirationDays: null,
          volatility: null,
          theoreticalPrice: null,
          manualPriceOverride: null,
        },
        {
          id: "leg-call",
          assetClass: "call",
          side: "sell",
          quantity: 100,
          entryPrice: 0.43,
          strike: 34,
          expirationDays: 30,
          volatility: 0.28,
          theoreticalPrice: 0.41,
          manualPriceOverride: 0.43,
        },
      ],
    };
    const temporalRun: TemporalRunViewModel = {
      assumptionRevisionId: "assumption-revision-0",
      riskFreeRate: simulation.riskFreeRate,
      scenarioName: "Choque de mercado tipo Covid",
      pricePath: [
        { day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 },
        { day: 1, underlyingPrice: 30, volatilityAnnual: 0.45 },
        { day: 2, underlyingPrice: 33, volatilityAnnual: 0.35 },
      ],
      portfolioValuations: [
        { portfolioId: portfolio.id, day: 0, value: 3200, pnl: 0 },
        { portfolioId: portfolio.id, day: 1, value: 3000, pnl: -200 },
        { portfolioId: portfolio.id, day: 2, value: 3350, pnl: 150 },
      ],
      summary: { finalPnl: 150, minPnl: -200, maxPnl: 150 },
    };
    const thesis = createDefaultTradeThesis(simulation);
    const study: StudyViewModel = {
      studyName: simulation.name,
      strategyName: portfolio.name,
      scenario: {
        scenarioId: "scenario-crisis_recovery",
        title: "Choque de mercado tipo Covid",
        context: "Queda rapida e aumento de volatilidade.",
        marketBehavior: "Ativo cai e recupera parte do movimento.",
        expectedBehavior: "Pressiona estrategias compradas no inicio.",
        volatilityRead: "Volatilidade sobe apos o choque.",
        eventMarker: "Choque no dia 1",
        usefulFor: "Testar resistencia da estrategia.",
        disclaimer:
          "Cenario sintetico inspirado em contextos reais. Nao usa dados historicos reais nesta versao.",
      },
      thesis,
      diagnostic: {
        totalResult: 150,
        returnPercent: 0.046875,
        monthlyProjectedReturn: 0.75,
        annualProjectedReturn: 4.2,
        maxDrawdown: { amount: -200, percent: -0.0625, day: 1 },
        bestPoint: { portfolioId: portfolio.id, day: 2, value: 3350, pnl: 150 },
        worstPoint: { portfolioId: portfolio.id, day: 1, value: 3000, pnl: -200 },
        reinvestment: {
          reinvestableProfit: 150,
          referencePrice: 33,
          additionalQuantity: 4,
          initialQuantity: 100,
          finalQuantity: 104,
          remainingCash: 18,
        },
        conclusion: {
          status: "promising",
          title: "Promissora com atencao",
          interpretation: "Gerou lucro, mas sofreu perda no caminho.",
          recommendedStudyAction: "compare_scenario",
        },
      },
      replay: {
        bestPoint: { portfolioId: portfolio.id, day: 2, value: 3350, pnl: 150 },
        worstPoint: { portfolioId: portfolio.id, day: 1, value: 3000, pnl: -200 },
        finalPoint: { portfolioId: portfolio.id, day: 2, value: 3350, pnl: 150 },
      },
      syntheticWarning:
        "Cenario sintetico inspirado em contextos reais. Nao usa dados historicos reais nesta versao.",
    };

    const viewModel = buildSimplifiedWorkspaceViewModel({
      simulation,
      portfolio,
      study,
      temporalRun,
    });

    expect(viewModel.header.studyName).toBe("Estudo PETR4");
    expect(viewModel.header.assetTicker).toBe("PETR4");
    expect(viewModel.header.initialPrice).toBe(32);
    expect(viewModel.header.strategyName).toBe("Acao + call vendida");
    expect(viewModel.header.scenarioName).toBe("Choque de mercado tipo Covid");
    expect(viewModel.header.durationDays).toBe(simulation.durationDays);
    expect(viewModel.header.dataStatus).toBe("Simulacao local com dados sinteticos");
    expect(viewModel.metrics.totalResult).toBe(150);
    expect(viewModel.metrics.returnPercent).toBe(0.046875);
    expect(viewModel.mainChart.pricePath).toHaveLength(3);
    expect(viewModel.mainChart.bestPoint?.day).toBe(2);
    expect(viewModel.mainChart.worstPoint?.day).toBe(1);
    expect(viewModel.positions).toHaveLength(2);
    expect(viewModel.positions[0]).toMatchObject({
      assetLabel: "Acao",
      operationLabel: "Compra",
      usedPriceLabel: "Preco usado",
    });
    expect(viewModel.positions[1]).toMatchObject({
      assetLabel: "Call",
      operationLabel: "Venda",
      usedPriceLabel: "Premio recebido",
      theoreticalPrice: 0.41,
    });
    expect(viewModel.scenarioMatrix.rows).toHaveLength(8);
    expect(viewModel.scenarioMatrix.summary.totalScenarios).toBe(8);
    expect(viewModel.positionExposure.optionLegCount).toBeGreaterThanOrEqual(0);
    expect(viewModel.insight.title).toBe("Resultado positivo neste cenario");
    expect(viewModel.insight.title).not.toMatch(/Rejeitada|Validada|Aprovada/i);
    expect(viewModel.scenario.syntheticWarning).toContain(
      "Nao usa dados historicos reais",
    );
  });

  it("normalizes an imported duration before building the scenario matrix", () => {
    const simulation = {
      ...createDefaultSimulation(),
      durationDays: 999,
      scenarioId: "scenario-calm_sideways",
    };
    const portfolio = createDefaultPortfolio(simulation.id);
    const effectiveScenario = {
      ...getScenarioPreset("calm_sideways"),
      durationDays: 252,
    };
    const temporalRun = buildTemporalRunViewModel(
      simulation,
      portfolio,
      effectiveScenario,
      createSimulationAssumptionRevision({
        simulation,
        assets: ASSET_CATALOG,
        effectiveFromDay: 0,
        id: "assumption-revision-0",
        createdAt: simulation.createdAt,
      }),
    );
    const study = buildStudyViewModel({
      simulation,
      portfolio,
      thesis: createDefaultTradeThesis(simulation),
      temporalRun,
      initialAssetQuantity: 100,
    });
    const expectedMatrix = buildScenarioMatrix({
      simulation,
      portfolio,
      durationDays: 252,
      maxAcceptableLoss: study.thesis.maxAcceptableLoss,
    });

    const viewModel = buildSimplifiedWorkspaceViewModel({
      simulation,
      portfolio,
      study,
      temporalRun,
    });

    expect(findGradualUpPrice(viewModel.scenarioMatrix)).toBe(
      findGradualUpPrice(expectedMatrix),
    );
  });
});

function findGradualUpPrice(
  matrix: ReturnType<typeof buildScenarioMatrix>,
): number | undefined {
  return matrix.rows.find((row) => row.scenarioId === "scenario-gradual_up")
    ?.finalUnderlyingPrice;
}
