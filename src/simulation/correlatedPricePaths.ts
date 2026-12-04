import {
  createSeededRandom,
  deriveStableSeed,
  nextStandardNormal,
} from "./ohlcGenerator";

const COMMON_FACTOR = 0.65;
const DAYS_PER_YEAR = 365;
const MIN_PRICE = 0.01;

export interface CorrelatedPathAsset {
  ticker: string;
  initialPrice: number;
  driftAnnual: number;
  volatilityAnnual: number;
}

export interface CorrelatedPricePathInput {
  assets: readonly CorrelatedPathAsset[];
  durationDays: number;
  seed: number;
}

export interface CorrelatedPricePath {
  tickers: string[];
  pricesByTicker: Record<string, number[]>;
}

export function generateCorrelatedPricePath(
  input: CorrelatedPricePathInput,
): CorrelatedPricePath {
  const assets = validateAndSort(input);
  const commonRandom = createSeededRandom(
    deriveStableSeed(input.seed, "MONTE_CARLO", 0, "1"),
  );
  const ownRandom = new Map(
    assets.map((asset) => [
      asset.ticker,
      createSeededRandom(deriveStableSeed(input.seed, asset.ticker, 0, "1")),
    ]),
  );
  const pricesByTicker = Object.fromEntries(
    assets.map((asset) => [asset.ticker, [asset.initialPrice]]),
  ) as Record<string, number[]>;

  for (let day = 1; day <= input.durationDays; day += 1) {
    const commonShock = nextStandardNormal(commonRandom);

    for (const asset of assets) {
      const random = ownRandom.get(asset.ticker);
      if (!random) {
        throw new Error(`Missing random stream for ${asset.ticker}.`);
      }

      const ownShock = nextStandardNormal(random);
      const shock =
        COMMON_FACTOR * commonShock + Math.sqrt(1 - COMMON_FACTOR ** 2) * ownShock;
      const previous = pricesByTicker[asset.ticker][day - 1];
      const diffusion = asset.volatilityAnnual / Math.sqrt(DAYS_PER_YEAR);
      const next =
        previous *
        Math.exp(
          asset.driftAnnual / DAYS_PER_YEAR -
            0.5 * diffusion ** 2 +
            diffusion * shock,
        );

      if (!Number.isFinite(next)) {
        throw new Error(`Non-finite price for ${asset.ticker}.`);
      }

      pricesByTicker[asset.ticker].push(Math.max(MIN_PRICE, next));
    }
  }

  return {
    tickers: assets.map((asset) => asset.ticker),
    pricesByTicker,
  };
}

function validateAndSort(input: CorrelatedPricePathInput): CorrelatedPathAsset[] {
  if (!Array.isArray(input.assets) || input.assets.length === 0) {
    throw new Error("Correlated path requires at least one asset.");
  }
  if (!Number.isInteger(input.durationDays) || input.durationDays <= 0) {
    throw new Error("Correlated path duration must be a positive integer.");
  }
  if (!Number.isFinite(input.seed) || !Number.isInteger(input.seed)) {
    throw new Error("Correlated path seed must be a finite integer.");
  }

  const normalized = input.assets.map((asset) => {
    const ticker = asset.ticker.trim().toUpperCase().normalize("NFC");
    if (!ticker) {
      throw new Error("Asset ticker must not be empty.");
    }
    if (!Number.isFinite(asset.initialPrice) || asset.initialPrice <= 0) {
      throw new Error(`Initial price for ${ticker} must be positive and finite.`);
    }
    if (!Number.isFinite(asset.driftAnnual)) {
      throw new Error(`Annual drift for ${ticker} must be finite.`);
    }
    if (!Number.isFinite(asset.volatilityAnnual) || asset.volatilityAnnual < 0) {
      throw new Error(`Annual volatility for ${ticker} must be non-negative and finite.`);
    }

    return { ...asset, ticker };
  });

  if (new Set(normalized.map((asset) => asset.ticker)).size !== normalized.length) {
    throw new Error("Asset tickers must be unique.");
  }

  return normalized.sort((left, right) => {
    if (left.ticker < right.ticker) return -1;
    if (left.ticker > right.ticker) return 1;
    return 0;
  });
}
