import type {
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedPosition,
  TimelineEvent,
  TimelineEventKind,
} from "../account/accountTypes";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import { buildSyntheticTradingDate } from "../simulation/syntheticTradingCalendar";
import type { OptionContract } from "../options/optionTypes";
import { formatCurrency } from "./formatters";
import {
  CHART_CALL_BLUE,
  CHART_MARKER_BUY,
  CHART_MARKER_EXERCISE_FILL,
  CHART_MARKER_EXERCISE_RING,
  CHART_MARKER_EXPIRED_RING,
  CHART_MARKER_NEUTRAL_FILL,
  CHART_MARKER_NEUTRAL_RING,
  CHART_MARKER_SELL,
  CHART_PUT_ORANGE,
} from "./chartTheme";

export type MarkerShape = "triangle" | "triangle-down" | "diamond" | "circle" | "pin";
export type MarkerAnchor = "low" | "high";

export interface OperationalMarkerViewModel {
  id: string;
  day: number;
  shape: MarkerShape;
  fill: string;
  ring: string | null;
  anchor: MarkerAnchor;
  label: string;
  tooltip: string;
  kind: TimelineEventKind;
}

export interface OptionOverlayViewModel {
  strikes: Array<{ id: string; value: number; label: string; color: string }>;
  expirations: Array<{ day: number; label: string }>;
}

export interface OperationalMarketViewModel {
  selectedTicker: string;
  selectedDay: number;
  currentDay: number;
  isHistorical: boolean;
  availableTickers: string[];
  candles: Array<{
    day: number;
    ohlc: [number, number, number, number];
    volatilityAnnual: number;
    tradingDate?: string;
  }>;
  equity: Array<{ day: number; value: number }>;
  result: Array<{ day: number; value: number }>;
  markers: OperationalMarkerViewModel[];
  selectedCandle: MarketCandle | null;
  selectedTradingDate?: string;
  optionOverlays: OptionOverlayViewModel;
}

export interface BuildOperationalMarketViewModelInput {
  account: SimulatedAccount;
  segments: MarketSegment[];
  candles: MarketCandle[];
  snapshots: DailyAccountSnapshot[];
  events: TimelineEvent[];
  selectedTicker: string;
  selectedDay: number;
  catalogTickers?: readonly string[];
  optionContracts?: OptionContract[];
  simulationCreatedAt?: string;
}

const VISUAL_MARKER_KINDS = new Set<TimelineEventKind>([
  "order_executed",
  "limit_order_filled",
  "checkpoint_created",
  "scenario_changed",
  "historical_resumed",
  "option_exercised",
  "option_expired",
]);

export function buildOperationalMarketViewModel({
  account,
  segments,
  candles,
  snapshots,
  events,
  selectedTicker,
  selectedDay,
  catalogTickers = [],
  optionContracts = [],
  simulationCreatedAt = account.createdAt,
}: BuildOperationalMarketViewModelInput): OperationalMarketViewModel {
  const contractsById = new Map(optionContracts.map((contract) => [contract.id, contract]));
  const clampedSelectedDay = clampSelectedDay(selectedDay, account.currentDay);
  const confirmedCandles = collectConfirmedCandles(account, segments, candles);
  const availableTickers = mergeTickerLists(
    catalogTickers,
    confirmedCandles.map((candle) => candle.ticker),
  );
  const effectiveSelectedTicker = availableTickers.includes(selectedTicker)
    ? selectedTicker
    : availableTickers[0] || "";
  const selectedTickerCandles = confirmedCandles
    .filter((candle) => candle.ticker === effectiveSelectedTicker)
    .sort((first, second) => first.day - second.day || first.id.localeCompare(second.id));
  const selectedCandle =
    selectedTickerCandles.find((candle) => candle.day === clampedSelectedDay) ?? null;
  const sortedSnapshots = sortAccountSnapshots(account, snapshots);

  return {
    selectedTicker: effectiveSelectedTicker,
    selectedDay: clampedSelectedDay,
    currentDay: account.currentDay,
    isHistorical: clampedSelectedDay < account.currentDay,
    availableTickers,
    candles: selectedTickerCandles.map((candle) => ({
      day: candle.day,
      ohlc: [candle.open, candle.close, candle.low, candle.high],
      volatilityAnnual: candle.effectiveVolatilityAnnual,
      tradingDate: buildSyntheticTradingDate(simulationCreatedAt, candle.day),
    })),
    equity: sortedSnapshots.map((snapshot) => ({
      day: snapshot.day,
      value: snapshot.equity,
    })),
    result: sortedSnapshots.map((snapshot) => ({
      day: snapshot.day,
      value: snapshot.absoluteResult,
    })),
    markers: events
      .filter(
        (event) =>
          event.accountId === account.id &&
          event.simulationId === account.simulationId &&
          event.day <= account.currentDay &&
          VISUAL_MARKER_KINDS.has(event.kind) &&
          isMarkerVisibleForTicker(event, effectiveSelectedTicker),
      )
      .sort((first, second) => first.day - second.day || first.createdAt.localeCompare(second.createdAt))
      .map((event) => buildTimelineEventMarker(event, contractsById)),
    selectedCandle: selectedCandle ? { ...selectedCandle } : null,
    selectedTradingDate: buildSyntheticTradingDate(simulationCreatedAt, clampedSelectedDay),
    optionOverlays: buildOptionOverlays(account, effectiveSelectedTicker),
  };
}

