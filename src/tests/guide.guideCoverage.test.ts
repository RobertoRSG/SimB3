import { describe, expect, it } from "vitest";
import {
  getBrokenGuideReferences,
  getDuplicateGuideMetricIds,
  getDuplicateGuideTopicIds,
  getIncompatibleGuideMetricSurfaces,
  getIncompleteEditorialTopics,
  getInvalidGuideTopicRouteIds,
  getMissingGuideTopicRoutes,
  getMissingMetricTopics,
  getUninventoriedTopicMetrics,
  getUnexpectedGuideTopicRouteIds,
} from "../guide/guideCoverage";
import { GUIDE_METRICS } from "../guide/guideMetricInventory";
import { GUIDE_TOPICS } from "../guide/guideCatalog";
import { GUIDE_TOPIC_SECTION } from "../guide/guideTopicRoutes";
import { GUIDE_TOPIC_IDS } from "../guide/guideTypes";
import type {
  GuideMetricInventoryItem,
  GuideTopic,
  GuideTopicId,
  GuideTopicRouteMap,
} from "../guide/guideTypes";

function createTopic(overrides: Partial<GuideTopic> = {}): GuideTopic {
  return {
    id: "risk-free-rate",
    category: "settings",
    title: "Taxa livre de risco",
    summary: "Taxa usada como premissa nos calculos.",
    searchTerms: ["Selic"],
    surfaces: ["shared"],
    settings: ["risk-free-rate"],
    metrics: ["risk-free-rate-input"],
    relatedTopicIds: [],
    blocks: {
      inPlainWords: "Uma taxa de referencia informada pela pessoa usuaria.",
      whyItAppears: "Ela aparece nos calculos teoricos.",
      whatChanges: "Ela muda valores teoricos futuros.",
      example: {
        title: "Uma configuracao simples",
        steps: ["Informe a taxa anual."],
        conclusion: "O estudo usa a taxa informada.",
      },
      calculation: {
        formula: "Taxa anual informada manualmente",
        variables: [{ symbol: "r", meaning: "taxa anual", unit: "% ao ano" }],
        notes: ["Nao e uma cotacao em tempo real."],
      },
      limitations: ["A taxa e uma premissa do estudo."],
    },
    ...overrides,
  };
}

function createMetric(overrides: Partial<GuideMetricInventoryItem> = {}): GuideMetricInventoryItem {
  return {
    id: "risk-free-rate-input",
    label: "Taxa Selic manual",
    surface: "shared",
    topicId: "risk-free-rate",
    ...overrides,
  };
}

