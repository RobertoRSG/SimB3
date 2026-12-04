import { describe, expect, it } from "vitest";
import { buildTimelineAnalytics } from "../account/timelineAnalytics";
import type { SimulatedPosition, TimelineEvent, TimelineEventKind } from "../account/accountTypes";
import type { OptionContract } from "../options/optionTypes";

let eventCounter = 0;

function makeEvent(overrides: {
  day: number;
  kind: TimelineEventKind;
  metadata?: TimelineEvent["metadata"];
  id?: string;
}): TimelineEvent {
  eventCounter += 1;
  return {
    id: overrides.id ?? `event-${eventCounter}`,
    simulationId: "simulation-1",
    accountId: "account-1",
    day: overrides.day,
    kind: overrides.kind,
    label: overrides.kind,
    detail: "",
    cashImpact: 0,
    portfolioValueAfter: null,
    createdAt: `2026-07-21T00:00:${String(eventCounter).padStart(2, "0")}.000Z`,
    metadata: overrides.metadata ?? {},
  };
}

function tradeEvent(input: {
  day: number;
  ticker?: string;
  optionContractId?: string;
  underlyingTicker?: string;
  side: "buy" | "sell";
  quantity: number;
  price: number;
  kind?: TimelineEventKind;
  id?: string;
}): TimelineEvent {
  const metadata: TimelineEvent["metadata"] = {
    side: input.side,
    quantity: input.quantity,
    price: input.price,
    grossValue: input.quantity * input.price,
  };
  if (input.optionContractId) {
    metadata.optionContractId = input.optionContractId;
    metadata.underlyingTicker = input.underlyingTicker ?? "VALE3";
  } else {
    metadata.ticker = input.ticker ?? "PETR4";
  }
  return makeEvent({ day: input.day, kind: input.kind ?? "order_executed", metadata, id: input.id });
}

function makeContract(overrides: Partial<OptionContract> & { id: string }): OptionContract {
  return {
    id: overrides.id,
    accountId: overrides.accountId ?? "account-1",
    simulationId: overrides.simulationId ?? "simulation-1",
    code: overrides.code ?? "VALEC60",
    underlyingTicker: overrides.underlyingTicker ?? "VALE3",
    type: overrides.type ?? "call",
    strike: overrides.strike ?? 60,
    expirationDay: overrides.expirationDay ?? 30,
    source: overrides.source ?? "manual",
    exerciseStyle: overrides.exerciseStyle ?? "european",
    multiplier: overrides.multiplier ?? 1,
    createdAt: overrides.createdAt ?? "2026-07-21T00:00:00.000Z",
  };
}

function makePosition(overrides: Partial<SimulatedPosition> & { ticker: string }): SimulatedPosition {
  return {
    id: `position-${overrides.ticker}`,
    accountId: overrides.accountId ?? "account-1",
    ticker: overrides.ticker,
    name: overrides.name ?? overrides.ticker,
    assetClass: overrides.assetClass ?? "stock",
    sector: overrides.sector ?? "Teste",
    quantity: overrides.quantity ?? 0,
    averagePrice: overrides.averagePrice ?? 0,
    lastPrice: overrides.lastPrice ?? 0,
    volatilityAnnual: overrides.volatilityAnnual ?? 0.3,
    driftAnnual: overrides.driftAnnual ?? 0.05,
    openedAtDay: overrides.openedAtDay ?? 0,
    updatedAtDay: overrides.updatedAtDay ?? 0,
    optionContractId: overrides.optionContractId ?? null,
    underlyingTicker: overrides.underlyingTicker ?? null,
    strike: overrides.strike ?? null,
    expirationDay: overrides.expirationDay ?? null,
  };
}

