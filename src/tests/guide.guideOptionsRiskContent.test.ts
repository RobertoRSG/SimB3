import { describe, expect, it } from "vitest";
import {
  getBrokenGuideReferences,
  getDuplicateGuideTopicIds,
  getIncompleteEditorialTopics,
  getMissingMetricTopics,
} from "../guide/guideCoverage";
import { GUIDE_TOPICS, findGuideTopic } from "../guide/guideCatalog";
import { GUIDE_METRICS } from "../guide/guideMetricInventory";
import { OPTIONS_RISK_TOPICS } from "../guide/topics/optionsRiskTopics";
import type { GuideTopic } from "../guide/guideTypes";

const REQUIRED_TOPIC_IDS = [
  "option-chain",
  "option-theoretical-market-price",
  "option-intrinsic-time-value",
  "option-delta-theta",
  "option-moneyness",
  "option-coverage",
  "option-exercise-expiration",
  "operational-risk-paths",
  "common-factor-dependence",
  "risk-loss-bands",
  "risk-percentiles-p5",
  "expected-shortfall",
  "survival-corridor",
  "pending-orders-risk-exclusion",
] as const;

const OPTION_TOPIC_IDS = [
  "option-chain",
  "option-theoretical-market-price",
  "option-intrinsic-time-value",
  "option-delta-theta",
  "option-moneyness",
  "option-coverage",
  "option-exercise-expiration",
] as const;

const RISK_TOPIC_IDS = [
  "operational-risk-paths",
  "common-factor-dependence",
  "risk-loss-bands",
  "risk-percentiles-p5",
  "expected-shortfall",
  "survival-corridor",
  "pending-orders-risk-exclusion",
] as const;

const EXPECTED_METRIC_TOPICS = {
  "option-market-price": "option-theoretical-market-price",
  "option-theoretical-price": "option-theoretical-market-price",
  "option-market-theoretical-difference": "option-theoretical-market-price",
  "option-intrinsic-value": "option-intrinsic-time-value",
  "option-time-value": "option-intrinsic-time-value",
  "option-delta": "option-delta-theta",
  "option-theta": "option-delta-theta",
  "option-average-delta": "option-delta-theta",
  "option-volatility-annual": "option-theoretical-market-price",
  "option-moneyness": "option-moneyness",
  "option-net-position": "option-coverage",
  "option-expiration-day": "option-chain",
  "option-days-to-expiration": "option-exercise-expiration",
  "option-coverage-status": "option-coverage",
  "option-uncovered-count": "option-coverage",
  "option-order-total": "option-theoretical-market-price",
  "risk-horizon-days": "operational-risk-paths",
  "risk-simulation-count": "operational-risk-paths",
  "risk-seed": "operational-risk-paths",
  "risk-loss-threshold-5": "risk-loss-bands",
  "risk-loss-threshold-10": "risk-loss-bands",
  "risk-loss-threshold-20": "risk-loss-bands",
  "risk-touch-probability": "risk-loss-bands",
  "risk-terminal-below-probability": "risk-loss-bands",
  "risk-recovery-rate": "risk-loss-bands",
  "risk-median-first-touch-day": "risk-loss-bands",
  "risk-terminal-p5": "risk-percentiles-p5",
  "risk-expected-shortfall-5": "expected-shortfall",
  "risk-median-minimum-equity": "operational-risk-paths",
  "risk-median-minimum-loss": "operational-risk-paths",
  "risk-median-final-equity": "risk-percentiles-p5",
  "risk-median-final-result": "risk-percentiles-p5",
  "risk-survival-corridor-p5-p95": "survival-corridor",
  "risk-terminal-histogram": "risk-percentiles-p5",
} as const;

const TASK_3_METRIC_IDS = new Set<string>(Object.keys(EXPECTED_METRIC_TOPICS));

