import { describe, expect, it } from "vitest";
import { buildSimulationHistoryViewModel } from "../ui/simulationHistoryViewModel";
import type { SimulatedAccount, SimulatedPosition, TimelineEvent, TimelineEventKind } from "../account/accountTypes";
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

function makeAccount(overrides: Partial<SimulatedAccount> = {}): SimulatedAccount {
  return {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Conta",
    initialCapital: 50_000,
    cashBalance: 50_000,
    currentDay: 30,
    positions: [],
    createdAt: "2026-07-21T00:00:00.000Z",
    updatedAt: "2026-07-21T00:00:00.000Z",
    ...overrides,
  };
}

describe("buildSimulationHistoryViewModel", () => {
  it("sem conta ativa devolve modelo vazio", () => {
    const viewModel = buildSimulationHistoryViewModel({ account: null, events: [], contracts: [] });
    expect(viewModel.hasAccount).toBe(false);
    expect(viewModel.days).toEqual([]);
  });

  it("agrupa eventos por dia com patrimônio e variação", () => {
    const first = tradeEvent({ day: 1, side: "buy", quantity: 100, price: 10 });
    first.portfolioValueAfter = 50_000;
    const second = tradeEvent({ day: 2, side: "sell", quantity: 50, price: 12 });
    second.portfolioValueAfter = 50_100;
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount(),
      events: [first, second],
      contracts: [],
    });

    expect(viewModel.days.map((group) => group.day)).toEqual([1, 2]);
    expect(viewModel.days[0].equityLabel).toBe("R$ 50.000,00");
    expect(viewModel.days[0].variationLabel).toBeNull();
    expect(viewModel.days[1].variationLabel).toBe("+R$ 100,00");
    expect(viewModel.days[1].variationTone).toBe("pos");
    expect(viewModel.dayRangeLabel).toBe("Dia 0 - Dia 30");
  });

  it("classifica categorias: negocios, opções, ordens limitadas e processo", () => {
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount(),
      events: [
        tradeEvent({ day: 1, side: "buy", quantity: 10, price: 10 }),
        tradeEvent({ day: 1, optionContractId: "opt-1", side: "buy", quantity: 1, price: 2 }),
        makeEvent({ day: 1, kind: "limit_order_created", metadata: { ticker: "PETR4" } }),
        makeEvent({ day: 1, kind: "playback_started", metadata: {} }),
        makeEvent({ day: 2, kind: "option_expired", metadata: { optionContractId: "opt-1", signedQuantity: 1 } }),
      ],
      contracts: [makeContract({ id: "opt-1" })],
    });

    const categories = viewModel.days.flatMap((group) => group.events.map((event) => event.category));
    expect(categories).toEqual(["trades", "options", "limitOrders", "process", "options"]);
  });

  it("linha de negocio traz quantidade x preço, impacto e selo de limitada", () => {
    const fill = tradeEvent({ day: 3, side: "buy", quantity: 100, price: 10, kind: "limit_order_filled" });
    fill.cashImpact = -1000;
    fill.portfolioValueAfter = 49_000;
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount(),
      events: [fill],
      contracts: [],
    });

    const row = viewModel.days[0].events[0];
    expect(row.instrument).toBe("PETR4");
    expect(row.quantityPrice).toBe("100 x R$ 10,00");
    expect(row.cashImpact.text).toBe("-R$ 1.000,00");
    expect(row.cashImpact.tone).toBe("neg");
    expect(row.badge).toBe("limitada");
    expect(row.glyph.shape).toBe("triangle");
    expect(row.details.some((item) => item.label === "Patrimônio após")).toBe(true);
  });

  it("opção sem contrato resolvido degrada para losango sem aro", () => {
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount(),
      events: [tradeEvent({ day: 1, optionContractId: "ghost", side: "sell", quantity: 1, price: 2 })],
      contracts: [],
    });

    const row = viewModel.days[0].events[0];
    expect(row.category).toBe("options");
    expect(row.glyph.shape).toBe("diamond");
    expect(row.glyph.ring).toBeNull();
    expect(row.instrument).toBe("ghost");
  });

  it("monta destaques e resumo por instrumento formatados", () => {
    const sell = tradeEvent({ day: 2, side: "sell", quantity: 50, price: 15, id: "sell-1" });
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount({
        positions: [makePosition({ ticker: "PETR4", quantity: 50, averagePrice: 10 })],
      }),
      events: [tradeEvent({ day: 1, side: "buy", quantity: 100, price: 10 }), sell],
      contracts: [],
    });

    const totals = viewModel.highlights.find((card) => card.label === "Resultado realizado");
    expect(totals?.value).toBe("+R$ 250,00");
    const trades = viewModel.highlights.find((card) => card.label === "Negocios executados");
    expect(trades?.value).toBe("2");
    expect(trades?.detail).toBe("1 compra · 1 venda");
    const instrument = viewModel.instruments[0];
    expect(instrument.code).toBe("PETR4");
    expect(instrument.boughtLabel).toBe("100 · R$ 1.000,00");
    expect(instrument.soldLabel).toBe("50 · R$ 750,00");
    expect(instrument.positionLabel).toBe("50");
    expect(instrument.averagePriceLabel).toBe("R$ 10,00");
    expect(instrument.realizedLabel).toBe("+R$ 250,00");
    expect(instrument.realizedTone).toBe("pos");
    expect(viewModel.tickerOptions).toEqual(["PETR4"]);
    const sellRow = viewModel.days[1].events[0];
    expect(sellRow.realized?.text).toBe("+R$ 250,00");
    expect(sellRow.realized?.tone).toBe("pos");
  });

  it("carrega o patrimônio anterior através de dias sem valor e aplica tons de variação", () => {
    const first = tradeEvent({ day: 1, side: "buy", quantity: 10, price: 10 });
    first.portfolioValueAfter = 50_000;
    const second = makeEvent({ day: 2, kind: "playback_started", metadata: {} });
    const third = tradeEvent({ day: 3, side: "sell", quantity: 5, price: 8 });
    third.portfolioValueAfter = 49_900;
    const fourth = tradeEvent({ day: 4, side: "buy", quantity: 1, price: 10 });
    fourth.portfolioValueAfter = 49_900;
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount(),
      events: [first, second, third, fourth],
      contracts: [],
    });

    expect(viewModel.days[1].equityLabel).toBeNull();
    expect(viewModel.days[1].variationLabel).toBeNull();
    expect(viewModel.days[2].variationLabel).toBe("-R$ 100,00");
    expect(viewModel.days[2].variationTone).toBe("neg");
    expect(viewModel.days[3].variationLabel).toBe("R$ 0,00");
    expect(viewModel.days[3].variationTone).toBe("neutral");
  });

  it("formata valores de metadata: lado, tipo, moeda, dia e booleano", () => {
    const event = makeEvent({
      day: 5,
      kind: "order_executed",
      metadata: {
        optionContractId: "opt-1",
        underlyingTicker: "VALE3",
        side: "sell",
        quantity: 2,
        price: 1.5,
        strike: 28,
        expirationDay: 30,
        optionType: "put",
        exercised: true,
      },
    });
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount(),
      events: [event],
      contracts: [makeContract({ id: "opt-1" })],
    });

    const details = viewModel.days[0].events[0].details;
    const byLabel = new Map(details.map((item) => [item.label, item.value]));
    expect(byLabel.get("Lado")).toBe("Venda");
    expect(byLabel.get("Tipo")).toBe("Put");
    expect(byLabel.get("Strike")).toBe("R$ 28,00");
    expect(byLabel.get("Vencimento")).toBe("Dia 30");
    expect(byLabel.get("Exercida")).toBe("Sim");
    expect(byLabel.get("Preço")).toBe("R$ 1,50");
  });

  it("ordena tickerOptions alfabeticamente com ações e codigos de opção", () => {
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount(),
      events: [
        tradeEvent({ day: 1, ticker: "PETR4", side: "buy", quantity: 10, price: 10 }),
        tradeEvent({ day: 1, optionContractId: "opt-1", side: "buy", quantity: 1, price: 2 }),
      ],
      contracts: [makeContract({ id: "opt-1" })],
    });

    expect(viewModel.tickerOptions).toEqual(["PETR4", "VALEC60"]);
  });

  it("preenche destaques de maior ganho, maior perda e opções no vencimento", () => {
    const viewModel = buildSimulationHistoryViewModel({
      account: makeAccount(),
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
    });

    const gain = viewModel.highlights.find((card) => card.label === "Maior ganho realizado");
    expect(gain?.value).toBe("+R$ 6,00");
    expect(gain?.detail).toBe("VALEP58 · Dia 30");
    const loss = viewModel.highlights.find((card) => card.label === "Maior perda realizada");
    expect(loss?.value).toBe("-R$ 6,00");
    expect(loss?.detail).toBe("VALEC60 · Dia 30");
    const expirations = viewModel.highlights.find((card) => card.label === "Opções no vencimento");
    expect(expirations?.value).toBe("0 x 2");
    expect(expirations?.detail).toBe("0 exercidas · 2 expiradas");
  });
});
