import type { SimulatedAccount, TimelineEvent } from "../account/accountTypes";
import { buildTimelineAnalytics } from "../account/timelineAnalytics";
import type { OptionContract } from "../options/optionTypes";
import { formatCurrency } from "./formatters";
import {
  buildTimelineEventMarker,
  type OperationalMarkerViewModel,
} from "./operationalMarketViewModel";

export type HistoryCategory = "trades" | "options" | "limitOrders" | "process";
export type HistoryTone = "pos" | "neg" | "neutral";

export interface SimulationHistoryEventViewModel {
  id: string;
  category: HistoryCategory;
  label: string;
  detail: string;
  glyph: Pick<OperationalMarkerViewModel, "shape" | "fill" | "ring">;
  instrument: string | null;
  quantityPrice: string | null;
  cashImpact: { text: string; tone: HistoryTone };
  realized: { text: string; tone: HistoryTone } | null;
  badge: string | null;
  details: Array<{ label: string; value: string }>;
}

export interface SimulationHistoryDayGroup {
  day: number;
  dayLabel: string;
  equityLabel: string | null;
  variationLabel: string | null;
  variationTone: HistoryTone;
  events: SimulationHistoryEventViewModel[];
}

export interface SimulationHistoryHighlightCard {
  label: string;
  value: string;
  detail: string | null;
  tone: HistoryTone;
}

export interface SimulationHistoryInstrumentRow {
  code: string;
  boughtLabel: string;
  soldLabel: string;
  averagePriceLabel: string;
  positionLabel: string;
  realizedLabel: string;
  realizedTone: HistoryTone;
}

export interface SimulationHistoryViewModel {
  hasAccount: boolean;
  dayRangeLabel: string;
  highlights: SimulationHistoryHighlightCard[];
  instruments: SimulationHistoryInstrumentRow[];
  tickerOptions: string[];
  days: SimulationHistoryDayGroup[];
}

const LIMIT_LIFECYCLE_KINDS = new Set<TimelineEvent["kind"]>([
  "limit_order_created",
  "limit_order_cancelled",
  "limit_order_discarded",
]);

const METADATA_LABELS: Array<{ key: string; label: string; format: "currency" | "day" | "raw" }> = [
  { key: "ticker", label: "Ativo", format: "raw" },
  { key: "underlyingTicker", label: "Ativo-base", format: "raw" },
  { key: "side", label: "Lado", format: "raw" },
  { key: "quantity", label: "Quantidade", format: "raw" },
  { key: "price", label: "Preco", format: "currency" },
  { key: "grossValue", label: "Valor bruto", format: "currency" },
  { key: "limitPrice", label: "Preco limite", format: "currency" },
  { key: "strike", label: "Strike", format: "currency" },
  { key: "expirationDay", label: "Vencimento", format: "day" },
  { key: "optionType", label: "Tipo", format: "raw" },
  { key: "signedQuantity", label: "Posicao no vencimento", format: "raw" },
  { key: "underlyingDelta", label: "Entrega fisica", format: "raw" },
  { key: "exercised", label: "Exercida", format: "raw" },
  { key: "days", label: "Dias avancados", format: "raw" },
  { key: "resumedDay", label: "Retomado no dia", format: "day" },
  { key: "discardedAfterDay", label: "Futuro descartado apos", format: "day" },
  { key: "initialCapital", label: "Capital inicial", format: "currency" },
  { key: "durationDays", label: "Duracao (dias)", format: "raw" },
  { key: "scenarioKind", label: "Cenario", format: "raw" },
  { key: "seed", label: "Seed", format: "raw" },
  { key: "segmentId", label: "Segmento", format: "raw" },
  { key: "pendingOrderId", label: "Ordem", format: "raw" },
  { key: "candleId", label: "Candle", format: "raw" },
  { key: "optionContractId", label: "Contrato", format: "raw" },
];