function topicText(topic: unknown): string {
  return JSON.stringify(topic)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

describe("options and operational-risk guide content", () => {
  it("publishes exactly the 14 required topics in the option/risk module and catalog", () => {
    expect(OPTIONS_RISK_TOPICS.map((topic) => topic.id)).toEqual(REQUIRED_TOPIC_IDS);
    expect(GUIDE_TOPICS.filter((topic) => REQUIRED_TOPIC_IDS.includes(
      topic.id as (typeof REQUIRED_TOPIC_IDS)[number],
    )).map((topic) => topic.id)).toEqual(REQUIRED_TOPIC_IDS);
  });

  it("keeps option and risk topic ownership on their exclusive feature surfaces", () => {
    for (const topicId of OPTION_TOPIC_IDS) {
      expect(findGuideTopic(topicId)?.surfaces).toEqual(["v2-options"]);
    }
    for (const topicId of RISK_TOPIC_IDS) {
      expect(findGuideTopic(topicId)?.surfaces).toEqual(["v2-risk"]);
    }
  });

  it("maps every listed visible option and risk metric once to the intended topic and surface", () => {
    const taskMetrics = GUIDE_METRICS.filter((metric) => TASK_3_METRIC_IDS.has(metric.id));

    expect(taskMetrics).toHaveLength(TASK_3_METRIC_IDS.size);
    expect(new Set(taskMetrics.map((metric) => metric.id)).size).toBe(taskMetrics.length);
    expect(Object.fromEntries(taskMetrics.map((metric) => [metric.id, metric.topicId])))
      .toEqual(EXPECTED_METRIC_TOPICS);

    for (const metric of taskMetrics) {
      expect(metric.surface).toBe(metric.id.startsWith("option-") ? "v2-options" : "v2-risk");
      expect(findGuideTopic(metric.topicId)?.metrics).toContain(metric.id);
    }
  });

  it("explains the current European option chain, quote separation, and complete formulas", () => {
    const chain = topicText(findGuideTopic("option-chain") as GuideTopic);
    const prices = topicText(findGuideTopic("option-theoretical-market-price") as GuideTopic);

    expect(chain).toContain("tres vencimentos");
    expect(chain).toContain("30, 60 e 90 dias");
    expect(chain).toContain("sete strikes");
    expect(chain).toContain("europeu");
    expect(chain).not.toContain("exercicio antecipado");
    expect(prices).toContain("black-scholes europeu");
    expect(prices).toContain("days to expiration / 365");
    expect(prices).toContain("cotacao de mercado sintetica");
    expect(prices).toContain("ajuste deterministico");
    expect(prices).toContain("agio/desconto = preco de mercado - preco teorico");
    expect(prices).toContain("total da ordem = preco de mercado x quantidade");
    expect(prices).toContain("nao e preco real");
    expect(prices).toContain("volatilidade anual do catalogo");
    expect(prices).toContain("nao calcula volatilidade implicita");
  });

  it("defines intrinsic/time value, delta/theta, and ITM/ATM/OTM without ambiguity", () => {
    const values = topicText(findGuideTopic("option-intrinsic-time-value") as GuideTopic);
    const greeks = topicText(findGuideTopic("option-delta-theta") as GuideTopic);
    const moneyness = topicText(findGuideTopic("option-moneyness") as GuideTopic);

    expect(values).toContain("intrinseco da call = max(s - k, 0)");
    expect(values).toContain("intrinseco da put = max(k - s, 0)");
    expect(values).toContain("valor temporal = max(preco teorico - valor intrinseco, 0)");
    expect(greeks).toContain("delta");
    expect(greeks).toContain("theta");
    expect(greeks).toContain("delta medio");
    expect(greeks).toContain("por dia");
    expect(greeks).toContain("relacao exata entre s e k");
    expect(greeks).not.toContain("delta terminal por moneyness");
    expect(greeks).toContain("nao garantem");
    expect(moneyness).toContain("itm");
    expect(moneyness).toContain("atm");
    expect(moneyness).toContain("otm");
    expect(moneyness).toContain("max(r$ 0,01; 0,5% de s)");
  });

  it("describes net positions, free-resource coverage, and European physical settlement", () => {
    const coverage = topicText(findGuideTopic("option-coverage") as GuideTopic);
    const lifecycle = topicText(findGuideTopic("option-exercise-expiration") as GuideTopic);

    expect(coverage).toContain("posicao liquida");
    expect(coverage).toContain("ativo-base livre");
    expect(coverage).toContain("caixa livre");
    expect(coverage).toContain("opcoes longas compativeis");
    expect(coverage).toContain("pools compartilhados");
    expect(coverage).toContain("usado uma unica vez");
    expect(coverage).toContain("ordem deterministica");
    expect(coverage).toContain("total, parcial ou descoberta");
    expect(coverage).toContain("descobertas");
    expect(coverage).toContain("nao bloqueia");
    expect(lifecycle).toContain("somente no vencimento");
    expect(lifecycle).toContain("entrega fisica sintetica");
    expect(lifecycle).toContain("call itm");
    expect(lifecycle).toContain("put itm");
    expect(lifecycle).toContain("otm expira sem valor");
    expect(lifecycle).not.toContain("opcao americana");
  });

  it("states the complete confirmed-portfolio path model and fixed synthetic dependence", () => {
    const paths = topicText(findGuideTopic("operational-risk-paths") as GuideTopic);
    const dependence = topicText(findGuideTopic("common-factor-dependence") as GuideTopic);

    expect(paths).toContain("carteira confirmada completa");
    expect(paths).toContain("caixa");
    expect(paths).toContain("acoes");
    expect(paths).toContain("etfs");
    expect(paths).toContain("calls");
    expect(paths).toContain("puts");
    expect(paths).toContain("t = 0 usa o patrimonio confirmado");
    expect(paths).toContain("t >= 1");
    expect(paths).toContain("30, 90, 180 ou 252 dias");
    expect(paths).toContain("500, 1.000, 2.000 ou 5.000");
    expect(paths).toContain("seed");
    expect(dependence).toContain("0,65");
    expect(dependence).toContain("sqrt(1 - 0,65^2)");
    expect(dependence).toContain("nao e correlacao historica");
    expect(dependence).toContain("/ 365");
    expect(dependence).toContain("/ sqrt(365)");
  });

  it("defines loss bands, event boundaries, and the recovery denominator exactly", () => {
    const bands = topicText(findGuideTopic("risk-loss-bands") as GuideTopic);

    expect(bands).toContain("capital inicial x 0,95");
    expect(bands).toContain("capital inicial x 0,90");
    expect(bands).toContain("capital inicial x 0,80");
    expect(bands).toContain("menor ou igual");
    expect(bands).toContain("estritamente acima");
    expect(bands).toContain("trajetorias recuperadas / trajetorias que tocaram");
    expect(bands).toContain("null");
    expect(bands).toContain("mediana do primeiro dia");
  });

  it("explains P5, expected shortfall, corridor, and histogram as synthetic distributions", () => {
    const p5 = topicText(findGuideTopic("risk-percentiles-p5") as GuideTopic);
    const expectedShortfall = topicText(findGuideTopic("expected-shortfall") as GuideTopic);
    const corridor = topicText(findGuideTopic("survival-corridor") as GuideTopic);
    const paths = topicText(findGuideTopic("operational-risk-paths") as GuideTopic);

    expect(p5).toContain("5% dos caminhos terminam abaixo");
    expect(p5).toContain("(n - 1) x p");
    expect(p5).toContain("patrimonio final mediano");
    expect(p5).toContain("resultado final mediano");
    expect(p5).toContain("histograma");
    expect(expectedShortfall).toContain("resultados finais");
    expect(expectedShortfall).toContain("ceil(n x 0,05)");
    expect(expectedShortfall).toContain("media aritmetica");
    expect(paths).toContain("perda mediana no ponto minimo");
    expect(corridor).toContain("p5");
    expect(corridor).toContain("p95");
    expect(corridor).toContain("p25");
    expect(corridor).toContain("p75");
    for (const text of [p5, expectedShortfall, corridor]) {
      expect(text).toContain("nao e previsao");
      expect(text).toContain("nao e garantia");
    }
  });

  it("warns that pending orders are excluded and leaves every global audit empty", () => {
    const pending = topicText(findGuideTopic("pending-orders-risk-exclusion") as GuideTopic);

    expect(pending).toContain("ordens pendentes");
    expect(pending).toContain("excluidas");
    expect(pending).toContain("somente saldos e posicoes confirmados");
    expect(pending).toContain("criar ou cancelar");
    expect(pending).toContain("nao muda o resultado");
    expect(getDuplicateGuideTopicIds(GUIDE_TOPICS)).toEqual([]);
    expect(getBrokenGuideReferences(GUIDE_TOPICS)).toEqual([]);
    expect(getMissingMetricTopics(GUIDE_TOPICS, GUIDE_METRICS)).toEqual([]);
    expect(getIncompleteEditorialTopics(GUIDE_TOPICS)).toEqual([]);
  });
});
