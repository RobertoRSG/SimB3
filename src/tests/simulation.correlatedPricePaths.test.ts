import { describe, expect, it } from "vitest";
import { generateCorrelatedPricePath } from "../simulation/correlatedPricePaths";
import {
  createSeededRandom,
  deriveStableSeed,
  nextStandardNormal,
} from "../simulation/ohlcGenerator";

const assets = [
  { ticker: "VALE3", initialPrice: 62, driftAnnual: 0.05, volatilityAnnual: 0.34 },
  { ticker: "PETR4", initialPrice: 32, driftAnnual: 0.06, volatilityAnnual: 0.32 },
];

describe("correlated price paths", () => {
  it("is deterministic and independent from input order", () => {
    const first = generateCorrelatedPricePath({ assets, durationDays: 30, seed: 77 });
    const reordered = generateCorrelatedPricePath({
      assets: [...assets].reverse(),
      durationDays: 30,
      seed: 77,
    });

    expect(first).toEqual(reordered);
    expect(first.tickers).toEqual(["PETR4", "VALE3"]);
    expect(first.pricesByTicker.PETR4).toHaveLength(31);
    expect(first.pricesByTicker.PETR4[0]).toBe(32);
  });

  it("changes the path when the seed changes", () => {
    expect(generateCorrelatedPricePath({ assets, durationDays: 5, seed: 1 })).not.toEqual(
      generateCorrelatedPricePath({ assets, durationDays: 5, seed: 2 }),
    );
  });

  it("freezes the common and idiosyncratic shock weights", () => {
    const result = generateCorrelatedPricePath({
      assets: [assets[1]],
      durationDays: 1,
      seed: 77,
    });

    expect(result.pricesByTicker.PETR4[1]).toBeCloseTo(31.78089731064519, 12);
  });

  it("shares the same daily common shock across tickers with the 0.65 formula", () => {
    const seed = 77;
    const result = generateCorrelatedPricePath({ assets, durationDays: 1, seed });
    const commonShock = nextStandardNormal(
      createSeededRandom(deriveStableSeed(seed, "MONTE_CARLO", 0, "1")),
    );
    const ownWeight = Math.sqrt(1 - 0.65 ** 2);
    const recoveredCommonShocks = assets.map((asset) => {
      const ownShock = nextStandardNormal(
        createSeededRandom(deriveStableSeed(seed, asset.ticker, 0, "1")),
      );
      const diffusion = asset.volatilityAnnual / Math.sqrt(365);
      const impliedShock =
        (Math.log(result.pricesByTicker[asset.ticker][1] / asset.initialPrice) -
          asset.driftAnnual / 365 +
          0.5 * diffusion ** 2) /
        diffusion;
      return (impliedShock - ownWeight * ownShock) / 0.65;
    });

    expect(result.pricesByTicker).toMatchObject({
      PETR4: [32, 31.78089731064519],
      VALE3: [62, 61.59590828844195],
    });
    expect(recoveredCommonShocks[0]).toBeCloseTo(commonShock, 12);
    expect(recoveredCommonShocks[1]).toBeCloseTo(commonShock, 12);
    expect(recoveredCommonShocks[0]).toBeCloseTo(recoveredCommonShocks[1], 12);
  });

  it("returns a positive duration plus one series for every asset", () => {
    const result = generateCorrelatedPricePath({ assets, durationDays: 12, seed: 91 });

    for (const ticker of result.tickers) {
      expect(result.pricesByTicker[ticker]).toHaveLength(13);
      expect(result.pricesByTicker[ticker].every((price) => price > 0)).toBe(true);
    }
  });

  it("sorts accepted Unicode tickers by code order independently from input order", () => {
    const unicodeAssets = [
      { ...assets[0], ticker: "ÄBC3" },
      { ...assets[1], ticker: "ZETA3" },
    ];

    const first = generateCorrelatedPricePath({ assets: unicodeAssets, durationDays: 1, seed: 3 });
    const reordered = generateCorrelatedPricePath({
      assets: [...unicodeAssets].reverse(),
      durationDays: 1,
      seed: 3,
    });

    expect(first).toEqual(reordered);
    expect(first.tickers).toEqual(["ZETA3", "ÄBC3"]);
  });

  it("rejects canonically equivalent Unicode tickers as duplicates", () => {
    expect(() =>
      generateCorrelatedPricePath({
        assets: [
          { ...assets[0], ticker: "ÁBC3" },
          { ...assets[1], ticker: "A\u0301BC3" },
        ],
        durationDays: 1,
        seed: 1,
      }),
    ).toThrow("unique");
  });

  it("keeps zero-volatility assets on the deterministic drift path", () => {
    const result = generateCorrelatedPricePath({
      assets: [
        { ticker: "CASH3", initialPrice: 100, driftAnnual: 0.365, volatilityAnnual: 0 },
      ],
      durationDays: 1,
      seed: 1,
    });

    expect(result.pricesByTicker.CASH3[1]).toBeCloseTo(100 * Math.exp(0.365 / 365), 10);
  });

  it.each([
    [{ assets: [], durationDays: 1, seed: 1 }, "at least one"],
    [{ assets, durationDays: 0, seed: 1 }, "duration"],
    [{ assets, durationDays: 1.5, seed: 1 }, "duration"],
    [{ assets, durationDays: 1, seed: Number.NaN }, "seed"],
    [{ assets, durationDays: 1, seed: 1.5 }, "seed"],
    [
      { assets: [{ ...assets[0], ticker: "   " }], durationDays: 1, seed: 1 },
      "ticker",
    ],
    [
      { assets: [{ ...assets[0], initialPrice: 0 }], durationDays: 1, seed: 1 },
      "Initial price",
    ],
    [
      {
        assets: [{ ...assets[0], initialPrice: Number.POSITIVE_INFINITY }],
        durationDays: 1,
        seed: 1,
      },
      "Initial price",
    ],
    [
      { assets: [{ ...assets[0], driftAnnual: Number.NaN }], durationDays: 1, seed: 1 },
      "drift",
    ],
    [
      { assets: [{ ...assets[0], volatilityAnnual: -0.01 }], durationDays: 1, seed: 1 },
      "volatility",
    ],
    [
      {
        assets: [{ ...assets[0], volatilityAnnual: Number.POSITIVE_INFINITY }],
        durationDays: 1,
        seed: 1,
      },
      "volatility",
    ],
    [
      { assets: [assets[0], { ...assets[0], ticker: " vale3 " }], durationDays: 1, seed: 1 },
      "unique",
    ],
  ])("rejects invalid input", (input, message) => {
    expect(() => generateCorrelatedPricePath(input)).toThrow(message);
  });
});