export function buildSimulationHistoryViewModel({
  account,
  events,
  contracts,
}: {
  account: SimulatedAccount | null;
  events: TimelineEvent[];
  contracts: OptionContract[];
}): SimulationHistoryViewModel {
  if (!account) {
    return {
      hasAccount: false,
      dayRangeLabel: "",
      highlights: [],
      instruments: [],
      tickerOptions: [],
      days: [],
    };
  }

  const accountEvents = [...events]
    .filter((event) => event.accountId === account.id)
    .sort((first, second) => first.day - second.day || first.createdAt.localeCompare(second.createdAt));
  const contractsById = new Map(contracts.map((contract) => [contract.id, contract]));
  const analytics = buildTimelineAnalytics({
    events: accountEvents,
    contracts,
    positions: account.positions,
  });

  const days: SimulationHistoryDayGroup[] = [];
  const equityByDay = new Map<number, number>();
  for (const event of accountEvents) {
    let group = days[days.length - 1];
    if (!group || group.day !== event.day) {
      group = {
        day: event.day,
        dayLabel: `Dia ${event.day}`,
        equityLabel: null,
        variationLabel: null,
        variationTone: "neutral",
        events: [],
      };
      days.push(group);
    }
    if (event.portfolioValueAfter !== null) {
      equityByDay.set(event.day, event.portfolioValueAfter);
    }
    group.events.push(buildEventRow(event, contractsById, analytics.realizedByEvent[event.id] ?? null));
  }
  let previousEquity: number | null = null;
  for (const group of days) {
    const equity = equityByDay.get(group.day);
    if (equity !== null && equity !== undefined) {
      group.equityLabel = formatCurrency(equity);
      if (previousEquity !== null) {
        const delta = equity - previousEquity;
        group.variationLabel = signedCurrency(delta);
        group.variationTone = toneOf(delta);
      }
      previousEquity = equity;
    }
  }

  const tickerOptions = [...new Set(
    days.flatMap((group) => group.events.map((event) => event.instrument)).filter(
      (instrument): instrument is string => instrument !== null,
    ),
  )].sort((first, second) => first.localeCompare(second));

  return {
    hasAccount: true,
    dayRangeLabel: `Dia 0 - Dia ${account.currentDay}`,
    highlights: buildHighlightCards(analytics),
    instruments: analytics.instruments.map((item) => ({
      code: item.displayCode,
      boughtLabel: `${item.boughtQuantity} · ${formatCurrency(item.boughtValue)}`,
      soldLabel: `${item.soldQuantity} · ${formatCurrency(item.soldValue)}`,
      averagePriceLabel: item.currentAveragePrice === null ? "-" : formatCurrency(item.currentAveragePrice),
      positionLabel: String(item.currentQuantity),
      realizedLabel: signedCurrency(item.realizedResult),
      realizedTone: toneOf(item.realizedResult),
    })),
    tickerOptions,
    days,
  };
}

export function categorizeTimelineEvent(event: TimelineEvent): HistoryCategory {
  if (event.kind === "option_exercised" || event.kind === "option_expired") return "options";
  const isExecution = event.kind === "order_executed" || event.kind === "limit_order_filled";
  if (isExecution && typeof event.metadata.optionContractId === "string" && event.metadata.optionContractId.length > 0) return "options";
  if (LIMIT_LIFECYCLE_KINDS.has(event.kind)) return "limitOrders";
  if (isExecution) return "trades";
  return "process";
}

function buildEventRow(
  event: TimelineEvent,
  contractsById: Map<string, OptionContract>,
  realizedValue: number | null,
): SimulationHistoryEventViewModel {
  const marker = buildTimelineEventMarker(event, contractsById);
  const category = categorizeTimelineEvent(event);
  const quantity = readNumber(event.metadata, "quantity");
  const price = readNumber(event.metadata, "price");
  const optionContractId = readString(event.metadata, "optionContractId");
  const instrument =
    optionContractId !== null
      ? contractsById.get(optionContractId)?.code ?? optionContractId
      : readString(event.metadata, "ticker");

  return {
    id: event.id,
    category,
    label: event.label,
    detail: event.detail,
    glyph: { shape: marker.shape, fill: marker.fill, ring: marker.ring },
    instrument,
    quantityPrice:
      quantity !== null && price !== null ? `${quantity} x ${formatCurrency(price)}` : null,
    cashImpact: { text: signedCurrency(event.cashImpact), tone: toneOf(event.cashImpact) },
    realized:
      realizedValue === null
        ? null
        : { text: signedCurrency(realizedValue), tone: toneOf(realizedValue) },
    badge: event.kind === "limit_order_filled" ? "limitada" : null,
    details: buildEventDetails(event),
  };
}