describe("guide coverage audits", () => {
  it("returns duplicate topic IDs in stable code-unit order", () => {
    const result = getDuplicateGuideTopicIds([
      createTopic({ id: "synthetic-market" }),
      createTopic({ id: "asset-volatility-annual" }),
      createTopic({ id: "synthetic-market" }),
      createTopic({ id: "asset-volatility-annual" }),
    ]);

    expect(result).toEqual(["asset-volatility-annual", "synthetic-market"]);
  });

  it("returns duplicate metric IDs in stable code-unit order", () => {
    const result = getDuplicateGuideMetricIds([
      createMetric({ id: "synthetic-market-price", label: "Preco sugerido" }),
      createMetric(),
      createMetric({ id: "synthetic-market-price", label: "Outro preco sugerido" }),
      createMetric(),
    ]);

    expect(result).toEqual(["risk-free-rate-input", "synthetic-market-price"]);
  });

  it("reports broken related-topic references without throwing", () => {
    expect(getBrokenGuideReferences([
      createTopic({ relatedTopicIds: ["synthetic-market"] }),
    ])).toEqual(["risk-free-rate -> synthetic-market"]);
  });

  it("reports metrics whose topic is missing or does not declare the metric", () => {
    const topics = [createTopic({ metrics: [] })];
    const metrics = [
      createMetric(),
      createMetric({
        id: "synthetic-market-price",
        label: "Preco sugerido",
        surface: "v2-market",
        topicId: "synthetic-market",
      }),
    ];

    expect(getMissingMetricTopics(topics, metrics)).toEqual([
      "risk-free-rate-input",
      "synthetic-market-price",
    ]);
  });

  it("reports topic metrics absent from the inventory or associated to another topic", () => {
    const topics = [createTopic({ metrics: ["risk-free-rate-input", "synthetic-market-price"] })];

    expect(getUninventoriedTopicMetrics(topics, [createMetric()])).toEqual([
      "synthetic-market-price",
    ]);
    expect(getUninventoriedTopicMetrics(topics, [
      createMetric(),
      createMetric({
        id: "synthetic-market-price",
        label: "Preco sugerido",
        surface: "v2-market",
        topicId: "synthetic-market",
      }),
    ])).toEqual(["synthetic-market-price"]);
  });

  it("reports inventory metrics whose surface is absent from the owning topic", () => {
    expect(getIncompatibleGuideMetricSurfaces([
      createTopic({ surfaces: ["shared"], metrics: ["risk-free-rate-input"] }),
    ], [createMetric({ surface: "v2-market" })])).toEqual(["risk-free-rate-input"]);
  });

  it("reports empty editorial blocks and duplicate normalized search terms", () => {
    const incomplete = createTopic({
      title: " ",
      searchTerms: ["  "],
      surfaces: [],
      blocks: {
        inPlainWords: "",
        whyItAppears: "",
        whatChanges: "",
        example: { title: "", steps: [], conclusion: "" },
        calculation: { formula: "", variables: [], notes: [] },
        limitations: [],
      },
    });
    const repeatedSearchTerm = createTopic({
      id: "asset-volatility-annual",
      searchTerms: ["Volatilidade", "volatilidade"],
    });

    expect(getIncompleteEditorialTopics([incomplete, repeatedSearchTerm])).toEqual([
      "asset-volatility-annual",
      "risk-free-rate",
    ]);
  });

  it("detects missing topic routes and route IDs that cannot match a topic", () => {
    const partialRoutes = {
      "risk-free-rate": "understand",
      "unknown-topic": "calculations",
    } as unknown as GuideTopicRouteMap;

    expect(getMissingGuideTopicRoutes([
      createTopic({ id: "synthetic-market" }),
      createTopic({ id: "asset-volatility-annual" }),
    ], partialRoutes)).toEqual([
      "asset-volatility-annual",
      "synthetic-market",
    ]);
    expect(getUnexpectedGuideTopicRouteIds(partialRoutes)).toEqual(["unknown-topic"]);
  });

  it("reports a known route ID with an invalid section as a stable mismatch", () => {
    const invalidSectionRoutes = {
      ...GUIDE_TOPIC_SECTION,
      "risk-free-rate": "invalid-section",
    } as unknown as GuideTopicRouteMap;

    expect(getInvalidGuideTopicRouteIds(invalidSectionRoutes)).toEqual(["risk-free-rate"]);
    expect(getMissingGuideTopicRoutes([createTopic()], invalidSectionRoutes)).toEqual(["risk-free-rate"]);
    expect(() => getInvalidGuideTopicRouteIds(invalidSectionRoutes)).not.toThrow();
  });

  it("provides one lightweight route for every typed topic ID", () => {
    const topicPlaceholders = GUIDE_TOPIC_IDS.map((id: GuideTopicId) => createTopic({ id }));

    expect(getMissingGuideTopicRoutes(topicPlaceholders, GUIDE_TOPIC_SECTION)).toEqual([]);
    expect(getUnexpectedGuideTopicRouteIds(GUIDE_TOPIC_SECTION)).toEqual([]);
  });

  it("does not throw when a persisted registry is structurally incomplete", () => {
    const incompleteTopics = [{ id: "risk-free-rate" }] as unknown as GuideTopic[];
    const incompleteMetrics = [{ id: "risk-free-rate-input" }] as unknown as GuideMetricInventoryItem[];

    expect(() => getDuplicateGuideTopicIds(null as unknown as GuideTopic[])).not.toThrow();
    expect(() => getBrokenGuideReferences(incompleteTopics)).not.toThrow();
    expect(() => getMissingMetricTopics(null as unknown as GuideTopic[], incompleteMetrics)).not.toThrow();
    expect(() => getIncompleteEditorialTopics(incompleteTopics)).not.toThrow();
    expect(() => getMissingGuideTopicRoutes(incompleteTopics, null as unknown as GuideTopicRouteMap)).not.toThrow();
    expect(() => getInvalidGuideTopicRouteIds(null as unknown as GuideTopicRouteMap)).not.toThrow();
    expect(() => getUnexpectedGuideTopicRouteIds(null as unknown as GuideTopicRouteMap)).not.toThrow();
  });

  it("leaves a valid registry without audit findings", () => {
    const riskFreeRate = createTopic({ relatedTopicIds: ["synthetic-market"] });
    const syntheticMarket = createTopic({
      id: "synthetic-market",
      title: "Mercado sintetico",
      surfaces: ["v2-market"],
      metrics: ["synthetic-market-price"],
      relatedTopicIds: ["risk-free-rate"],
    });
    const metrics = [
      createMetric(),
      createMetric({
        id: "synthetic-market-price",
        label: "Preco sugerido",
        surface: "v2-market",
        topicId: "synthetic-market",
      }),
    ];

    expect(getDuplicateGuideTopicIds([riskFreeRate, syntheticMarket])).toEqual([]);
    expect(getDuplicateGuideMetricIds(GUIDE_METRICS)).toEqual([]);
    expect(getBrokenGuideReferences([riskFreeRate, syntheticMarket])).toEqual([]);
    expect(getMissingMetricTopics([riskFreeRate, syntheticMarket], metrics)).toEqual([]);
    expect(getUninventoriedTopicMetrics([riskFreeRate, syntheticMarket], metrics)).toEqual([]);
    expect(getIncompatibleGuideMetricSurfaces([riskFreeRate, syntheticMarket], metrics)).toEqual([]);
    expect(getIncompleteEditorialTopics([riskFreeRate, syntheticMarket])).toEqual([]);
    expect(getMissingGuideTopicRoutes([riskFreeRate, syntheticMarket], GUIDE_TOPIC_SECTION)).toEqual([]);
    expect(getUnexpectedGuideTopicRouteIds(GUIDE_TOPIC_SECTION)).toEqual([]);
  });

  it("keeps the complete catalog and inventory bidirectionally associated on compatible surfaces", () => {
    expect(getUninventoriedTopicMetrics(GUIDE_TOPICS, GUIDE_METRICS)).toEqual([]);
    expect(getIncompatibleGuideMetricSurfaces(GUIDE_TOPICS, GUIDE_METRICS)).toEqual([]);
  });
});
