import { describe, expect, it } from "vitest";
import {
  buildMonteCarloSummary,
  calculatePercentile,
  type MonteCarloSummaryInput,
} from "../analysis/monteCarloSummary";

const input: MonteCarloSummaryInput = {
  simulationCount: 10,
  runs: [
    {
      id: 0,
      finalResult: -500,
      finalUnderlyingPrice: 27,
      worstResult: -650,
      worstDay: 12,
    },
    {
      id: 1,
      finalResult: -100,
      finalUnderlyingPrice: 31,
      worstResult: -220,
      worstDay: 8,
    },
    {
      id: 2,
      finalResult: 0,
      finalUnderlyingPrice: 32,
      worstResult: -80,
      worstDay: 4,
    },
    {
      id: 3,
      finalResult: 100,
      finalUnderlyingPrice: 33,
      worstResult: -40,
      worstDay: 3,
    },
    {
      id: 4,
      finalResult: 150,
      finalUnderlyingPrice: 34,
      worstResult: -20,
      worstDay: 2,
    },
    {
      id: 5,
      finalResult: 200,
      finalUnderlyingPrice: 35,
      worstResult: 0,
      worstDay: 0,
    },
    {
      id: 6,
      finalResult: 250,
      finalUnderlyingPrice: 36,
      worstResult: -10,
      worstDay: 1,
    },
    {
      id: 7,
      finalResult: 300,
      finalUnderlyingPrice: 37,
      worstResult: -30,
      worstDay: 4,
    },
    {
      id: 8,
      finalResult: 450,
      finalUnderlyingPrice: 38,
      worstResult: -60,
      worstDay: 5,
    },
    {
      id: 9,
      finalResult: 700,
      finalUnderlyingPrice: 41,
      worstResult: -90,
      worstDay: 7,
    },
  ],
};

describe("calculatePercentile", () => {
  it("interpolates sorted values", () => {
    expect(calculatePercentile([0, 100, 200, 300, 400], 0.5)).toBe(200);
    expect(calculatePercentile([0, 100, 200, 300, 400], 0.25)).toBe(100);
    expect(calculatePercentile([0, 100, 200, 300, 400], 0.95)).toBe(380);
  });

  it("returns zero for empty input", () => {
    expect(calculatePercentile([], 0.5)).toBe(0);
  });
});

describe("buildMonteCarloSummary", () => {
  it("calculates probabilities, average, median, percentiles and extremes", () => {
    const summary = buildMonteCarloSummary(input);

    expect(summary.profitProbability).toBe(0.7);
    expect(summary.lossProbability).toBe(0.2);
    expect(summary.neutralProbability).toBe(0.1);
    expect(summary.averageResult).toBe(155);
    expect(summary.medianResult).toBe(175);
    expect(summary.percentile5).toBe(-320);
    expect(summary.percentile95).toBe(587.5);
    expect(summary.bestResult).toBe(700);
    expect(summary.worstResult).toBe(-500);
    expect(summary.averageFinalUnderlyingPrice).toBe(34.4);
  });

  it("builds a compact histogram with the requested number of bins", () => {
    const summary = buildMonteCarloSummary({ ...input, binCount: 5 });

    expect(summary.histogramBins).toHaveLength(5);
    expect(summary.histogramBins.reduce((total, bin) => total + bin.count, 0)).toBe(10);
    expect(summary.histogramBins[0]).toMatchObject({
      min: -500,
      max: -260,
      count: 1,
    });
  });

  it("generates study-oriented reading without recommendation language", () => {
    const summary = buildMonteCarloSummary(input);

    expect(summary.reading).toContain("10 simulações sintéticas");
    expect(summary.reading).toContain("70,00%");
    expect(summary.reading.toLowerCase()).not.toContain("compre");
    expect(summary.reading.toLowerCase()).not.toContain("venda agora");
    expect(summary.reading.toLowerCase()).not.toContain("vale a pena");
    expect(summary.status).toBe("favorable");
  });

  it("handles empty results safely", () => {
    const summary = buildMonteCarloSummary({ simulationCount: 0, runs: [] });

    expect(summary.profitProbability).toBe(0);
    expect(summary.lossProbability).toBe(0);
    expect(summary.histogramBins).toEqual([]);
    expect(summary.status).toBe("empty");
  });
});
