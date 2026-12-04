import { describe, expect, it } from "vitest";
import type { CatalogAsset } from "../catalog/assetCatalog";
import type { MarketCandle } from "../simulation/marketSegmentTypes";
import {
  buildAssetQuoteBoard,
  buildDayResult,
  buildPerformanceCards,
  buildTickerRibbonItems,
  buildWatchlistRows,
  formatCompactQuantity,
} from "./tradingWidgetsViewModel";

const petr: CatalogAsset = {
  ticker: "PETR4",
  name: "PETR4 sintetica",
  class: "stock",
  sector: "Energia",
  syntheticPrice: 32.5,
  volatilityAnnual: 0.32,
  driftAnnual: 0.08,
  riskProfile: "moderate",
};

const vale: CatalogAsset = {
  ticker: "VALE3",
  name: "VALE3 sintetica",
  class: "stock",
  sector: "Mineracao",
  syntheticPrice: 74.0,
  volatilityAnnual: 0.3,
  driftAnnual: 0.07,
  riskProfile: "moderate",
};

function candle(overrides: Partial<MarketCandle> & { ticker: string; day: number }): MarketCandle {
  return {
    id: `${overrides.ticker}-${overrides.day}`,
    segmentId: "seg-1",
    simulationId: "sim-1",
    accountId: "acc-1",
    open: 30,
    high: 31,
    low: 29,
    close: 30.5,
    effectiveVolatilityAnnual: 0.3,
    ...overrides,
  };
}

describe("buildTickerRibbonItems", () => {
  it("derives price and positive change from the two most recent candles", () => {
    const candles = [
      candle({ ticker: "PETR4", day: 1, close: 30.0 }),
      candle({ ticker: "PETR4", day: 2, close: 30.6 }),
    ];

    const [item] = buildTickerRibbonItems([petr], candles);

    expect(item.ticker).toBe("PETR4");
    expect(item.price).toBe("30,60");
    expect(item.changePercent).toBe("+2,00%");
    expect(item.positive).toBe(true);
  });

  it("marks negative change when the last close drops", () => {
    const candles = [
      candle({ ticker: "PETR4", day: 1, close: 30.0 }),
      candle({ ticker: "PETR4", day: 2, close: 29.4 }),
    ];

    const [item] = buildTickerRibbonItems([petr], candles);

    expect(item.changePercent).toBe("-2,00%");
    expect(item.positive).toBe(false);
  });

  it("falls back to the catalog synthetic price without candles", () => {
    const [item] = buildTickerRibbonItems([petr], []);

    expect(item.price).toBe("32,50");
    expect(item.changePercent).toBe("+0,00%");
    expect(item.positive).toBe(true);
  });

  it("keeps one item per catalog asset in catalog order", () => {
    const items = buildTickerRibbonItems([petr, vale], []);

    expect(items.map((item) => item.ticker)).toEqual(["PETR4", "VALE3"]);
  });
});

describe("buildWatchlistRows", () => {
  it("adds a deterministic synthetic volume derived from the candle", () => {
    const candles = [candle({ ticker: "PETR4", day: 2, close: 30.5, high: 31, low: 29 })];

    const [first] = buildWatchlistRows([petr], candles);
    const [second] = buildWatchlistRows([petr], candles);

    expect(first.volume).toBe(second.volume);
    expect(first.volume.length).toBeGreaterThan(0);
  });
});

