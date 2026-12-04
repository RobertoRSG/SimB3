import type { OptionContract } from "../options/optionTypes";
import type { SimulatedPosition, TimelineEvent } from "./accountTypes";

export interface InstrumentActivity {
  instrumentKey: string;
  instrumentClass: "spot" | "option";
  displayCode: string;
  underlyingTicker: string | null;
  optionType: "call" | "put" | null;
  boughtQuantity: number;
  boughtValue: number;
  soldQuantity: number;
  soldValue: number;
  realizedResult: number;
  currentQuantity: number;
  currentAveragePrice: number | null;
}

export interface RealizedHighlight {
  eventId: string;
  day: number;
  displayCode: string;
  value: number;
}

export interface TimelineHighlights {
  totalRealizedResult: number;
  bestRealized: RealizedHighlight | null;
  worstRealized: RealizedHighlight | null;
  buyCount: number;
  sellCount: number;
  exercisedCount: number;
  expiredCount: number;
}

export interface TimelineAnalytics {
  instruments: InstrumentActivity[];
  realizedByEvent: Record<string, number>;
  highlights: TimelineHighlights;
}

interface ReplayState {
  instrumentKey: string;
  instrumentClass: "spot" | "option";
  underlyingTicker: string | null;
  quantity: number;
  basisCents: number;
  boughtQuantity: number;
  boughtValueCents: number;
  soldQuantity: number;
  soldValueCents: number;
  realizedCents: number;
}

const TRADE_KINDS = new Set<TimelineEvent["kind"]>(["order_executed", "limit_order_filled"]);

export function buildTimelineAnalytics({
  events,
  contracts,
  positions,
}: {
  events: TimelineEvent[];
  contracts: OptionContract[];
  positions: SimulatedPosition[];
}): TimelineAnalytics {
  const sorted = [...events].sort(
    (first, second) => first.day - second.day || first.createdAt.localeCompare(second.createdAt),
  );
  const contractsById = new Map(contracts.map((contract) => [contract.id, contract]));
  const states = new Map<string, ReplayState>();
  const realizedCentsByEvent = new Map<string, number>();
  const realizedMeta = new Map<string, { day: number; displayCode: string }>();
  let buyCount = 0;
  let sellCount = 0;
  let exercisedCount = 0;
  let expiredCount = 0;

  const displayCodeFor = (state: ReplayState): string =>
    state.instrumentClass === "option"
      ? contractsById.get(state.instrumentKey)?.code ?? state.instrumentKey
      : state.instrumentKey;

  // Acumula em centavos inteiros; a conversao para reais acontece uma unica
  // vez no final, evitando ruido de ponto flutuante em somas parciais.
  const addRealized = (eventId: string, day: number, state: ReplayState, cents: number): void => {
    if (cents === 0) return;
    realizedCentsByEvent.set(eventId, (realizedCentsByEvent.get(eventId) ?? 0) + cents);
    if (!realizedMeta.has(eventId)) {
      realizedMeta.set(eventId, { day, displayCode: displayCodeFor(state) });
    }
  };

  for (const event of sorted) {
    if (TRADE_KINDS.has(event.kind)) {
      const side = readString(event.metadata, "side");
      const quantity = readPositiveInteger(event.metadata, "quantity");
      const priceCents = readCents(event.metadata, "price");
      if ((side !== "buy" && side !== "sell") || quantity === null || priceCents === null) continue;
      const optionContractId = readString(event.metadata, "optionContractId");
      const instrumentKey = optionContractId ?? readString(event.metadata, "ticker");
      if (!instrumentKey) continue;
      const state = ensureState(
        states,
        instrumentKey,
        optionContractId ? "option" : "spot",
        optionContractId ? readString(event.metadata, "underlyingTicker") : null,
      );
      const signedQuantity = side === "buy" ? quantity : -quantity;
      const realizedCents = applyTrade(state, signedQuantity, priceCents);
      recordVolume(state, signedQuantity, priceCents);
      if (side === "buy") buyCount += 1;
      else sellCount += 1;
      addRealized(event.id, event.day, state, realizedCents);
      continue;
    }

    if (event.kind !== "option_exercised" && event.kind !== "option_expired") continue;

    const optionContractId = readString(event.metadata, "optionContractId");
    const signedQuantity = readSignedInteger(event.metadata, "signedQuantity");
    if (!optionContractId || signedQuantity === null || signedQuantity === 0) continue;

    if (event.kind === "option_exercised") exercisedCount += 1;
    else expiredCount += 1;
    const optionState = ensureState(
      states,
      optionContractId,
      "option",
      readString(event.metadata, "underlyingTicker"),
    );
    const optionRealized = applyTrade(optionState, -signedQuantity, 0);
    addRealized(event.id, event.day, optionState, optionRealized);

    if (event.kind === "option_exercised") {
      const underlyingTicker = readString(event.metadata, "underlyingTicker");
      const underlyingDelta = readSignedInteger(event.metadata, "underlyingDelta");
      const strikeCents = readCents(event.metadata, "strike");
      if (underlyingTicker && underlyingDelta !== null && underlyingDelta !== 0 && strikeCents !== null) {
        const spotState = ensureState(states, underlyingTicker, "spot", null);
        const spotRealized = applyTrade(spotState, underlyingDelta, strikeCents);
        recordVolume(spotState, underlyingDelta, strikeCents);
        addRealized(event.id, event.day, optionState, spotRealized);
      }
    }
  }

  const instruments: InstrumentActivity[] = [...states.values()].map((state) => {
    const contract = state.instrumentClass === "option" ? contractsById.get(state.instrumentKey) ?? null : null;
    const position =
      state.instrumentClass === "option"
        ? positions.find((item) => item.optionContractId === state.instrumentKey) ?? null
        : positions.find(
            (item) =>
              (item.assetClass === "stock" || item.assetClass === "etf") &&
              item.ticker === state.instrumentKey,
          ) ?? null;
    return {
      instrumentKey: state.instrumentKey,
      instrumentClass: state.instrumentClass,
      displayCode: displayCodeFor(state),
      underlyingTicker: contract?.underlyingTicker ?? state.underlyingTicker,
      optionType: contract?.type ?? null,
      boughtQuantity: state.boughtQuantity,
      boughtValue: centsToMoney(state.boughtValueCents),
      soldQuantity: state.soldQuantity,
      soldValue: centsToMoney(state.soldValueCents),
      realizedResult: centsToMoney(state.realizedCents),
      currentQuantity: position?.quantity ?? 0,
      currentAveragePrice: position && position.quantity !== 0 ? position.averagePrice : null,
    };
  });
  instruments.sort((first, second) => {
    if (first.instrumentClass !== second.instrumentClass) {
      return first.instrumentClass === "spot" ? -1 : 1;
    }
    return first.displayCode.localeCompare(second.displayCode);
  });

  const realizedByEvent: Record<string, number> = {};
  let bestRealized: RealizedHighlight | null = null;
  let worstRealized: RealizedHighlight | null = null;
  for (const [eventId, cents] of realizedCentsByEvent) {
    const value = centsToMoney(cents);
    realizedByEvent[eventId] = value;
    const meta = realizedMeta.get(eventId);
    if (!meta) continue;
    const entry: RealizedHighlight = { eventId, day: meta.day, displayCode: meta.displayCode, value };
    if (value > 0 && (bestRealized === null || value > bestRealized.value)) bestRealized = entry;
    if (value < 0 && (worstRealized === null || value < worstRealized.value)) worstRealized = entry;
  }

  const totalRealizedCents = [...states.values()].reduce((total, state) => total + state.realizedCents, 0);

  return {
    instruments,
    realizedByEvent,
    highlights: {
      totalRealizedResult: centsToMoney(totalRealizedCents),
      bestRealized,
      worstRealized,
      buyCount,
      sellCount,
      exercisedCount,
      expiredCount,
    },
  };
}

