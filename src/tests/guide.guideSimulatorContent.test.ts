import { describe, expect, it } from "vitest";
import {
  getBrokenGuideReferences,
  getDuplicateGuideTopicIds,
  getIncompleteEditorialTopics,
  getMissingMetricTopics,
} from "../guide/guideCoverage";
import {
  GUIDE_TOPICS,
  GUIDE_TOPIC_BY_ID,
  findGuideTopic,
} from "../guide/guideCatalog";
import { GUIDE_METRICS } from "../guide/guideMetricInventory";
import { MARKET_ORDER_TOPICS } from "../guide/topics/marketOrderTopics";
import { SETTINGS_TOPICS } from "../guide/topics/settingsTopics";
import { SIMULATOR_TOPICS } from "../guide/topics/simulatorTopics";
import type { GuideMetricId, GuideTopic, GuideTopicId } from "../guide/guideTypes";

const REQUIRED_TOPIC_IDS = [
  "risk-free-rate",
  "asset-volatility-annual",
  "asset-drift-annual",
  "synthetic-market",
  "market-candle-ohlc",
  "scenario-shocks",
  "seed-reproducibility",
  "reserved-future",
  "playback-controls",
  "timeline-checkpoints-resume",
  "incremental-persistence",
  "project-export-import",
  "account-equity-result",
  "allocation-weight",
  "daily-result-drawdown",
  "synthetic-book-volume",
  "order-reservations",
  "limit-order-execution",
] as const satisfies readonly GuideTopicId[];

const EXPECTED_METRIC_TOPICS = {
  "risk-free-rate-input": "risk-free-rate",
  "asset-volatility-annual-input": "asset-volatility-annual",
  "asset-drift-annual-input": "asset-drift-annual",
  "synthetic-market-price": "synthetic-market",
  "order-ticket-price": "synthetic-market",
  "candle-open-price": "market-candle-ohlc",
  "candle-high-price": "market-candle-ohlc",
  "candle-low-price": "market-candle-ohlc",
  "candle-close-price": "market-candle-ohlc",
  "candle-effective-volatility-annual": "market-candle-ohlc",
  "account-cash-balance": "account-equity-result",
  "account-initial-capital": "account-equity-result",
  "account-equity": "account-equity-result",
  "account-result-absolute": "account-equity-result",
  "account-result-percent": "account-equity-result",
  "position-current-value": "allocation-weight",
  "position-allocation-weight": "allocation-weight",
  "account-day-result-absolute": "daily-result-drawdown",
  "account-day-result-percent": "daily-result-drawdown",
  "account-return-percent": "daily-result-drawdown",
  "account-worst-drop-absolute": "daily-result-drawdown",
  "account-worst-drop-percent": "daily-result-drawdown",
  "quote-daily-change-percent": "synthetic-book-volume",
  "quote-day-minimum-price": "synthetic-book-volume",
  "quote-day-maximum-price": "synthetic-book-volume",
  "book-best-bid-price": "synthetic-book-volume",
  "book-best-ask-price": "synthetic-book-volume",
  "book-bid-depth-percent": "synthetic-book-volume",
  "book-ask-depth-percent": "synthetic-book-volume",
  "synthetic-volume": "synthetic-book-volume",
  "limit-order-price": "limit-order-execution",
  "pending-order-reserved-cash": "order-reservations",
  "pending-order-blocked-quantity": "order-reservations",
  "pending-order-status": "limit-order-execution",
  "pending-order-created-day": "limit-order-execution",
  "pending-order-filled-day": "limit-order-execution",
  "pending-order-filled-price": "limit-order-execution",
  "limit-order-gap-execution": "limit-order-execution",
  "limit-order-touch-execution": "limit-order-execution",
  "pending-order-cancellation": "order-reservations",
} as const satisfies Partial<Record<GuideMetricId, GuideTopicId>>;

const TASK_2_METRIC_IDS = Object.keys(EXPECTED_METRIC_TOPICS) as GuideMetricId[];

