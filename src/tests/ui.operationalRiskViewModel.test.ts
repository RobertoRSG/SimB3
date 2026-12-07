import { describe, expect, it } from "vitest";
import type { OperationalMonteCarloResult } from "../analysis/operationalMonteCarlo";
import type { OperationalAnalysisState } from "../ui/operationalMonteCarloController";
import {
  buildOperationalRiskViewModel,
  type OperationalRiskViewModel,
} from "../ui/operationalRiskViewModel";

const operationalRiskResult: OperationalMonteCarloResult = {
  parameters: { simulationCount: 1000, seed: 42, durationDays: 90 },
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
    terminal: {
      p5: 78_000,
      p25: 94_000,
      p50: 106_500,
      p75: 117_000,
      p95: 131_000,
    },
    medianFinalEquity: 106_500,
    medianFinalResult: 6_500,
    finishAboveInitialProbability: 0.58,
    expectedShortfall5: -26_250,
    medianMinimumEquity: 91_500,
    medianMinimumLoss: -8_500,
    equityPercentiles: [
      { dayOffset: 0, p5: 100_000, p25: 100_000, p50: 100_000, p75: 100_000, p95: 100_000 },
      { dayOffset: 30, p5: 89_000, p25: 97_000, p50: 103_000, p75: 110_000, p95: 121_000 },
      { dayOffset: 90, p5: 78_000, p25: 94_000, p50: 106_500, p75: 117_000, p95: 131_000 },
    ],
    histogramBins: [
      { min: 70_000, max: 90_000, count: 110, probability: 0.11 },
      { min: 90_000, max: 110_000, count: 510, probability: 0.51 },
      { min: 110_000, max: 130_000, count: 380, probability: 0.38 },
    ],
  },
};

describe("buildOperationalRiskViewModel", () => {
  it("formats the three loss bands and tail context in pt-BR without advisory language", () => {
    const viewModel = buildOperationalRiskViewModel(
      { status: "ready", fingerprint: "risk-1", result: operationalRiskResult },
      { initialCapital: 100_000, hasPendingOrders: true },
    );

    expect(viewModel.statusLabel).toBe("Pronto");
    expect(viewModel.baseDayLabel).toBe("Dia-base 12");
    expect(viewModel.bands[1]).toMatchObject({
      label: "Perda de 10%",
      lossLabel: "R$ 90.000,00",
      touch: "28,00%",
      endBelow: "11,00%",
      recovery: "61,00%",
      firstTouch: "Dia 17",
      tone: "severe",
    });
    expect(viewModel.tailCards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "P5 terminal", value: "R$ 78.000,00" }),
        expect.objectContaining({ label: "Expected shortfall 5%", value: "-R$ 26.250,00" }),
        expect.objectContaining({ label: "Patrimônio final mediano", value: "R$ 106.500,00" }),
      ]),
    );
    expect(viewModel.pendingOrdersNotice).toContain("ordens pendentes");
    expect(JSON.stringify(viewModel).toLocaleLowerCase("pt-BR")).not.toMatch(
      /carteira segura|perfil adequado|recomendamos|compre agora|venda agora/,
    );
  });

  it("preserves prior results while calculating or reporting a recoverable failure", () => {
    const running = buildOperationalRiskViewModel(
      {
        status: "running",
        requestId: "request-2",
        progress: 0.375,
        previous: operationalRiskResult,
      },
      { initialCapital: 100_000, hasPendingOrders: false },
    );
    const failed = buildOperationalRiskViewModel(
      { status: "error", message: "Worker interrompido.", previous: operationalRiskResult },
      { initialCapital: 100_000, hasPendingOrders: false },
    );

    expect(running).toMatchObject({
      statusLabel: "Calculando",
      progress: { value: 0.375, label: "37,50%" },
      chartPoints: operationalRiskResult.summary.equityPercentiles,
    });
    expect(failed).toMatchObject({
      statusLabel: "Falha",
      message: "Worker interrompido.",
      chartPoints: operationalRiskResult.summary.equityPercentiles,
    });
  });

  it.each<OperationalAnalysisState>([
    { status: "stale", fingerprint: "historical", result: historicalRiskResult() },
    {
      status: "running",
      requestId: "request-current-capital",
      progress: 0.5,
      previous: historicalRiskResult(),
    },
    {
      status: "error",
      message: "Falha recuperavel.",
      previous: historicalRiskResult(),
    },
  ])("uses the preserved result capital and exact thresholds for $status", (state) => {
    const viewModel = buildOperationalRiskViewModel(state, {
      initialCapital: 200_000,
      hasPendingOrders: false,
    });

    expect(viewModel.initialCapital).toBe(100_000);
    expect(viewModel.bands.map((band) => band.lossLabel)).toEqual([
      "R$ 95.000,00",
      "R$ 89.500,00",
      "R$ 80.000,00",
    ]);
    expect(viewModel.thresholds.map((threshold) => threshold.value)).toEqual([
      95_000,
      89_500,
      80_000,
    ]);
  });

  it("uses current input capital only while there is no result", () => {
    const viewModel = buildOperationalRiskViewModel(
      { status: "idle" },
      { initialCapital: 200_000, hasPendingOrders: false },
    );

    expect(viewModel.initialCapital).toBe(200_000);
    expect(viewModel.thresholds.map((threshold) => threshold.value)).toEqual([
      190_000,
      180_000,
      160_000,
    ]);
  });

  it("marks completed results as stale and limits pending-order input to its notice", () => {
    const withoutNotice = buildOperationalRiskViewModel(
      { status: "stale", fingerprint: "old", result: operationalRiskResult },
      { initialCapital: 100_000, hasPendingOrders: false },
    );
    const withNotice = buildOperationalRiskViewModel(
      { status: "stale", fingerprint: "old", result: operationalRiskResult },
      { initialCapital: 100_000, hasPendingOrders: true },
    );

    expect(withoutNotice.statusLabel).toBe("Desatualizado");
    expect(withoutNotice.message).toContain("Recalcule");
    expect(withoutNotice.pendingOrdersNotice).toBeNull();
    expect({ ...withNotice, pendingOrdersNotice: null }).toEqual(withoutNotice);
  });

  it("returns an explicit empty presentation without fabricated risk data", () => {
    const viewModel: OperationalRiskViewModel = buildOperationalRiskViewModel(
      { status: "empty", message: "Monte uma posição para analisar a carteira." },
      { initialCapital: 100_000, hasPendingOrders: false },
    );

    expect(viewModel.statusLabel).toBe("Sem dados");
    expect(viewModel.message).toBe("Monte uma posição para analisar a carteira.");
    expect(viewModel.bands).toEqual([]);
    expect(viewModel.chartPoints).toEqual([]);
    expect(viewModel.histogramBins).toEqual([]);
  });
});

function historicalRiskResult(): OperationalMonteCarloResult {
  return {
    ...operationalRiskResult,
    summary: {
      ...operationalRiskResult.summary,
      bands: operationalRiskResult.summary.bands.map((band) =>
        band.id === "loss10" ? { ...band, thresholdEquity: 89_500 } : band,
      ),
    },
  };
}