function ensureState(
  states: Map<string, ReplayState>,
  instrumentKey: string,
  instrumentClass: "spot" | "option",
  underlyingTicker: string | null,
): ReplayState {
  const existing = states.get(instrumentKey);
  if (existing) {
    if (underlyingTicker && existing.underlyingTicker === null) existing.underlyingTicker = underlyingTicker;
    return existing;
  }
  const state: ReplayState = {
    instrumentKey,
    instrumentClass,
    underlyingTicker,
    quantity: 0,
    basisCents: 0,
    boughtQuantity: 0,
    boughtValueCents: 0,
    soldQuantity: 0,
    soldValueCents: 0,
    realizedCents: 0,
  };
  states.set(instrumentKey, state);
  return state;
}

/**
 * Aplica um negocio com sinal ao estado do instrumento e devolve o resultado
 * realizado em centavos. Mesma convencao do motor: media ponderada ao reforcar,
 * realizacao contra a base ao reduzir e base reaberta no preco do negocio ao
 * cruzar zero.
 */
function applyTrade(state: ReplayState, signedQuantity: number, priceCents: number): number {
  if (signedQuantity === 0) return 0;
  const previous = state.quantity;
  if (previous === 0 || Math.sign(previous) === Math.sign(signedQuantity)) {
    const totalQuantity = Math.abs(previous) + Math.abs(signedQuantity);
    const totalCost = Math.abs(previous) * state.basisCents + Math.abs(signedQuantity) * priceCents;
    state.basisCents = Math.round(totalCost / totalQuantity);
    state.quantity = previous + signedQuantity;
    return 0;
  }

  const closingQuantity = Math.min(Math.abs(previous), Math.abs(signedQuantity));
  const direction = Math.sign(previous);
  const realizedCents = direction * (priceCents - state.basisCents) * closingQuantity;
  state.quantity = previous + signedQuantity;
  if (state.quantity === 0) {
    state.basisCents = 0;
  } else if (Math.sign(state.quantity) !== direction) {
    state.basisCents = priceCents;
  }
  state.realizedCents += realizedCents;
  return realizedCents;
}

function recordVolume(state: ReplayState, signedQuantity: number, priceCents: number): void {
  const valueCents = Math.abs(signedQuantity) * priceCents;
  if (signedQuantity > 0) {
    state.boughtQuantity += signedQuantity;
    state.boughtValueCents += valueCents;
  } else {
    state.soldQuantity += -signedQuantity;
    state.soldValueCents += valueCents;
  }
}

function readString(metadata: TimelineEvent["metadata"], key: string): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function readCents(metadata: TimelineEvent["metadata"], key: string): number | null {
  const value = metadata[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

function readPositiveInteger(metadata: TimelineEvent["metadata"], key: string): number | null {
  const value = metadata[key];
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

function readSignedInteger(metadata: TimelineEvent["metadata"], key: string): number | null {
  const value = metadata[key];
  return typeof value === "number" && Number.isSafeInteger(value) ? value : null;
}

function centsToMoney(cents: number): number {
  return cents / 100;
}