function topicText(topic: unknown): string {
  return JSON.stringify(topic).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

describe("settings, simulator, account, market, and order guide content", () => {
  it("publishes exactly the 18 required topics in the intended modules", () => {
    expect(SETTINGS_TOPICS.map((topic) => topic.id)).toEqual(REQUIRED_TOPIC_IDS.slice(0, 3));
    expect(SIMULATOR_TOPICS.map((topic) => topic.id)).toEqual(REQUIRED_TOPIC_IDS.slice(3, 12));
    expect(MARKET_ORDER_TOPICS.map((topic) => topic.id)).toEqual(REQUIRED_TOPIC_IDS.slice(12));
    expect(GUIDE_TOPICS.filter((topic) => REQUIRED_TOPIC_IDS.includes(
      topic.id as (typeof REQUIRED_TOPIC_IDS)[number],
    )).map((topic) => topic.id)).toEqual(REQUIRED_TOPIC_IDS);
  });

  it("provides typed exact-ID lookup without guessing from titles", () => {
    for (const topicId of REQUIRED_TOPIC_IDS) {
      expect(GUIDE_TOPIC_BY_ID.get(topicId)).toBe(findGuideTopic(topicId));
      expect(findGuideTopic(topicId)?.id).toBe(topicId);
    }

    expect(findGuideTopic("unknown-topic")).toBeNull();
    expect(findGuideTopic("Taxa livre de risco")).toBeNull();
  });

  it("maps every visible Task 2 metric to its exact surface and topic", () => {
    const taskMetrics = GUIDE_METRICS.filter((metric) => TASK_2_METRIC_IDS.includes(metric.id));

    expect(Object.fromEntries(taskMetrics.map((metric) => [metric.id, metric.topicId])))
      .toEqual(EXPECTED_METRIC_TOPICS);
    expect(taskMetrics.every((metric) => metric.surface === (
      metric.id.endsWith("-input") ? "shared" : "v2-market"
    ))).toBe(true);

    for (const metric of taskMetrics) {
      expect(findGuideTopic(metric.topicId)?.metrics).toContain(metric.id);
    }
  });

  it("explains manual annual settings, future-only effects, and confirmed history", () => {
    const rate = findGuideTopic("risk-free-rate") as GuideTopic;
    const volatility = findGuideTopic("asset-volatility-annual") as GuideTopic;
    const drift = findGuideTopic("asset-drift-annual") as GuideTopic;

    expect(rate.searchTerms).toEqual(expect.arrayContaining(["juros", "taxa livre de risco", "Selic"]));
    expect(topicText(rate)).toContain("manual");
    expect(topicText(rate)).toContain("nao e buscado na selic real");
    for (const topic of [rate, volatility, drift]) {
      expect(topicText(topic)).toContain("proximos dias");
      expect(topicText(topic)).toContain("historico confirmado");
      expect(topicText(topic.blocks.example.steps)).toMatch(/sintetic[oa]/i);
    }
    expect(topicText(volatility)).toContain("% ao ano");
    expect(topicText(drift)).toContain("% ao ano");
  });

  it("states the exact synthetic-market and playback contracts", () => {
    const market = topicText(findGuideTopic("synthetic-market") as GuideTopic);
    const future = topicText(findGuideTopic("reserved-future") as GuideTopic);
    const playback = topicText(findGuideTopic("playback-controls") as GuideTopic);

    expect(market).toContain("media da volatilidade anual do ativo e da volatilidade anual do cenario");
    expect(market).toContain("0,65");
    expect(market).toContain("nao e correlacao historica");
    expect(future).toContain("gerado");
    expect(future).toContain("oculto");
    expect(playback).toContain("1, 2, 5 ou 10 dias");
    expect(playback).toContain("ciclo de 900 ms");
  });

  it("distinguishes the catalog suggested price from the confirmed-close order field", () => {
    const market = topicText(findGuideTopic("synthetic-market") as GuideTopic);

    expect(market).toContain("preco sintetico sugerido exibido pela boleta e o asset.syntheticprice do catalogo");
    expect(market).toContain("campo de preco da ordem");
    expect(market).toContain("ultimo fechamento confirmado");
    expect(market).toContain("antes de existir historico confirmado");
    expect(market).toContain("preco sintetico inicial do catalogo");
    expect(market).not.toContain("preco sugerido da boleta usa o ultimo fechamento confirmado");
  });

  it("describes the allocation ratio without a four-decimal intermediate rounding", () => {
    const allocation = topicText(findGuideTopic("allocation-weight") as GuideTopic);

    expect(allocation).toContain("razao bruta valor / patrimonio");
    expect(allocation).toContain("formatpercent");
    expect(allocation).not.toContain("peso para quatro casas decimais antes da formatacao");
  });

  it("separates operational option market marking from theoretical risk projection", () => {
    const account = topicText(findGuideTopic("account-equity-result") as GuideTopic);

    expect(account).toContain("quote.marketprice");
    expect(account).toContain("projecao de risco");
    expect(account).toContain("remarcacao teorica");
    expect(account).not.toContain("ultimo preco confirmado ou teorico vigente da posicao");
  });

  it("defines candle opening from the persisted prior close or segment initial price", () => {
    const candle = topicText(findGuideTopic("market-candle-ohlc") as GuideTopic);

    expect(candle).toContain("fechamento persistido e arredondado do candle anterior");
    expect(candle).toContain("primeiro candle do segmento");
    expect(candle).not.toContain("fechamento anterior antes do arredondamento");
  });

  it("distinguishes displayed annual percentages from decimal engine ratios", () => {
    const volatility = topicText(findGuideTopic("asset-volatility-annual") as GuideTopic);
    const drift = topicText(findGuideTopic("asset-drift-annual") as GuideTopic);
    const market = topicText(findGuideTopic("synthetic-market") as GuideTopic);
    const candle = topicText(findGuideTopic("market-candle-ohlc") as GuideTopic);
    const scenario = topicText(findGuideTopic("scenario-shocks") as GuideTopic);

    for (const text of [volatility, drift, market, candle, scenario]) {
      expect(text).toContain("interface mostra % a.a.");
      expect(text).toContain("motor usa razao decimal em 1/ano");
    }
    expect(volatility).toContain("σ_ativo = volatilidade_exibida_ativo / 100");
    expect(drift).toContain("μ_ativo = tendencia_exibida_ativo / 100");
    expect(volatility).toContain("0,0001 = 0,01% a.a.");
    expect(candle).toContain("0,0001 = 0,01% a.a.");
  });

  it("describes the Timeline as persisted ledger and pending-order resource locks", () => {
    const timeline = topicText(findGuideTopic("timeline-checkpoints-resume") as GuideTopic);
    const reservations = topicText(findGuideTopic("order-reservations") as GuideTopic);
    const execution = topicText(findGuideTopic("limit-order-execution") as GuideTopic);

    expect(timeline).toContain("ledger persistido");
    expect(reservations).toContain("reserva caixa");
    expect(reservations).toContain("bloqueia quantidade");
    expect(execution).toContain("gap");
    expect(execution).toContain("toque");
    expect(execution).toContain("candle");
  });

  it("uses a complete technical block or explicit operational steps for every topic", () => {
    const mechanismIds: readonly GuideTopicId[] = [
      "seed-reproducibility",
      "reserved-future",
      "timeline-checkpoints-resume",
      "incremental-persistence",
      "project-export-import",
      "limit-order-execution",
    ];

    for (const topic of GUIDE_TOPICS) {
      expect(topic.blocks.calculation.variables.length).toBeGreaterThan(0);
      expect(topic.blocks.calculation.variables.every((variable) => variable.unit.trim())).toBe(true);
      expect(topic.blocks.calculation.notes.length).toBeGreaterThan(0);
      expect(topic.blocks.limitations.length).toBeGreaterThan(0);
    }
    for (const topicId of mechanismIds) {
      expect(findGuideTopic(topicId)?.blocks.calculation.formula)
        .toBe("Regra operacional descrita em etapas");
    }
  });

  it("keeps the content synthetic, educational, and free of recommendations", () => {
    const allText = topicText(GUIDE_TOPICS);

    expect(allText).toContain("sintetico");
    expect(allText).toContain("estudo");
    expect(allText).toContain("sem recomendacao");
    expect(allText).not.toMatch(/recomenda (comprar|vender)/);
  });

  it("leaves the implemented catalog without structural audit findings", () => {
    expect(getDuplicateGuideTopicIds(GUIDE_TOPICS)).toEqual([]);
    expect(getBrokenGuideReferences(GUIDE_TOPICS)).toEqual([]);
    expect(getMissingMetricTopics(GUIDE_TOPICS, GUIDE_METRICS)).toEqual([]);
    expect(getIncompleteEditorialTopics(GUIDE_TOPICS)).toEqual([]);
  });
});
