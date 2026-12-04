export const GUIDED_SCENARIO_DISCLAIMER =
  "Cenario sintetico inspirado em contextos reais. Nao usa dados historicos reais nesta versao.";

export interface GuidedScenarioMetadata {
  scenarioId: string;
  title: string;
  context: string;
  expectedBehavior: string;
  marketBehavior: string;
  volatilityRead: string;
  usefulFor: string;
  eventMarker: string | null;
  disclaimer: string;
}

const guidedScenarioMetadataDefinitions: GuidedScenarioMetadata[] = [
  {
    scenarioId: "scenario-gradual_up",
    title: "Alta gradual tipo tendencia positiva",
    context: "Ambiente de melhora progressiva, sem choque unico dominante.",
    expectedBehavior: "Preco sobe aos poucos com volatilidade moderada.",
    marketBehavior: "Preco sobe aos poucos com volatilidade moderada.",
    volatilityRead: "Volatilidade moderada, sem salto pontual configurado.",
    usefulFor: "Testar estrategias que dependem de direcao positiva sustentada.",
    eventMarker: null,
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-explosive_up",
    title: "Alta forte tipo ciclo de commodities",
    context: "Ambiente de repricing rapido, comum em ciclos de euforia setorial.",
    expectedBehavior: "Preco sobe forte e a volatilidade permanece elevada.",
    marketBehavior: "Preco sobe forte e a volatilidade permanece elevada.",
    volatilityRead: "Volatilidade alta para observar sensibilidade de premio das opcoes.",
    usefulFor:
      "Testar calls compradas, travas de alta e estruturas que precisam de movimento rapido.",
    eventMarker: "Choque positivo no inicio do caminho.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-gradual_down",
    title: "Queda gradual tipo deterioracao de tendencia",
    context: "Ambiente de enfraquecimento progressivo do ativo.",
    expectedBehavior: "Preco cai aos poucos, sem panico imediato.",
    marketBehavior: "Preco cai aos poucos, sem panico imediato.",
    volatilityRead: "Volatilidade moderada, com foco em perda lenta de valor.",
    usefulFor: "Testar protecoes, puts e estrategias vulneraveis a perda lenta.",
    eventMarker: null,
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-sharp_drop",
    title: "Queda brusca tipo evento de estresse",
    context: "Ambiente de queda rapida causada por evento negativo.",
    expectedBehavior: "Preco sofre choque negativo e segue com volatilidade alta.",
    marketBehavior: "Preco sofre choque negativo e segue com volatilidade alta.",
    volatilityRead: "Volatilidade elevada depois do choque para estudar estresse.",
    usefulFor:
      "Testar protecao, margem de seguranca e fragilidade de venda de opcoes.",
    eventMarker: "Choque negativo no inicio do caminho.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-calm_sideways",
    title: "Mercado lateral calmo",
    context: "Ambiente sem direcao clara e com baixa oscilacao.",
    expectedBehavior: "Preco fica proximo ao inicial durante o periodo.",
    marketBehavior: "Preco fica proximo ao inicial durante o periodo.",
    volatilityRead: "Volatilidade baixa para observar carrego e passagem do tempo.",
    usefulFor: "Testar estrategias que dependem de carrego, tempo ou estabilidade.",
    eventMarker: null,
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-volatile_sideways",
    title: "Mercado lateral com volatilidade",
    context: "Ambiente sem tendencia definida, mas com oscilacoes relevantes.",
    expectedBehavior: "Preco alterna movimentos sem sair muito do intervalo.",
    marketBehavior: "Preco alterna movimentos sem sair muito do intervalo.",
    volatilityRead: "Volatilidade mais alta, com oscilacao pontual no caminho.",
    usefulFor: "Testar resistencia a ruido e impacto de volatilidade em opcoes.",
    eventMarker: "Oscilacao pontual no meio do caminho.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-crisis_recovery",
    title: "Choque de mercado tipo Covid",
    context: "Ambiente inspirado em queda forte seguida de recuperacao parcial.",
    expectedBehavior: "Preco cai com forca, volatilidade sobe e o caminho tenta se recuperar.",
    marketBehavior: "Preco cai com forca, volatilidade sobe e o caminho tenta se recuperar.",
    volatilityRead: "Volatilidade sobe no estresse e ajuda a revelar drawdown teorico.",
    usefulFor:
      "Testar drawdown, sobrevivencia da estrutura e capacidade de recuperacao.",
    eventMarker: "Choque negativo no inicio do periodo.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-vol_crush",
    title: "Queda de volatilidade pos-evento",
    context: "Ambiente depois de evento conhecido, quando a incerteza teorica diminui.",
    expectedBehavior: "Preco muda pouco e a volatilidade cai.",
    marketBehavior: "Preco muda pouco e a volatilidade cai.",
    volatilityRead: "Volatilidade reduzida ao longo do caminho para estudar vol crush.",
    usefulFor: "Testar estruturas sensiveis a queda de premio das opcoes.",
    eventMarker: "Reducao de volatilidade ao longo do caminho.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
];

export const GUIDED_SCENARIO_METADATA: readonly Readonly<GuidedScenarioMetadata>[] =
  Object.freeze(
    guidedScenarioMetadataDefinitions.map((metadata) => Object.freeze({ ...metadata })),
  );

export function getGuidedScenarioMetadata(
  scenarioId: string,
): GuidedScenarioMetadata {
  const metadata = GUIDED_SCENARIO_METADATA.find(
    (candidate) => candidate.scenarioId === scenarioId,
  );

  if (!metadata) {
    throw new Error(`Unknown guided scenario metadata: ${scenarioId}`);
  }

  return { ...metadata };
}