describe("buildAssetQuoteBoard", () => {
  it("builds quote header data from the latest candle", () => {
    const candles = [
      candle({ ticker: "PETR4", day: 1, close: 30.0 }),
      candle({ ticker: "PETR4", day: 2, open: 30.2, high: 31.4, low: 29.8, close: 30.6 }),
    ];

    const board = buildAssetQuoteBoard(petr, candles);

    expect(board.ticker).toBe("PETR4");
    expect(board.exchange).toBe("B3 sintetica");
    expect(board.price).toBe("R$ 30,60");
    expect(board.changePercent).toBe("+2,00%");
    expect(board.positive).toBe(true);
    expect(board.dayLow).toBe("29,80");
    expect(board.dayHigh).toBe("31,40");
    expect(board.bestBid).toBe("30,59");
    expect(board.bestAsk).toBe("30,61");
  });

  it("builds a deterministic mirrored synthetic book around the close", () => {
    const candles = [candle({ ticker: "PETR4", day: 2, close: 30.6 })];

    const first = buildAssetQuoteBoard(petr, candles);
    const second = buildAssetQuoteBoard(petr, candles);

    expect(first.bids).toHaveLength(3);
    expect(first.asks).toHaveLength(3);
    expect(first.bids.map((level) => level.price)).toEqual(["30,59", "30,58", "30,57"]);
    expect(first.asks.map((level) => level.price)).toEqual(["30,61", "30,62", "30,63"]);
    expect(first.bids).toEqual(second.bids);
    expect(first.asks).toEqual(second.asks);
  });

  it("keeps depth percentages as integers summing 100", () => {
    const candles = [candle({ ticker: "PETR4", day: 2, close: 30.6 })];

    const board = buildAssetQuoteBoard(petr, candles);

    expect(Number.isInteger(board.bidDepthPercent)).toBe(true);
    expect(Number.isInteger(board.askDepthPercent)).toBe(true);
    expect(board.bidDepthPercent + board.askDepthPercent).toBe(100);
  });

  it("falls back to the synthetic catalog price without candles", () => {
    const board = buildAssetQuoteBoard(petr, []);

    expect(board.price).toBe("R$ 32,50");
    expect(board.dayLow).toBe("32,50");
    expect(board.dayHigh).toBe("32,50");
    expect(board.changePercent).toBe("+0,00%");
  });

  it("does not mutate the input candles", () => {
    const candles = [
      candle({ ticker: "PETR4", day: 2, close: 30.6 }),
      candle({ ticker: "PETR4", day: 1, close: 30.0 }),
    ];
    const snapshot = JSON.parse(JSON.stringify(candles));

    buildAssetQuoteBoard(petr, candles);

    expect(candles).toEqual(snapshot);
  });
});

describe("formatCompactQuantity", () => {
  it("formats thousands and millions with pt-BR decimal comma", () => {
    expect(formatCompactQuantity(950)).toBe("950");
    expect(formatCompactQuantity(1500)).toBe("1,5K");
    expect(formatCompactQuantity(674200000)).toBe("674,2M");
  });
});

describe("buildDayResult", () => {
  it("compares current equity against the previous day's snapshot", () => {
    const result = buildDayResult(10250, 10000);

    expect(result.value).toBe("R$ 250,00");
    expect(result.percent).toBe("+2,50%");
    expect(result.positive).toBe(true);
  });

  it("shows a negative day with signed formatting", () => {
    const result = buildDayResult(9800, 10000);

    expect(result.value).toBe("-R$ 200,00");
    expect(result.percent).toBe("-2,00%");
    expect(result.positive).toBe(false);
  });

  it("is neutral when there is no previous snapshot", () => {
    const result = buildDayResult(10000, null);

    expect(result.value).toBe("R$ 0,00");
    expect(result.percent).toBe("+0,00%");
    expect(result.positive).toBe(true);
  });
});

describe("buildPerformanceCards", () => {
  it("builds result, return and worst-drop cards from account numbers", () => {
    const cards = buildPerformanceCards({
      initialCapital: 10000,
      equity: 10425,
      equityHistory: [10000, 9580, 10100, 10425],
    });

    expect(cards).toHaveLength(3);
    expect(cards[0]).toMatchObject({ label: "Resultado", value: "R$ 425,00", tone: "positive" });
    expect(cards[1]).toMatchObject({ label: "Rentabilidade", value: "+4,25%" });
    expect(cards[2]).toMatchObject({ label: "Pior queda", value: "-R$ 420,00", tone: "negative" });
    expect(cards[2].detail).toBe("-4,20%");
  });

  it("keeps the worst drop at zero when equity never fell below the initial capital", () => {
    const cards = buildPerformanceCards({
      initialCapital: 10000,
      equity: 10100,
      equityHistory: [10000, 10050, 10100],
    });

    expect(cards[2]).toMatchObject({ value: "R$ 0,00", detail: "+0,00%" });
    expect(cards[2].tone).toBeUndefined();
  });
});