function readString(metadata: TimelineEvent["metadata"], key: string): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function readNumber(metadata: TimelineEvent["metadata"], key: string): number | null {
  const value = metadata[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Ticker do grafico em que o evento deve aparecer; null = aparece em qualquer ativo. */
function markerTicker(event: TimelineEvent): string | null {
  return readString(event.metadata, "underlyingTicker") ?? readString(event.metadata, "ticker");
}

function isMarkerVisibleForTicker(event: TimelineEvent, selectedTicker: string): boolean {
  const ticker = markerTicker(event);
  return ticker === null || ticker === selectedTicker;
}

function resolveOptionType(
  event: TimelineEvent,
  contractsById: Map<string, OptionContract>,
): "call" | "put" | null {
  const declared = readString(event.metadata, "optionType");
  if (declared === "call" || declared === "put") return declared;
  const contractId = readString(event.metadata, "optionContractId");
  return contractId ? contractsById.get(contractId)?.type ?? null : null;
}

function optionCode(event: TimelineEvent, contractsById: Map<string, OptionContract>): string {
  const contractId = readString(event.metadata, "optionContractId");
  if (!contractId) return "opção";
  return contractsById.get(contractId)?.code ?? "opção";
}

export function buildTimelineEventMarker(
  event: TimelineEvent,
  contractsById: Map<string, OptionContract>,
): OperationalMarkerViewModel {
  if (event.kind === "option_exercised") {
    const code = optionCode(event, contractsById);
    return {
      id: event.id,
      day: event.day,
      shape: "diamond",
      fill: CHART_MARKER_EXERCISE_FILL,
      ring: CHART_MARKER_EXERCISE_RING,
      anchor: "high",
      label: "Exercício",
      tooltip: `Dia ${event.day} — Exercício de ${code} com entrega do ativo.`,
      kind: event.kind,
    };
  }

  if (event.kind === "option_expired") {
    const code = optionCode(event, contractsById);
    return {
      id: event.id,
      day: event.day,
      shape: "circle",
      fill: "transparent",
      ring: CHART_MARKER_EXPIRED_RING,
      anchor: "high",
      label: "Virou po",
      tooltip: `Dia ${event.day} — ${code} expirou sem valor.`,
      kind: event.kind,
    };
  }

  if (event.kind === "order_executed" || event.kind === "limit_order_filled") {
    const side = readString(event.metadata, "side");
    const optionContractId = readString(event.metadata, "optionContractId");
    const isBuy = side === "buy";
    const isSell = side === "sell";

    if (optionContractId && (isBuy || isSell)) {
      const optionType = resolveOptionType(event, contractsById);
      const code = optionCode(event, contractsById);
      const quantity = readNumber(event.metadata, "quantity") ?? 0;
      const price = readNumber(event.metadata, "price") ?? 0;
      const sideLabel = isBuy ? "Compra" : "Venda";
      const typeLabel = optionType === "put" ? "put" : optionType === "call" ? "call" : "opção";
      const ring =
        optionType === "put" ? CHART_PUT_ORANGE : optionType === "call" ? CHART_CALL_BLUE : null;
      return {
        id: event.id,
        day: event.day,
        shape: "diamond",
        fill: isBuy ? CHART_MARKER_BUY : CHART_MARKER_SELL,
        ring,
        anchor: isBuy ? "low" : "high",
        label: `${sideLabel} de ${typeLabel}`,
        tooltip: `Dia ${event.day} — ${sideLabel} de ${quantity} ${code} a ${formatCurrency(price)}.`,
        kind: event.kind,
      };
    }

    if (!optionContractId && (isBuy || isSell)) {
      const ticker = readString(event.metadata, "ticker") ?? "";
      const quantity = readNumber(event.metadata, "quantity") ?? 0;
      const price = readNumber(event.metadata, "price") ?? 0;
      const sideLabel = isBuy ? "Compra" : "Venda";
      return {
        id: event.id,
        day: event.day,
        shape: isBuy ? "triangle" : "triangle-down",
        fill: isBuy ? CHART_MARKER_BUY : CHART_MARKER_SELL,
        ring: null,
        anchor: isBuy ? "low" : "high",
        label: isBuy ? "Compra de ação" : "Venda de ação",
        tooltip: `Dia ${event.day} — ${sideLabel} de ${quantity} ${ticker} a ${formatCurrency(price)}.`,
        kind: event.kind,
      };
    }
  }

  return {
    id: event.id,
    day: event.day,
    shape: "pin",
    fill: CHART_MARKER_NEUTRAL_FILL,
    ring: CHART_MARKER_NEUTRAL_RING,
    anchor: "high",
    label: event.label,
    tooltip: `Dia ${event.day} — ${event.label}.`,
    kind: event.kind,
  };
}

function isOpenOptionOfSelectedTicker(
  position: SimulatedPosition,
  account: SimulatedAccount,
  selectedTicker: string,
): boolean {
  return (
    (position.assetClass === "call" || position.assetClass === "put") &&
    position.quantity !== 0 &&
    position.underlyingTicker === selectedTicker &&
    position.strike !== null &&
    position.expirationDay !== null &&
    position.expirationDay >= account.currentDay
  );
}

function buildOptionOverlays(
  account: SimulatedAccount,
  selectedTicker: string,
): OptionOverlayViewModel {
  const openOptionPositions = account.positions.filter((position) =>
    isOpenOptionOfSelectedTicker(position, account, selectedTicker),
  );

  const strikes = openOptionPositions
    .map((position) => ({
      id: position.id,
      value: position.strike as number,
      label: `${position.ticker} · ${formatCurrency(position.strike as number)}`,
      color: position.assetClass === "call" ? CHART_CALL_BLUE : CHART_PUT_ORANGE,
    }))
    .sort((first, second) => first.value - second.value || first.id.localeCompare(second.id));

  const expirations = [
    ...new Set(openOptionPositions.map((position) => position.expirationDay as number)),
  ]
    .sort((first, second) => first - second)
    .map((day) => ({ day, label: `Venc. dia ${day}` }));

  return { strikes, expirations };
}

function mergeTickerLists(
  catalogTickers: readonly string[],
  confirmedTickers: readonly string[],
): string[] {
  return [...new Set([...normalizeTickerList(catalogTickers), ...normalizeTickerList(confirmedTickers)])].sort(
    (first, second) => first.localeCompare(second),
  );
}

function normalizeTickerList(tickers: readonly string[]): string[] {
  return tickers
    .map((ticker) => ticker.trim().toUpperCase())
    .filter((ticker) => ticker.length > 0);
}

export function collectConfirmedCandles(
  account: SimulatedAccount,
  segments: MarketSegment[],
  candles: MarketCandle[],
): MarketCandle[] {
  const segmentById = new Map(
    segments
      .filter(
        (segment) =>
          segment.accountId === account.id && segment.simulationId === account.simulationId,
      )
      .map((segment) => [segment.id, segment]),
  );

  const deduplicatedCandles = new Map<string, MarketCandle>();

  candles
    .filter((candle) => {
      const segment = segmentById.get(candle.segmentId);
      return (
        segment !== undefined &&
        candle.accountId === account.id &&
        candle.simulationId === account.simulationId &&
        candle.day <= segment.revealedThroughDay &&
        candle.day <= account.currentDay
      );
    })
    .forEach((candle) => {
      const existingCandle = deduplicatedCandles.get(candleKey(candle));
      if (!existingCandle || shouldReplaceCandle(candle, existingCandle, segmentById)) {
        deduplicatedCandles.set(candleKey(candle), { ...candle });
      }
    });

  return [...deduplicatedCandles.values()]
    .sort(
      (first, second) =>
        first.day - second.day ||
        first.ticker.localeCompare(second.ticker) ||
        first.id.localeCompare(second.id),
    );
}

function candleKey(candle: MarketCandle): string {
  return `${candle.ticker}:${candle.day}`;
}

function shouldReplaceCandle(
  candidate: MarketCandle,
  existing: MarketCandle,
  segmentById: Map<string, MarketSegment>,
): boolean {
  const candidateSegment = segmentById.get(candidate.segmentId);
  const existingSegment = segmentById.get(existing.segmentId);
  if (!candidateSegment || !existingSegment) return false;

  if (candidateSegment.startDay !== existingSegment.startDay) {
    return candidateSegment.startDay > existingSegment.startDay;
  }

  const updatedAtComparison = candidateSegment.updatedAt.localeCompare(existingSegment.updatedAt);
  if (updatedAtComparison !== 0) return updatedAtComparison > 0;

  return candidateSegment.id.localeCompare(existingSegment.id) > 0;
}

function sortAccountSnapshots(
  account: SimulatedAccount,
  snapshots: DailyAccountSnapshot[],
): DailyAccountSnapshot[] {
  return snapshots
    .filter(
      (snapshot) =>
        snapshot.accountId === account.id &&
        snapshot.simulationId === account.simulationId &&
        snapshot.day <= account.currentDay,
    )
    .sort((first, second) => first.day - second.day || first.createdAt.localeCompare(second.createdAt));
}

function clampSelectedDay(selectedDay: number, currentDay: number): number {
  if (!Number.isFinite(selectedDay)) return 0;
  return Math.min(Math.max(Math.trunc(selectedDay), 0), currentDay);
}

/**
 * Restringe o view model do grafico aos ultimos `dayCount` dias confirmados
 * (janela dos pills 30d/90d/180d/Tudo do chrome do grafico). Puro e imutavel;
 * `"all"` devolve uma copia equivalente sem filtro.
 */
export function limitOperationalMarketViewModelToRecentDays(
  viewModel: OperationalMarketViewModel,
  dayCount: number | "all",
): OperationalMarketViewModel {
  if (dayCount === "all") {
    return {
      ...viewModel,
      candles: [...viewModel.candles],
      equity: [...viewModel.equity],
      result: [...viewModel.result],
      markers: [...viewModel.markers],
      optionOverlays: viewModel.optionOverlays,
    };
  }

  const knownDays = [
    ...viewModel.candles.map((candle) => candle.day),
    ...viewModel.equity.map((point) => point.day),
    ...viewModel.result.map((point) => point.day),
  ];
  const maxDay = knownDays.length > 0 ? Math.max(...knownDays) : viewModel.currentDay;
  const firstVisibleDay = maxDay - dayCount + 1;

  return {
    ...viewModel,
    candles: viewModel.candles.filter((candle) => candle.day >= firstVisibleDay),
    equity: viewModel.equity.filter((point) => point.day >= firstVisibleDay),
    result: viewModel.result.filter((point) => point.day >= firstVisibleDay),
    markers: viewModel.markers.filter((marker) => marker.day >= firstVisibleDay),
    optionOverlays: viewModel.optionOverlays,
  };
}
