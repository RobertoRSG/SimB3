import type { CatalogAsset } from "../catalog/assetCatalog";
import type { MarketCandle } from "../simulation/marketSegmentTypes";
import { formatCurrency } from "./formatters";

/**
 * View models puros dos widgets de terminal (fita de cotacoes, watchlist,
 * cabecalho de cotacao e livro de ofertas sintetico).
 *
 * O livro, o volume e o spread sao dados SINTETICOS deterministicos derivados
 * do ultimo candle confirmado — nao ha nova regra financeira aqui, apenas
 * visualizacao. Sem Math.random/Date.now: mesma entrada, mesma saida.
 */

export interface TickerRibbonItemViewModel {
  ticker: string;
  price: string;
  changePercent: string;
  positive: boolean;
}

export interface WatchlistRowViewModel extends TickerRibbonItemViewModel {
  volume: string;
}

export interface OrderBookLevelViewModel {
  orders: number;
  quantity: string;
  price: string;
}

export interface AssetQuoteBoardViewModel {
  ticker: string;
  name: string;
  exchange: string;
  price: string;
  changePercent: string;
  positive: boolean;
  dayLow: string;
  dayHigh: string;
  bestBid: string;
  bestAsk: string;
  bids: OrderBookLevelViewModel[];
  asks: OrderBookLevelViewModel[];
  bidDepthPercent: number;
  askDepthPercent: number;
}

const priceFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const percentFormatter = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatPrice(value: number): string {
  return priceFormatter.format(value);
}

function formatSignedPercent(value: number): string {
  const formatted = percentFormatter.format(Math.abs(value));
  return `${value < 0 ? "-" : "+"}${formatted}`;
}

export function formatCompactQuantity(value: number): string {
  if (value >= 1_000_000) {
    const tenths = Math.round((value / 1_000_000) * 10);
    return `${Math.floor(tenths / 10)},${tenths % 10}M`;
  }
  if (value >= 1_000) {
    const tenths = Math.round((value / 1_000) * 10);
    return `${Math.floor(tenths / 10)},${tenths % 10}K`;
  }
  return String(Math.round(value));
}

interface QuoteSnapshot {
  lastClose: number;
  previousClose: number | null;
  dayLow: number;
  dayHigh: number;
  day: number;
}

function getQuoteSnapshot(
  asset: CatalogAsset,
  candles: readonly MarketCandle[],
): QuoteSnapshot {
  const assetCandles = candles
    .filter((item) => item.ticker === asset.ticker)
    .slice()
    .sort((a, b) => a.day - b.day);
  const last = assetCandles[assetCandles.length - 1];
  const previous = assetCandles[assetCandles.length - 2];

  if (!last) {
    return {
      lastClose: asset.syntheticPrice,
      previousClose: null,
      dayLow: asset.syntheticPrice,
      dayHigh: asset.syntheticPrice,
      day: 0,
    };
  }

  return {
    lastClose: last.close,
    previousClose: previous ? previous.close : null,
    dayLow: last.low,
    dayHigh: last.high,
    day: last.day,
  };
}

function getChange(snapshot: QuoteSnapshot): number {
  if (snapshot.previousClose === null || snapshot.previousClose === 0) {
    return 0;
  }
  return snapshot.lastClose / snapshot.previousClose - 1;
}

/** Hash deterministico simples (djb2) para quantidades sinteticas do book. */
function hashString(input: string): number {
  let hash = 5381;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 33) ^ input.charCodeAt(index);
  }
  return Math.abs(hash | 0);
}

export function buildTickerRibbonItems(
  assets: readonly CatalogAsset[],
  candles: readonly MarketCandle[],
): TickerRibbonItemViewModel[] {
  return assets.map((asset) => {
    const snapshot = getQuoteSnapshot(asset, candles);
    const change = getChange(snapshot);

    return {
      ticker: asset.ticker,
      price: formatPrice(snapshot.lastClose),
      changePercent: formatSignedPercent(change),
      positive: change >= 0,
    };
  });
}

export function buildWatchlistRows(
  assets: readonly CatalogAsset[],
  candles: readonly MarketCandle[],
): WatchlistRowViewModel[] {
  return buildTickerRibbonItems(assets, candles).map((item, index) => {
    const asset = assets[index];
    const snapshot = getQuoteSnapshot(asset, candles);
    const syntheticVolume = Math.round(
      snapshot.lastClose * 1000 + (snapshot.dayHigh - snapshot.dayLow) * 100000,
    );

    return {
      ...item,
      volume: formatCompactQuantity(syntheticVolume),
    };
  });
}