describe("buildTimelineAnalytics", () => {
  it("acumula preco medio em compras e realiza venda parcial contra a base", () => {
    const analytics = buildTimelineAnalytics({
      events: [
        tradeEvent({ day: 1, side: "buy", quantity: 100, price: 10 }),
        tradeEvent({ day: 2, side: "buy", quantity: 100, price: 14 }),
        tradeEvent({ day: 3, side: "sell", quantity: 50, price: 15, id: "sell-1" }),
      ],
      contracts: [],
      positions: [makePosition({ ticker: "PETR4", quantity: 150, averagePrice: 12 })],
    });

    const petr = analytics.instruments.find((item) => item.displayCode === "PETR4");
    expect(petr).toBeDefined();
    expect(petr?.boughtQuantity).toBe(200);
    expect(petr?.boughtValue).toBe(2400);
    expect(petr?.soldQuantity).toBe(50);
    expect(petr?.soldValue).toBe(750);
    expect(petr?.realizedResult).toBe(150);
    expect(petr?.currentQuantity).toBe(150);
    expect(petr?.currentAveragePrice).toBe(12);
    expect(analytics.realizedByEvent["sell-1"]).toBe(150);
    expect(analytics.highlights.buyCount).toBe(2);
    expect(analytics.highlights.sellCount).toBe(1);
    expect(analytics.highlights.totalRealizedResult).toBe(150);
  });

  it("cruza zero realizando a parcela fechada e reabrindo base no preco do negocio", () => {
    const analytics = buildTimelineAnalytics({
      events: [
        tradeEvent({ day: 1, optionContractId: "opt-1", side: "buy", quantity: 1, price: 5 }),
        tradeEvent({ day: 2, optionContractId: "opt-1", side: "sell", quantity: 2, price: 7, id: "cross" }),
      ],
      contracts: [makeContract({ id: "opt-1" })],
      positions: [],
    });

    expect(analytics.realizedByEvent["cross"]).toBe(2);
    const option = analytics.instruments.find((item) => item.instrumentKey === "opt-1");
    expect(option?.realizedResult).toBe(2);
    expect(option?.displayCode).toBe("VALEC60");
    expect(option?.optionType).toBe("call");
  });

  it("expiracao sem valor realiza o premio: perda do comprador e ganho do vendedor", () => {
    const analytics = buildTimelineAnalytics({
      events: [
        tradeEvent({ day: 1, optionContractId: "opt-long", side: "buy", quantity: 2, price: 3 }),
        makeEvent({
          day: 30,
          kind: "option_expired",
          id: "exp-long",
          metadata: { optionContractId: "opt-long", underlyingTicker: "VALE3", signedQuantity: 2 },
        }),
        tradeEvent({ day: 1, optionContractId: "opt-short", side: "sell", quantity: 3, price: 2 }),
        makeEvent({
          day: 30,
          kind: "option_expired",
          id: "exp-short",
          metadata: { optionContractId: "opt-short", underlyingTicker: "VALE3", signedQuantity: -3 },
        }),
      ],
      contracts: [makeContract({ id: "opt-long" }), makeContract({ id: "opt-short", code: "VALEP58", type: "put" })],
      positions: [],
    });

    expect(analytics.realizedByEvent["exp-long"]).toBe(-6);
    expect(analytics.realizedByEvent["exp-short"]).toBe(6);
    expect(analytics.highlights.expiredCount).toBe(2);
    expect(analytics.highlights.totalRealizedResult).toBe(0);
    expect(analytics.highlights.bestRealized?.eventId).toBe("exp-short");
    expect(analytics.highlights.worstRealized?.eventId).toBe("exp-long");
  });

  it("exercicio fecha a opcao pelo premio e entrega o subjacente ao strike", () => {
    const analytics = buildTimelineAnalytics({
      events: [
        tradeEvent({ day: 1, optionContractId: "opt-1", side: "buy", quantity: 100, price: 5 }),
        makeEvent({
          day: 30,
          kind: "option_exercised",
          id: "ex-1",
          metadata: {
            optionContractId: "opt-1",
            underlyingTicker: "VALE3",
            optionType: "call",
            strike: 60,
            expirationDay: 30,
            signedQuantity: 100,
            exercised: true,
            underlyingDelta: 100,
          },
        }),
      ],
      contracts: [makeContract({ id: "opt-1" })],
      positions: [makePosition({ ticker: "VALE3", quantity: 100, averagePrice: 60 })],
    });

    // Opcao: realiza -premio (100 x 5). Entrega: compra de 100 VALE3 ao strike, sem realizar.
    expect(analytics.realizedByEvent["ex-1"]).toBe(-500);
    const spot = analytics.instruments.find((item) => item.displayCode === "VALE3");
    expect(spot?.boughtQuantity).toBe(100);
    expect(spot?.boughtValue).toBe(6000);
    expect(spot?.realizedResult).toBe(0);
    expect(analytics.highlights.exercisedCount).toBe(1);
  });

  it("exercicio de put longa vende o subjacente ao strike realizando contra a base da acao", () => {
    const analytics = buildTimelineAnalytics({
      events: [
        tradeEvent({ day: 1, ticker: "PETR4", side: "buy", quantity: 100, price: 30 }),
        tradeEvent({ day: 2, optionContractId: "opt-put", side: "buy", quantity: 100, price: 2, underlyingTicker: "PETR4" }),
        makeEvent({
          day: 30,
          kind: "option_exercised",
          id: "ex-put",
          metadata: {
            optionContractId: "opt-put",
            underlyingTicker: "PETR4",
            optionType: "put",
            strike: 28,
            expirationDay: 30,
            signedQuantity: 100,
            exercised: true,
            underlyingDelta: -100,
          },
        }),
      ],
      contracts: [makeContract({ id: "opt-put", code: "PETRP28", type: "put", underlyingTicker: "PETR4", strike: 28 })],
      positions: [],
    });

    // Opcao: -200 (premio). Acao: vende 100 a 28 com base 30 => -200. Total do evento: -400.
    expect(analytics.realizedByEvent["ex-put"]).toBe(-400);
    const spot = analytics.instruments.find((item) => item.displayCode === "PETR4");
    expect(spot?.soldQuantity).toBe(100);
    expect(spot?.soldValue).toBe(2800);
    expect(spot?.realizedResult).toBe(-200);
  });

  it("ignora nos agregados eventos com metadata incompleta sem lancar erro", () => {
    const analytics = buildTimelineAnalytics({
      events: [
        makeEvent({ day: 1, kind: "order_executed", metadata: { ticker: "PETR4", side: "buy" } }),
        makeEvent({ day: 2, kind: "order_executed", metadata: {} }),
        tradeEvent({ day: 3, side: "buy", quantity: 10, price: 10 }),
      ],
      contracts: [],
      positions: [],
    });

    expect(analytics.highlights.buyCount).toBe(1);
    const petr = analytics.instruments.find((item) => item.displayCode === "PETR4");
    expect(petr?.boughtQuantity).toBe(10);
  });

  it("conta fills de ordens limitadas como negocios", () => {
    const analytics = buildTimelineAnalytics({
      events: [
        tradeEvent({ day: 1, side: "buy", quantity: 10, price: 10, kind: "limit_order_filled" }),
      ],
      contracts: [],
      positions: [],
    });

    expect(analytics.highlights.buyCount).toBe(1);
    expect(analytics.instruments[0]?.boughtQuantity).toBe(10);
  });

  it("opcao sem contrato resolvivel usa o id como codigo e tipo nulo", () => {
    const analytics = buildTimelineAnalytics({
      events: [tradeEvent({ day: 1, optionContractId: "ghost", side: "buy", quantity: 1, price: 2 })],
      contracts: [],
      positions: [],
    });

    const option = analytics.instruments.find((item) => item.instrumentKey === "ghost");
    expect(option?.displayCode).toBe("ghost");
    expect(option?.optionType).toBeNull();
  });

  it("nao conta exercicio ou expiracao com metadata invalida", () => {
    const analytics = buildTimelineAnalytics({
      events: [
        makeEvent({ day: 30, kind: "option_exercised", metadata: {} }),
        makeEvent({ day: 30, kind: "option_expired", metadata: { optionContractId: "opt-x", signedQuantity: 0 } }),
      ],
      contracts: [],
      positions: [],
    });

    expect(analytics.highlights.exercisedCount).toBe(0);
    expect(analytics.highlights.expiredCount).toBe(0);
    expect(analytics.instruments).toEqual([]);
  });
});