function buildEventDetails(event: TimelineEvent): Array<{ label: string; value: string }> {
  const details: Array<{ label: string; value: string }> = [];
  const consumed = new Set<string>();
  for (const entry of METADATA_LABELS) {
    const value = event.metadata[entry.key];
    if (value === undefined || value === null) continue;
    consumed.add(entry.key);
    details.push({ label: entry.label, value: formatMetadataValue(value, entry.format) });
  }
  for (const [key, value] of Object.entries(event.metadata)) {
    if (consumed.has(key) || value === undefined || value === null) continue;
    details.push({ label: key, value: formatMetadataValue(value, "raw") });
  }
  details.push({ label: "Impacto no caixa", value: signedCurrency(event.cashImpact) });
  if (event.portfolioValueAfter !== null) {
    details.push({ label: "Patrimonio apos", value: formatCurrency(event.portfolioValueAfter) });
  }
  return details;
}

function formatMetadataValue(
  value: string | number | boolean,
  format: "currency" | "day" | "raw",
): string {
  if (typeof value === "boolean") return value ? "Sim" : "Nao";
  if (typeof value === "number") {
    if (format === "currency") return formatCurrency(value);
    if (format === "day") return `Dia ${value}`;
    return String(value);
  }
  if (value === "buy") return "Compra";
  if (value === "sell") return "Venda";
  if (value === "call") return "Call";
  if (value === "put") return "Put";
  return value;
}

function buildHighlightCards(
  analytics: ReturnType<typeof buildTimelineAnalytics>,
): SimulationHistoryHighlightCard[] {
  const { highlights } = analytics;
  return [
    {
      label: "Resultado realizado",
      value: signedCurrency(highlights.totalRealizedResult),
      detail: null,
      tone: toneOf(highlights.totalRealizedResult),
    },
    {
      label: "Maior ganho realizado",
      value: highlights.bestRealized ? signedCurrency(highlights.bestRealized.value) : "-",
      detail: highlights.bestRealized
        ? `${highlights.bestRealized.displayCode} · Dia ${highlights.bestRealized.day}`
        : null,
      tone: highlights.bestRealized ? "pos" : "neutral",
    },
    {
      label: "Maior perda realizada",
      value: highlights.worstRealized ? signedCurrency(highlights.worstRealized.value) : "-",
      detail: highlights.worstRealized
        ? `${highlights.worstRealized.displayCode} · Dia ${highlights.worstRealized.day}`
        : null,
      tone: highlights.worstRealized ? "neg" : "neutral",
    },
    {
      label: "Negocios executados",
      value: String(highlights.buyCount + highlights.sellCount),
      detail: `${highlights.buyCount} ${highlights.buyCount === 1 ? "compra" : "compras"} · ${highlights.sellCount} ${highlights.sellCount === 1 ? "venda" : "vendas"}`,
      tone: "neutral",
    },
    {
      label: "Opcoes no vencimento",
      value: `${highlights.exercisedCount} x ${highlights.expiredCount}`,
      detail: `${highlights.exercisedCount} exercidas · ${highlights.expiredCount} expiradas`,
      tone: "neutral",
    },
  ];
}

function signedCurrency(value: number): string {
  return value > 0 ? `+${formatCurrency(value)}` : formatCurrency(value);
}

function toneOf(value: number): HistoryTone {
  if (value > 0) return "pos";
  if (value < 0) return "neg";
  return "neutral";
}

function readString(metadata: TimelineEvent["metadata"], key: string): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function readNumber(metadata: TimelineEvent["metadata"], key: string): number | null {
  const value = metadata[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
