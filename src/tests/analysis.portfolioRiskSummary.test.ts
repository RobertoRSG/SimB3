import { describe, expect, it } from "vitest";
import type { OperationalPortfolioPathResult } from "../analysis/operationalPortfolioProjection";
import {
  buildPortfolioRiskSummary,
  calculateLinearPercentile,
} from "../analysis/portfolioRiskSummary";

function path(
  pathId: number,
  equityByDay: number[],
): OperationalPortfolioPathResult {
  return {
    pathId,
    equityByDay,
    finalEquity: equityByDay[equityByDay.length - 1],
    minimumEquity: Math.min(...equityByDay),
  };
}

describe("calculateLinearPercentile", () => {
  it("interpolates sorted values at index (n - 1) * p", () => {
    expect(calculateLinearPercentile([400, 0, 300, 100, 200], 0.25)).toBe(100);
    expect(calculateLinearPercentile([400, 0, 300, 100, 200], 0.5)).toBe(200);
    expect(calculateLinearPercentile([400, 0, 300, 100, 200], 0.95)).toBe(380);
  });

  it("rejects an empty or non-finite sample", () => {
    expect(() => calculateLinearPercentile([], 0.5)).toThrow(/empty/i);
    expect(() => calculateLinearPercentile([1, Number.NaN], 0.5)).toThrow(
      /finite/i,
    );
  });
});

describe("buildPortfolioRiskSummary", () => {
  it("separates touch, terminal loss and conditional recovery by risk band", () => {
    const paths = [
      path(0, [100, 94, 97, 101]),
      path(1, [100, 89, 88, 89]),
      path(2, [100, 79, 91, 96]),
      path(3, [100, 101, 102, 103]),
    ];

    const summary = buildPortfolioRiskSummary({
      initialCapital: 100,
      paths,
      histogramBinCount: 4,
    });

    expect(summary.bands[0]).toMatchObject({
      id: "loss5",
      lossPercent: 0.05,
      thresholdEquity: 95,
      touchProbability: 0.75,
      endBelowProbability: 0.25,
      recoveryRate: 2 / 3,
      medianFirstTouchDay: 1,
    });
    expect(summary.bands[1]).toMatchObject({
      id: "loss10",
      lossPercent: 0.1,
      thresholdEquity: 90,
      touchProbability: 0.5,
      endBelowProbability: 0.25,
      recoveryRate: 0.5,
      medianFirstTouchDay: 1,
    });
    expect(summary.bands[2]).toMatchObject({
      id: "loss20",
      lossPercent: 0.2,
      thresholdEquity: 80,
      touchProbability: 0.25,
      endBelowProbability: 0,
      recoveryRate: 1,
      medianFirstTouchDay: 1,
    });
    expect(summary).toMatchObject({
      simulationCount: 4,
      initialCapital: 100,
      terminal: { p5: 90.05, p25: 94.25, p50: 98.5, p75: 101.5, p95: 102.7 },
      medianFinalEquity: 98.5,
      medianFinalResult: -1.5,
      finishAboveInitialProbability: 0.5,
      expectedShortfall5: -11,
      medianMinimumEquity: 91,
      medianMinimumLoss: -9,
    });
    expect(summary.histogramBins).toHaveLength(4);
    expect(summary.histogramBins.reduce((total, bin) => total + bin.count, 0)).toBe(
      paths.length,
    );
    expect(
      summary.histogramBins.reduce((total, bin) => total + bin.probability, 0),
    ).toBeCloseTo(1);
  });

  it("counts a threshold already reached at day zero as the first touch", () => {
    const summary = buildPortfolioRiskSummary({
      initialCapital: 100,
      paths: [path(0, [94, 96])],
    });

    expect(summary.bands[0]).toMatchObject({
      touchProbability: 1,
      endBelowProbability: 0,
      recoveryRate: 1,
      medianFirstTouchDay: 0,
    });
  });

  it.each([
    { bandIndex: 0, threshold: 95 },
    { bandIndex: 1, threshold: 90 },
    { bandIndex: 2, threshold: 80 },
  ])(
    "treats an equity exactly at $threshold as an inclusive touch and terminal loss",
    ({ bandIndex, threshold }) => {
      const summary = buildPortfolioRiskSummary({
        initialCapital: 100,
        paths: [path(0, [100, threshold, threshold])],
      });

      expect(summary.bands[bandIndex]).toMatchObject({
        thresholdEquity: threshold,
        touchProbability: 1,
        endBelowProbability: 1,
        recoveryRate: 0,
        medianFirstTouchDay: 1,
      });
    },
  );

  it("uses null recovery and first-touch metrics when a band is never touched", () => {
    const summary = buildPortfolioRiskSummary({
      initialCapital: 100,
      paths: [path(0, [100, 99]), path(1, [100, 101])],
    });

    for (const band of summary.bands) {
      expect(band).toMatchObject({
        touchProbability: 0,
        endBelowProbability: 0,
        recoveryRate: null,
        medianFirstTouchDay: null,
      });
    }
  });

  it("uses ceil(n * 0.05) terminal results in expected shortfall", () => {
    const paths = Array.from({ length: 21 }, (_, index) =>
      path(index, [100, 80 + index]),
    );

    const summary = buildPortfolioRiskSummary({ initialCapital: 100, paths });

    expect(summary.expectedShortfall5).toBe(-19.5);
  });

  it("calculates the five equity percentiles independently for every day", () => {
    const summary = buildPortfolioRiskSummary({
      initialCapital: 100,
      paths: [
        path(0, [100, 80, 120]),
        path(1, [100, 90, 110]),
        path(2, [100, 100, 100]),
        path(3, [100, 110, 90]),
        path(4, [100, 120, 80]),
      ],
    });

    expect(summary.equityPercentiles).toEqual([
      { dayOffset: 0, p5: 100, p25: 100, p50: 100, p75: 100, p95: 100 },
      { dayOffset: 1, p5: 82, p25: 90, p50: 100, p75: 110, p95: 118 },
      { dayOffset: 2, p5: 82, p25: 90, p50: 100, p75: 110, p95: 118 },
    ]);
  });

  it.each([
    {
      name: "non-positive capital",
      input: { initialCapital: 0, paths: [path(0, [100])] },
    },
    { name: "empty paths", input: { initialCapital: 100, paths: [] } },
    {
      name: "empty daily equity",
      input: {
        initialCapital: 100,
        paths: [{ pathId: 0, equityByDay: [], finalEquity: 100, minimumEquity: 100 }],
      },
    },
    {
      name: "inconsistent path lengths",
      input: {
        initialCapital: 100,
        paths: [path(0, [100, 101]), path(1, [100, 101, 102])],
      },
    },
    {
      name: "non-finite daily equity",
      input: { initialCapital: 100, paths: [path(0, [100, Number.NaN])] },
    },
    {
      name: "non-finite final equity",
      input: {
        initialCapital: 100,
        paths: [
          {
            pathId: 0,
            equityByDay: [100],
            finalEquity: Number.POSITIVE_INFINITY,
            minimumEquity: 100,
          },
        ],
      },
    },
    {
      name: "non-finite minimum equity",
      input: {
        initialCapital: 100,
        paths: [
          {
            pathId: 0,
            equityByDay: [100],
            finalEquity: 100,
            minimumEquity: Number.NaN,
          },
        ],
      },
    },
    {
      name: "invalid histogram bin count",
      input: { initialCapital: 100, paths: [path(0, [100])], histogramBinCount: 0 },
    },
  ])("rejects $name", ({ input }) => {
    expect(() => buildPortfolioRiskSummary(input)).toThrow();
  });
});
