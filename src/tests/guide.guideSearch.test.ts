import { describe, expect, it } from "vitest";
import { normalizeGuideSearchTerm, searchGuideTopics } from "../guide/guideSearch";
import type { GuideMetricInventoryItem, GuideTopic } from "../guide/guideTypes";

function createTopic(overrides: Partial<GuideTopic>): GuideTopic {
  return {
    id: "risk-free-rate",
    category: "settings",
    title: "Taxa livre de risco",
    summary: "A taxa anual usada nos calculos teoricos.",
    searchTerms: ["Selic", "juros"],
    surfaces: ["shared"],
    settings: ["risk-free-rate"],
    metrics: ["risk-free-rate-input"],
    relatedTopicIds: [],
    blocks: {
      inPlainWords: "Uma taxa usada como referencia.",
      whyItAppears: "Aparece nos calculos.",
      whatChanges: "Muda os resultados teoricos.",
      example: {
        title: "Exemplo",
        steps: ["Defina uma taxa."],
        conclusion: "O calculo usa a taxa definida.",
      },
      calculation: {
        formula: "Taxa anual informada manualmente",
        variables: [{ symbol: "r", meaning: "taxa", unit: "% ao ano" }],
        notes: ["Nao e uma cotacao ao vivo."],
      },
      limitations: ["E uma premissa sintetica."],
    },
    ...overrides,
  };
}

const topics = [
  createTopic({}),
  createTopic({
    id: "asset-volatility-annual",
    title: "Volatilidade anual",
    summary: "Uma medida de oscilação esperada.",
    searchTerms: ["variacao"],
    settings: ["asset-volatility-annual"],
    metrics: ["asset-volatility-annual-input"],
  }),
  createTopic({
    id: "synthetic-market",
    title: "Mercado sintetico",
    summary: "O preco e criado para estudo, sem dados reais.",
    searchTerms: ["preco de laboratorio"],
    settings: [],
    metrics: ["synthetic-market-price"],
  }),
] as const;

const metrics: readonly GuideMetricInventoryItem[] = [
  {
    id: "risk-free-rate-input",
    label: "Taxa Selic manual",
    surface: "shared",
    topicId: "risk-free-rate",
  },
  {
    id: "asset-volatility-annual-input",
    label: "Volatilidade efetiva",
    surface: "shared",
    topicId: "asset-volatility-annual",
  },
  {
    id: "synthetic-market-price",
    label: "Preco sugerido",
    surface: "v2-market",
    topicId: "synthetic-market",
  },
];

describe("searchGuideTopics", () => {
  it("returns no topics for an empty query", () => {
    expect(searchGuideTopics(topics, metrics, "   ")).toEqual([]);
  });

  it("finds the risk-free rate by title, search terms, accents, and case", () => {
    for (const query of ["Selic", "selic", "taxa livre de risco", "juros"]) {
      expect(searchGuideTopics(topics, metrics, query).map((topic) => topic.id)).toEqual([
        "risk-free-rate",
      ]);
    }
  });

  it("matches accents and case without depending on the original spelling", () => {
    for (const query of ["volatilidade", "VOLATILIDADE"]) {
      expect(searchGuideTopics(topics, metrics, query).map((topic) => topic.id)).toEqual([
        "asset-volatility-annual",
      ]);
    }
  });

  it("removes diacritics from both content and the query", () => {
    expect(searchGuideTopics(topics, metrics, "oscilacao").map((topic) => topic.id)).toEqual([
      "asset-volatility-annual",
    ]);
    expect(searchGuideTopics(topics, metrics, "cálculos").map((topic) => topic.id)).toEqual([
      "risk-free-rate",
    ]);
  });

  it("collapses repeated query spaces before searching", () => {
    expect(normalizeGuideSearchTerm(" taxa   livre  de risco ")).toBe("taxa livre de risco");
    expect(searchGuideTopics(topics, metrics, "taxa   livre  de risco").map((topic) => topic.id)).toEqual([
      "risk-free-rate",
    ]);
  });

  it("indexes summaries and metric labels", () => {
    expect(searchGuideTopics(topics, metrics, "dados reais").map((topic) => topic.id)).toEqual([
      "synthetic-market",
    ]);
    expect(searchGuideTopics(topics, metrics, "sugerido").map((topic) => topic.id)).toEqual([
      "synthetic-market",
    ]);
  });

  it("requires every normalized query token to be searchable", () => {
    expect(searchGuideTopics(topics, metrics, "taxa inexistente")).toEqual([]);
    expect(searchGuideTopics(topics, metrics, "taxa calculos").map((topic) => topic.id)).toEqual([
      "risk-free-rate",
    ]);
  });

  it("sorts ties by title and then id using code units", () => {
    const tieTopics = [
      createTopic({ id: "synthetic-market", title: "a", searchTerms: ["match"], metrics: [] }),
      createTopic({ id: "asset-volatility-annual", title: "A", searchTerms: ["match"], metrics: [] }),
      createTopic({ id: "risk-free-rate", title: "A", searchTerms: ["match"], metrics: [] }),
    ];

    expect(searchGuideTopics(tieTopics, [], "match").map((topic) => topic.id)).toEqual([
      "asset-volatility-annual",
      "risk-free-rate",
      "synthetic-market",
    ]);
  });

  it("does not mutate topics or metrics", () => {
    const before = structuredClone({ topics, metrics });

    searchGuideTopics(topics, metrics, "selic");

    expect({ topics, metrics }).toEqual(before);
  });
});
