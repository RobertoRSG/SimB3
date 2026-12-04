import { describe, expect, it } from "vitest";
import {
  getBrokenGuideReferences,
  getDuplicateGuideTopicIds,
  getIncompleteEditorialTopics,
  getMissingMetricTopics,
} from "../guide/guideCoverage";
import { GUIDE_TOPICS, findGuideTopic } from "../guide/guideCatalog";
import { GUIDE_METRICS } from "../guide/guideMetricInventory";
import { LEGACY_CALCULATION_TOPICS } from "../guide/topics/legacyCalculationTopics";
import { LIMITATION_TOPICS } from "../guide/topics/limitationTopics";
import type { GuideMetricId, GuideTopic, GuideTopicId } from "../guide/guideTypes";

const LEGACY_TOPIC_IDS = [
  "portfolio-initial-cost-payoff",
  "breakeven-max-gain-loss",
  "temporal-simulation",
  "scenario-comparison",
  "v1-monte-carlo",
  "exercise-vs-close",
  "return-projections-drawdown",
  "run-history-provenance",
] as const satisfies readonly GuideTopicId[];

const LIMITATION_TOPIC_IDS = [
  "synthetic-study-limitations",
  "model-omissions",
  "not-investment-advice",
] as const satisfies readonly GuideTopicId[];

const REQUIRED_TOPIC_IDS: readonly GuideTopicId[] = [
  ...LEGACY_TOPIC_IDS,
  ...LIMITATION_TOPIC_IDS,
];

const EXPECTED_METRIC_TOPICS = {
  "v1-portfolio-initial-cost": "portfolio-initial-cost-payoff",
  "v1-portfolio-payoff-current-price": "portfolio-initial-cost-payoff",
  "v1-portfolio-current-result": "portfolio-initial-cost-payoff",
  "v1-portfolio-leg-count": "portfolio-initial-cost-payoff",
  "v1-payoff-expiration-price": "portfolio-initial-cost-payoff",
  "v1-payoff-result": "portfolio-initial-cost-payoff",
  "v1-portfolio-max-gain": "breakeven-max-gain-loss",
  "v1-portfolio-max-loss": "breakeven-max-gain-loss",
  "v1-portfolio-breakevens": "breakeven-max-gain-loss",
  "v1-portfolio-risk-profile": "breakeven-max-gain-loss",
  "v1-temporal-underlying-price": "temporal-simulation",
  "v1-temporal-portfolio-value": "temporal-simulation",
  "v1-temporal-portfolio-pnl": "temporal-simulation",
  "v1-temporal-final-result": "temporal-simulation",
  "v1-temporal-min-result": "temporal-simulation",
  "v1-temporal-max-result": "temporal-simulation",
  "v1-replay-selected-day": "temporal-simulation",
  "v1-replay-underlying-price": "temporal-simulation",
  "v1-replay-portfolio-value": "temporal-simulation",
  "v1-replay-pnl": "temporal-simulation",
  "v1-replay-return-percent": "temporal-simulation",
  "v1-replay-leg-value": "temporal-simulation",
  "v1-replay-leg-pnl": "temporal-simulation",
  "v1-replay-expiration-days": "temporal-simulation",
  "v1-replay-strike": "temporal-simulation",
  "v1-scenario-positive-count": "scenario-comparison",
  "v1-scenario-negative-count": "scenario-comparison",
  "v1-scenario-neutral-count": "scenario-comparison",
  "v1-scenario-dominant-pattern": "scenario-comparison",
  "v1-scenario-final-result": "scenario-comparison",
  "v1-scenario-return-percent": "scenario-comparison",
  "v1-scenario-max-drawdown-amount": "scenario-comparison",
  "v1-scenario-max-drawdown-percent": "scenario-comparison",
  "v1-monte-carlo-simulation-count": "v1-monte-carlo",
  "v1-monte-carlo-seed": "v1-monte-carlo",
  "v1-monte-carlo-drift-annual": "v1-monte-carlo",
  "v1-monte-carlo-volatility-annual": "v1-monte-carlo",
  "v1-monte-carlo-duration-days": "v1-monte-carlo",
  "v1-monte-carlo-profit-probability": "v1-monte-carlo",
  "v1-monte-carlo-loss-probability": "v1-monte-carlo",
  "v1-monte-carlo-average-result": "v1-monte-carlo",
  "v1-monte-carlo-median-result": "v1-monte-carlo",
  "v1-monte-carlo-percentile-5": "v1-monte-carlo",
  "v1-monte-carlo-percentile-95": "v1-monte-carlo",
  "v1-monte-carlo-histogram-count": "v1-monte-carlo",
  "v1-exercise-value": "exercise-vs-close",
  "v1-theoretical-close-value": "exercise-vs-close",
  "v1-exercise-close-difference": "exercise-vs-close",
  "v1-study-total-result": "return-projections-drawdown",
  "v1-study-return-percent": "return-projections-drawdown",
  "v1-study-monthly-projected-return": "return-projections-drawdown",
  "v1-study-annual-projected-return": "return-projections-drawdown",
  "v1-study-max-drawdown-amount": "return-projections-drawdown",
  "v1-study-max-drawdown-percent": "return-projections-drawdown",
  "v1-study-reinvestable-profit": "return-projections-drawdown",
  "v1-study-reinvestment-reference-price": "return-projections-drawdown",
  "v1-study-additional-assets": "return-projections-drawdown",
  "v1-study-reinvestment-remaining-cash": "return-projections-drawdown",
  "v1-study-initial-asset-quantity": "return-projections-drawdown",
  "v1-study-final-asset-quantity": "return-projections-drawdown",
  "v1-run-base-asset": "run-history-provenance",
  "v1-run-initial-price": "run-history-provenance",
  "v1-run-risk-free-rate": "run-history-provenance",
  "v1-run-temporal-point-count": "run-history-provenance",
  "v1-run-final-result": "run-history-provenance",
  "v1-run-min-result": "run-history-provenance",
  "v1-run-max-result": "run-history-provenance",
} as const satisfies Partial<Record<GuideMetricId, GuideTopicId>>;

