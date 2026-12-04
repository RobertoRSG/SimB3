import type { CatalogAsset } from "../catalog/assetCatalog";
import { createLocalId } from "../domain/ids";
import type { ScenarioConfig } from "../domain/types";
import {
  buildDailyCandle,
  createSeededRandom,
  deriveStableSeed,
  nextStandardNormal,
} from "./ohlcGenerator";
import {
  MARKET_ALGORITHM_VERSION,
  type MarketCandle,
  type MarketSegment,
} from "./marketSegmentTypes";

export interface GenerateSyntheticMarketSegmentInput {
  simulationId: string;
  accountId: string;
  startDay: number;
  durationDays: number;
  seed: number;
  scenario: ScenarioConfig;
  assets: readonly Readonly<CatalogAsset>[];
  initialPrices: Record<string, number>;
  segmentId?: string;
  createdAt?: string;
}

export function generateSyntheticMarketSegment(
  input: GenerateSyntheticMarketSegmentInput,
): { segment: MarketSegment; candles: MarketCandle[] } {
  if (!Number.isSafeInteger(input.durationDays) || input.durationDays <= 0) {
    throw new Error("Segment duration must be a positive integer.");
  }
  if (!Number.isSafeInteger(input.startDay) || input.startDay < 0) {
    throw new Error("Segment start day must be a non-negative safe integer.");
  }
  const endDay = input.startDay + input.durationDays;
  if (!Number.isSafeInteger(endDay)) {
    throw new Error("Segment end day must be a safe integer.");
  }
  if (!Number.isSafeInteger(input.seed) || input.seed < 0) {
    throw new Error("Segment seed must be a non-negative integer.");
  }
  if (input.assets.length === 0) {
    throw new Error("Segment requires at least one catalog asset.");
  }
  validateUniqueAssetTickers(input.assets);
  validateScenario(input.scenario, input.durationDays);
  for (const asset of input.assets) {
    validateAsset(asset);
  }
  const assets = [...input.assets].sort((left, right) =>
    left.ticker < right.ticker ? -1 : left.ticker > right.ticker ? 1 : 0,
  );

  const scenarioVolatility = Math.max(
    0,
    input.scenario.volatilityAnnual * (1 + (input.scenario.volatilityShiftPercent ?? 0)),
  );

  const segmentId = input.segmentId ?? createLocalId("segment");
  const createdAt = input.createdAt ?? new Date().toISOString();
  const commonRandom = createSeededRandom(
    deriveStableSeed(input.seed, "MARKET", input.startDay, MARKET_ALGORITHM_VERSION),
  );
  const tickerRandom = new Map(
    assets.map((asset) => [
      asset.ticker,
      createSeededRandom(
        deriveStableSeed(input.seed, asset.ticker, input.startDay, MARKET_ALGORITHM_VERSION),
      ),
    ]),
  );
  const previousClose = new Map(
    assets.map((asset) => [
      asset.ticker,
      requirePositivePrice(input.initialPrices[asset.ticker] ?? asset.syntheticPrice),
    ]),
  );
  const candles: MarketCandle[] = [];

  for (let offset = 1; offset <= input.durationDays; offset += 1) {
    const day = input.startDay + offset;
    const commonShock = nextStandardNormal(commonRandom);

    for (const asset of assets) {
      const random = tickerRandom.get(asset.ticker);
      if (!random) throw new Error(`Missing random stream for ${asset.ticker}.`);
      const ownShock = nextStandardNormal(random);
      const rangeShock = nextStandardNormal(random);
      const effectiveVolatility = Math.max(
        0.0001,
        (asset.volatilityAnnual + scenarioVolatility) / 2,
      );
      if (!Number.isFinite(effectiveVolatility) || effectiveVolatility < 0) {
        throw new Error(
          `Effective volatility must be a non-negative finite number for ${asset.ticker}.`,
        );
      }
      const correlatedShock = 0.65 * commonShock + Math.sqrt(1 - 0.65 ** 2) * ownShock;
      const shockMultiplier =
        input.scenario.shockDay === offset ? 1 + (input.scenario.shockPercent ?? 0) : 1;
      const open = previousClose.get(asset.ticker) as number;
      const dailyDrift = (asset.driftAnnual + input.scenario.driftAnnual) / 365;
      const diffusion = effectiveVolatility / Math.sqrt(365);
      const close = Math.max(
        0.01,
        open *
          Math.exp(dailyDrift - 0.5 * diffusion ** 2 + diffusion * correlatedShock) *
          shockMultiplier,
      );
      const candle = buildDailyCandle({
        segmentId,
        simulationId: input.simulationId,
        accountId: input.accountId,
        ticker: asset.ticker,
        day,
        open,
        close,
        effectiveVolatilityAnnual: effectiveVolatility,
        rangeShock,
      });
      candles.push(candle);
      previousClose.set(asset.ticker, candle.close);
    }
  }

  return {
    segment: {
      id: segmentId,
      simulationId: input.simulationId,
      accountId: input.accountId,
      startDay: input.startDay,
      endDay,
      scenario: {
        id: input.scenario.id,
        name: input.scenario.name,
        kind: input.scenario.kind,
        driftAnnual: input.scenario.driftAnnual,
        volatilityAnnual: input.scenario.volatilityAnnual,
        shockDay: input.scenario.shockDay,
        shockPercent: input.scenario.shockPercent,
        volatilityShiftPercent: input.scenario.volatilityShiftPercent,
      },
      seed: input.seed,
      algorithmVersion: MARKET_ALGORITHM_VERSION,
      tickers: assets.map((asset) => asset.ticker),
      revealedThroughDay: input.startDay,
      status: "reserved",
      createdAt,
      updatedAt: createdAt,
    },
    candles,
  };
}

