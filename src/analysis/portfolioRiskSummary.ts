import type { OperationalPortfolioPathResult } from "./operationalPortfolioProjection";

export type RiskBandId = "loss5" | "loss10" | "loss20";

export interface RiskBandSummary {
  id: RiskBandId;
  lossPercent: 0.05 | 0.1 | 0.2;
  thresholdEquity: number;
  touchProbability: number;
  endBelowProbability: number;
  recoveryRate: number | null;
  medianFirstTouchDay: number | null;
}

export interface EquityPercentilePoint {
  dayOffset: number;
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
}

export interface PortfolioRiskSummary {
  simulationCount: number;
  initialCapital: number;
  bands: RiskBandSummary[];
  terminal: {
    p5: number;
    p25: number;
    p50: number;
    p75: number;
    p95: number;
  };
  medianFinalEquity: number;
  medianFinalResult: number;
  finishAboveInitialProbability: number;
  expectedShortfall5: number;
  medianMinimumEquity: number;
  medianMinimumLoss: number;
  equityPercentiles: EquityPercentilePoint[];
  histogramBins: Array<{
    min: number;
    max: number;
    count: number;
    probability: number;
  }>;
}

const BAND_DEFINITIONS = [
  { id: "loss5", lossPercent: 0.05 },
  { id: "loss10", lossPercent: 0.1 },
  { id: "loss20", lossPercent: 0.2 },
] as const;

const DEFAULT_HISTOGRAM_BIN_COUNT = 12;

export function buildPortfolioRiskSummary(input: {
  initialCapital: number;
  paths: readonly OperationalPortfolioPathResult[];
  histogramBinCount?: number;
}): PortfolioRiskSummary {
  const histogramBinCount =
    input.histogramBinCount ?? DEFAULT_HISTOGRAM_BIN_COUNT;
  validateSummaryInput(input.initialCapital, input.paths, histogramBinCount);

  const simulationCount = input.paths.length;
  const finalEquities = input.paths.map((path) => path.finalEquity);
  const finalResults = finalEquities.map(
    (finalEquity) => finalEquity - input.initialCapital,
  );
  const minimumEquities = input.paths.map((path) => path.minimumEquity);
  const terminal = percentileSet(finalEquities);
  const medianMinimumEquity = calculateLinearPercentile(minimumEquities, 0.5);
  const tailSize = Math.ceil(finalResults.length * 0.05);
  const expectedShortfall5 = mean(
    [...finalResults].sort(ascending).slice(0, tailSize),
  );

  return {
    simulationCount,
    initialCapital: input.initialCapital,
    bands: BAND_DEFINITIONS.map(({ id, lossPercent }) =>
      summarizeRiskBand({
        id,
        lossPercent,
        initialCapital: input.initialCapital,
        paths: input.paths,
      }),
    ),
    terminal,
    medianFinalEquity: terminal.p50,
    medianFinalResult: calculateLinearPercentile(finalResults, 0.5),
    finishAboveInitialProbability:
      finalEquities.filter((equity) => equity > input.initialCapital).length /
      simulationCount,
    expectedShortfall5,
    medianMinimumEquity,
    medianMinimumLoss: medianMinimumEquity - input.initialCapital,
    equityPercentiles: buildEquityPercentiles(input.paths),
    histogramBins: buildHistogram(finalEquities, histogramBinCount),
  };
}

export function calculateLinearPercentile(
  values: readonly number[],
  percentile: number,
): number {
  if (values.length === 0) {
    throw new Error("Cannot calculate a percentile from an empty sample.");
  }
  if (!Number.isFinite(percentile)) {
    throw new Error("Percentile must be finite.");
  }
  for (const value of values) {
    if (!Number.isFinite(value)) {
      throw new Error("Percentile values must be finite.");
    }
  }

  const sorted = [...values].sort(ascending);
  const clampedPercentile = Math.min(1, Math.max(0, percentile));
  const index = (sorted.length - 1) * clampedPercentile;
  const lowerIndex = Math.floor(index);
  const upperIndex = Math.ceil(index);

  if (lowerIndex === upperIndex) {
    return sorted[lowerIndex];
  }

  const weight = index - lowerIndex;
  return sorted[lowerIndex] * (1 - weight) + sorted[upperIndex] * weight;
}