const TASK_4_METRIC_IDS = Object.keys(EXPECTED_METRIC_TOPICS) as GuideMetricId[];
const LIMITATION_ID_SET = new Set<GuideTopicId>(LIMITATION_TOPIC_IDS);

function topicText(topic: GuideTopic): string {
  return JSON.stringify(topic).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

describe("V1 legacy calculation and global limitation guide content", () => {
  it("publishes exactly the eight V1 calculation topics and three limitation topics", () => {
    expect(LEGACY_CALCULATION_TOPICS.map((topic) => topic.id)).toEqual(LEGACY_TOPIC_IDS);
    expect(LIMITATION_TOPICS.map((topic) => topic.id)).toEqual(LIMITATION_TOPIC_IDS);
    expect(GUIDE_TOPICS.filter((topic) => REQUIRED_TOPIC_IDS.includes(topic.id))
      .map((topic) => topic.id)).toEqual(REQUIRED_TOPIC_IDS);
  });

  it("maps the visible V1 calculation inventory to exact topics", () => {
    const taskMetrics = GUIDE_METRICS.filter((metric) => TASK_4_METRIC_IDS.includes(metric.id));

    expect(Object.fromEntries(taskMetrics.map((metric) => [metric.id, metric.topicId])))
      .toEqual(EXPECTED_METRIC_TOPICS);
    expect(taskMetrics.every((metric) => metric.surface === "v1-legacy")).toBe(true);

    for (const metric of taskMetrics) {
      expect(findGuideTopic(metric.topicId)?.metrics).toContain(metric.id);
    }
  });

  it("explains the current V1 cost, payoff, range diagnostics, and breakevens", () => {
    const portfolio = topicText(findGuideTopic("portfolio-initial-cost-payoff") as GuideTopic);
    const bounds = topicText(findGuideTopic("breakeven-max-gain-loss") as GuideTopic);

    expect(portfolio).toContain("compra = +1");
    expect(portfolio).toContain("venda = -1");
    expect(portfolio).toContain("preco manual");
    expect(portfolio).toContain("preco teorico");
    expect(portfolio).toContain("preco de entrada");
    expect(portfolio).toContain("intrinseco - premio");
    expect(bounds).toContain("50% a 150%");
    expect(bounds).toContain("41 pontos");
    expect(bounds).toContain("interpolacao linear");
    expect(bounds).toContain("borda superior");
  });

  it("distinguishes the deterministic scenario path from temporal option marking", () => {
    const temporal = topicText(findGuideTopic("temporal-simulation") as GuideTopic);
    const scenarioTopic = findGuideTopic("scenario-comparison") as GuideTopic;
    const scenarios = topicText(scenarioTopic);

    expect(temporal).toContain("valor do dia - valor do dia 0");
    expect(temporal).toContain("black-scholes europeu");
    expect(temporal).toContain("dias restantes");
    expect(temporal).toContain("nao cria oscilacao aleatoria no preco do cenario");
    expect(scenarioTopic.settings).toEqual([]);
    expect(scenarios).toContain("μ = tendencia exibida / 100");
    expect(scenarios).toContain("μ / 365");
    expect(scenarios).toContain("choque");
    expect(scenarios).toContain("resultado final > 0");
    expect(scenarios).toContain("resultado final < 0");
    expect(scenarios).toContain("resultado final = 0");
  });

  it("keeps the scenario drawdown rule with the scenario-owned metrics", () => {
    const scenarios = topicText(findGuideTopic("scenario-comparison") as GuideTopic);

    expect(scenarios).toContain("capital usado = |custo inicial|");
    expect(scenarios).toContain(
      "drawdown em reais = maior(pico anterior de pnl - pnl do dia)",
    );
    expect(scenarios).toContain("drawdown percentual = drawdown em reais / capital usado");
  });

  it("states the exact V1 Monte Carlo path, probability, percentile, and histogram rules", () => {
    const monteCarloTopic = findGuideTopic("v1-monte-carlo") as GuideTopic;
    const monteCarlo = topicText(monteCarloTopic);
    const calculation = monteCarloTopic.blocks.calculation;

    expect(monteCarloTopic.settings).toEqual(["risk-free-rate"]);
    expect(monteCarlo).toContain("tendencia anual / 365");
    expect(monteCarlo).toContain("volatilidade anual / raiz quadrada de 365");
    expect(monteCarlo).toContain("- 0,5 × volatilidade diaria^2");
    expect(monteCarlo).toContain("resultado final > 0");
    expect(monteCarlo).toContain("resultado final < 0");
    expect(calculation?.formula).toContain("(N - 1) × p");
    expect(monteCarlo).toContain("interpolacao linear");
    expect(monteCarlo).toContain("contagem");
    expect(calculation?.formula).toContain(
      "estado_k = (1664525 × estado_(k-1) + 1013904223) mod 2^32",
    );
    expect(calculation?.formula).toContain("índice_p = (N - 1) × p");
    expect(calculation?.variables).toEqual(expect.arrayContaining([
      expect.objectContaining({
        symbol: "k",
        meaning: "passo ou atualização do gerador pseudoaleatório",
      }),
      expect.objectContaining({
        symbol: "N",
        meaning: "quantidade de resultados finais ordenados",
      }),
      expect.objectContaining({
        symbol: "p",
        meaning: "percentil desejado em razão decimal; por exemplo, 5% / 100 = 0,05",
        unit: "razão decimal",
      }),
    ]));
    expect(monteCarlo).toContain("valor_inferior");
    expect(monteCarlo).toContain("valor_superior");
    expect(monteCarlo).toContain("peso");
    expect(monteCarlo).toContain("pi");
    expect(monteCarlo).toContain("raiz quadrada");
    expect(monteCarlo).toContain("logaritmo natural");
    expect(monteCarlo).toContain("cosseno");
  });

  it("explains the seeded Box-Muller transformation that produces each normal shock", () => {
    const monteCarlo = topicText(findGuideTopic("v1-monte-carlo") as GuideTopic);

    expect(monteCarlo).toContain(
      "box-muller converte dois numeros uniformes u1 e u2 em um choque normal padrao z",
    );
    expect(monteCarlo).toContain(
      "z = sqrt(-2 × ln(u1)) × cos(2 × pi × u2)",
    );
    expect(monteCarlo).toContain("1664525");
    expect(monteCarlo).toContain("1013904223");
    expect(monteCarlo).toContain("2^32");
    expect(monteCarlo).toContain(
      "number.epsilon e a diferenca entre 1 e o proximo numero representavel acima de 1",
    );
    expect(monteCarlo).toContain("u1 = max(u, number.epsilon)");
    expect(monteCarlo).toContain("evitar ln(0)");
    expect(monteCarlo).not.toContain("menor numero positivo usado pelo javascript");
  });

  it("documents exercise, compounded projections, drawdown, and whole-unit reinvestment", () => {
    const exercise = topicText(findGuideTopic("exercise-vs-close") as GuideTopic);
    const returns = topicText(findGuideTopic("return-projections-drawdown") as GuideTopic);

    expect(exercise).toContain("max(preco do ativo - strike, 0)");
    expect(exercise).toContain("max(strike - preco do ativo, 0)");
    expect(exercise).toContain("encerramento - exercicio");
    expect(returns).toContain("resultado total / |custo inicial|");
    expect(returns).toContain("(1 + rentabilidade)^(dias alvo / dias do periodo) - 1");
    expect(returns).toContain("30 dias");
    expect(returns).toContain("365 dias");
    expect(returns).toContain("pico anterior de pnl - pnl do dia");
    expect(returns).toContain("parte inteira");
    expect(returns).toContain("apenas lucro positivo");
  });

  it("keeps saved-run provenance separate from the current temporal replay", () => {
    const history = topicText(findGuideTopic("run-history-provenance") as GuideTopic);

    expect(history).toContain("assumptionrevisionid");
    expect(history).toContain("taxa livre de risco salva");
    expect(history).toContain("curvas salvas");
    expect(history).toContain("nao recalcula");
    expect(history).toContain("replay navega na curva temporal atual");
    expect(history).toContain("nao transforma uma execucao salva em novo replay");
  });

  it("covers the global synthetic-study and model omissions without alarmist advice copy", () => {
    const limitations = LIMITATION_TOPICS.map(topicText).join(" ");
    const advice = topicText(findGuideTopic("not-investment-advice") as GuideTopic);

    expect(limitations).toContain("dados reais da b3");
    expect(limitations).toContain("impostos");
    expect(limitations).toContain("corretagem");
    expect(limitations).toContain("dividendos");
    expect(limitations).toContain("liquidez real");
    expect(limitations).toContain("slippage");
    expect(limitations).toContain("regra sintetica");
    expect(limitations).toContain("correlacoes empiricas");
    expect(limitations).toContain("calibracao");
    expect(limitations).toContain("login");
    expect(limitations).toContain("backend");
    expect(limitations).toContain("corretora");
    expect(advice).toContain("nao recomenda");
    expect(advice).toContain("estudo probabilistico e sintetico");
    expect(advice).not.toMatch(/alarm|perigo|ilegal|responsabil|juridic|obrigatori/);
  });

  it("links every V1 calculation topic to at least one global limitation", () => {
    for (const topic of LEGACY_CALCULATION_TOPICS) {
      expect(topic.relatedTopicIds.some((topicId) => LIMITATION_ID_SET.has(topicId))).toBe(true);
    }
  });

  it("leaves the complete guide registry without global audit findings", () => {
    expect(getDuplicateGuideTopicIds(GUIDE_TOPICS)).toEqual([]);
    expect(getBrokenGuideReferences(GUIDE_TOPICS)).toEqual([]);
    expect(getMissingMetricTopics(GUIDE_TOPICS, GUIDE_METRICS)).toEqual([]);
    expect(getIncompleteEditorialTopics(GUIDE_TOPICS)).toEqual([]);
  });
});