function validateUniqueAssetTickers(assets: readonly Readonly<CatalogAsset>[]): void {
  const tickers = new Set<string>();
  for (const asset of assets) {
    const normalizedTicker = asset.ticker.trim().toUpperCase();
    if (tickers.has(normalizedTicker)) {
      throw new Error(
        `Segment asset tickers must be unique after normalization: ${normalizedTicker}.`,
      );
    }
    tickers.add(normalizedTicker);
  }
}

function validateAsset(asset: Readonly<CatalogAsset>): void {
  if (!Number.isFinite(asset.driftAnnual)) {
    throw new Error(`Asset ${asset.ticker} driftAnnual must be finite.`);
  }
  if (!Number.isFinite(asset.volatilityAnnual) || asset.volatilityAnnual < 0) {
    throw new Error(
      `Asset ${asset.ticker} volatilityAnnual must be a non-negative finite number.`,
    );
  }
}

function validateScenario(scenario: ScenarioConfig, durationDays: number): void {
  if (!Number.isFinite(scenario.driftAnnual)) {
    throw new Error("Scenario driftAnnual must be finite.");
  }
  if (!Number.isFinite(scenario.volatilityAnnual) || scenario.volatilityAnnual < 0) {
    throw new Error("Scenario volatilityAnnual must be a non-negative finite number.");
  }
  if (
    scenario.volatilityShiftPercent !== null &&
    !Number.isFinite(scenario.volatilityShiftPercent)
  ) {
    throw new Error("Scenario volatilityShiftPercent must be finite when present.");
  }
  if (scenario.shockDay !== null && !Number.isFinite(scenario.shockDay)) {
    throw new Error("Scenario shockDay must be finite when present.");
  }
  if (
    scenario.shockDay !== null &&
    (!Number.isSafeInteger(scenario.shockDay) ||
      scenario.shockDay < 1 ||
      scenario.shockDay > durationDays)
  ) {
    throw new Error(
      "Scenario shockDay must be a safe integer between 1 and segment duration.",
    );
  }
  if (scenario.shockPercent !== null && !Number.isFinite(scenario.shockPercent)) {
    throw new Error("Scenario shockPercent must be finite when present.");
  }
  if (scenario.shockPercent !== null && scenario.shockPercent <= -1) {
    throw new Error("Scenario shockPercent must be greater than -1 when present.");
  }
}

function requirePositivePrice(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Initial market prices must be positive finite numbers.");
  }
  return value;
}