function buildBookSide(
  asset: CatalogAsset,
  snapshot: QuoteSnapshot,
  side: "bid" | "ask",
): OrderBookLevelViewModel[] {
  const direction = side === "bid" ? -1 : 1;

  return [1, 2, 3].map((level) => {
    const seed = hashString(`${asset.ticker}:${snapshot.day}:${side}:${level}`);
    const price = snapshot.lastClose + direction * 0.01 * level;

    return {
      orders: (seed % 14) + 1,
      quantity: formatCompactQuantity((seed % 4000) + 500),
      price: formatPrice(price),
    };
  });
}

function sumBookQuantities(
  asset: CatalogAsset,
  snapshot: QuoteSnapshot,
  side: "bid" | "ask",
): number {
  return [1, 2, 3].reduce((total, level) => {
    const seed = hashString(`${asset.ticker}:${snapshot.day}:${side}:${level}`);
    return total + ((seed % 4000) + 500);
  }, 0);
}

export function buildAssetQuoteBoard(
  asset: CatalogAsset,
  candles: readonly MarketCandle[],
): AssetQuoteBoardViewModel {
  const snapshot = getQuoteSnapshot(asset, candles);
  const change = getChange(snapshot);
  const bidTotal = sumBookQuantities(asset, snapshot, "bid");
  const askTotal = sumBookQuantities(asset, snapshot, "ask");
  const bidDepthPercent = Math.round((bidTotal / (bidTotal + askTotal)) * 100);

  return {
    ticker: asset.ticker,
    name: asset.name,
    exchange: "B3 sintetica",
    price: formatCurrency(snapshot.lastClose),
    changePercent: formatSignedPercent(change),
    positive: change >= 0,
    dayLow: formatPrice(snapshot.dayLow),
    dayHigh: formatPrice(snapshot.dayHigh),
    bestBid: formatPrice(snapshot.lastClose - 0.01),
    bestAsk: formatPrice(snapshot.lastClose + 0.01),
    bids: buildBookSide(asset, snapshot, "bid"),
    asks: buildBookSide(asset, snapshot, "ask"),
    bidDepthPercent,
    askDepthPercent: 100 - bidDepthPercent,
  };
}

export interface DayResultViewModel {
  value: string;
  percent: string;
  positive: boolean;
}

/**
 * Resultado do dia: patrimonio atual contra o snapshot do dia anterior.
 * Sem snapshot anterior (dia 0), o dia e neutro por definicao.
 */
export function buildDayResult(
  equityNow: number,
  previousEquity: number | null,
): DayResultViewModel {
  const baseline = previousEquity ?? equityNow;
  const delta = equityNow - baseline;
  const percent = baseline !== 0 ? delta / baseline : 0;

  return {
    value: formatCurrency(delta),
    percent: formatSignedPercent(percent),
    positive: delta >= 0,
  };
}

export interface PerformanceCardViewModel {
  label: string;
  value: string;
  detail?: string;
  tone?: "positive" | "negative";
}

export interface BuildPerformanceCardsInput {
  initialCapital: number;
  equity: number;
  equityHistory: readonly number[];
}

/**
 * Cartoes de leitura rapida da coluna do grafico: Resultado, Rentabilidade e
 * Pior queda (menor patrimonio observado contra o capital inicial, nunca > 0).
 */
export function buildPerformanceCards({
  initialCapital,
  equity,
  equityHistory,
}: BuildPerformanceCardsInput): PerformanceCardViewModel[] {
  const result = equity - initialCapital;
  const returnPercent = initialCapital !== 0 ? result / initialCapital : 0;
  const lowestEquity = Math.min(equity, ...equityHistory);
  const worstDrop = Math.min(0, lowestEquity - initialCapital);
  const worstDropPercent = initialCapital !== 0 ? worstDrop / initialCapital : 0;

  return [
    {
      label: "Resultado",
      value: formatCurrency(result),
      tone: result >= 0 ? "positive" : "negative",
    },
    {
      label: "Rentabilidade",
      value: formatSignedPercent(returnPercent),
    },
    {
      label: "Pior queda",
      value: formatCurrency(worstDrop),
      detail: formatSignedPercent(worstDropPercent),
      ...(worstDrop < 0 ? { tone: "negative" as const } : {}),
    },
  ];
}