function summarizeRiskBand(input: {
  id: RiskBandId;
  lossPercent: 0.05 | 0.1 | 0.2;
  initialCapital: number;
  paths: readonly OperationalPortfolioPathResult[];
}): RiskBandSummary {
  const thresholdEquity = input.initialCapital * (1 - input.lossPercent);
  const firstTouchDays: number[] = [];
  let endBelowCount = 0;
  let recoveredCount = 0;

  for (const path of input.paths) {
    const touched = path.equityByDay.findIndex(
      (equity) => equity <= thresholdEquity,
    );
    if (touched >= 0) {
      firstTouchDays.push(touched);
      if (path.finalEquity > thresholdEquity) {
        recoveredCount += 1;
      }
    }
    if (path.finalEquity <= thresholdEquity) {
      endBelowCount += 1;
    }
  }

  const touchedCount = firstTouchDays.length;
  return {
    id: input.id,
    lossPercent: input.lossPercent,
    thresholdEquity,
    touchProbability: touchedCount / input.paths.length,
    endBelowProbability: endBelowCount / input.paths.length,
    recoveryRate:
      touchedCount === 0 ? null : recoveredCount / touchedCount,
    medianFirstTouchDay:
      touchedCount === 0
        ? null
        : calculateLinearPercentile(firstTouchDays, 0.5),
  };
}

function buildEquityPercentiles(
  paths: readonly OperationalPortfolioPathResult[],
): EquityPercentilePoint[] {
  return Array.from({ length: paths[0].equityByDay.length }, (_, dayOffset) => ({
    dayOffset,
    ...percentileSet(paths.map((path) => path.equityByDay[dayOffset])),
  }));
}

function percentileSet(values: readonly number[]): {
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
} {
  return {
    p5: calculateLinearPercentile(values, 0.05),
    p25: calculateLinearPercentile(values, 0.25),
    p50: calculateLinearPercentile(values, 0.5),
    p75: calculateLinearPercentile(values, 0.75),
    p95: calculateLinearPercentile(values, 0.95),
  };
}

function buildHistogram(
  values: readonly number[],
  binCount: number,
): PortfolioRiskSummary["histogramBins"] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = max === min ? 1 : (max - min) / binCount;
  const bins = Array.from({ length: binCount }, (_, index) => ({
    min: min + width * index,
    max: min + width * (index + 1),
    count: 0,
    probability: 0,
  }));

  for (const value of values) {
    const index =
      max === min
        ? 0
        : Math.min(binCount - 1, Math.floor((value - min) / width));
    bins[index].count += 1;
  }

  return bins.map((bin) => ({
    ...bin,
    probability: bin.count / values.length,
  }));
}

function validateSummaryInput(
  initialCapital: number,
  paths: readonly OperationalPortfolioPathResult[],
  histogramBinCount: number,
): void {
  if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
    throw new Error("Initial capital must be finite and positive.");
  }
  if (!Array.isArray(paths) || paths.length === 0) {
    throw new Error("Portfolio paths must not be empty.");
  }
  if (!Number.isSafeInteger(histogramBinCount) || histogramBinCount <= 0) {
    throw new Error("Histogram bin count must be a positive safe integer.");
  }

  const dayCount = paths[0].equityByDay.length;
  if (dayCount === 0) {
    throw new Error("Portfolio equity paths must not be empty.");
  }

  for (const path of paths) {
    if (!Number.isSafeInteger(path.pathId) || path.pathId < 0) {
      throw new Error("Portfolio path id must be a non-negative safe integer.");
    }
    if (!Array.isArray(path.equityByDay) || path.equityByDay.length !== dayCount) {
      throw new Error("Portfolio equity paths must have consistent lengths.");
    }
    for (const equity of path.equityByDay) {
      if (!Number.isFinite(equity)) {
        throw new Error("Portfolio daily equity values must be finite.");
      }
    }
    if (!Number.isFinite(path.finalEquity)) {
      throw new Error("Portfolio final equity must be finite.");
    }
    if (!Number.isFinite(path.minimumEquity)) {
      throw new Error("Portfolio minimum equity must be finite.");
    }
  }
}

function mean(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function ascending(left: number, right: number): number {
  return left - right;
}
