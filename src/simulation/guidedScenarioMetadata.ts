export const GUIDED_SCENARIO_DISCLAIMER =
  "Cenário sintético inspirado em contextos reais. Não usa dados históricos reais nesta versão.";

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
    title: "Alta gradual tipo tendência positiva",
    context: "Ambiente de melhora progressiva, sem choque único dominante.",
    expectedBehavior: "Preço sobe aos poucos com volatilidade moderada.",
    marketBehavior: "Preço sobe aos poucos com volatilidade moderada.",
    volatilityRead: "Volatilidade moderada, sem salto pontual configurado.",
    usefulFor: "Testar estratégias que dependem de direção positiva sustentada.",
    eventMarker: null,
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-explosive_up",
    title: "Alta forte tipo ciclo de commodities",
    context: "Ambiente de repricing rápido, comum em ciclos de euforia setorial.",
    expectedBehavior: "Preço sobe forte e a volatilidade permanece elevada.",
    marketBehavior: "Preço sobe forte e a volatilidade permanece elevada.",
    volatilityRead: "Volatilidade alta para observar sensibilidade de prêmio das opções.",
    usefulFor:
      "Testar calls compradas, travas de alta e estruturas que precisam de movimento rápido.",
    eventMarker: "Choque positivo no início do caminho.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-gradual_down",
    title: "Queda gradual tipo deterioração de tendência",
    context: "Ambiente de enfraquecimento progressivo do ativo.",
    expectedBehavior: "Preço cai aos poucos, sem pânico imediato.",
    marketBehavior: "Preço cai aos poucos, sem pânico imediato.",
    volatilityRead: "Volatilidade moderada, com foco em perda lenta de valor.",
    usefulFor: "Testar proteções, puts e estratégias vulneráveis a perda lenta.",
    eventMarker: null,
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-sharp_drop",
    title: "Queda brusca tipo evento de estresse",
    context: "Ambiente de queda rápida causada por evento negativo.",
    expectedBehavior: "Preço sofre choque negativo e segue com volatilidade alta.",
    marketBehavior: "Preço sofre choque negativo e segue com volatilidade alta.",
    volatilityRead: "Volatilidade elevada depois do choque para estudar estresse.",
    usefulFor:
      "Testar proteção, margem de segurança e fragilidade de venda de opções.",
    eventMarker: "Choque negativo no início do caminho.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-calm_sideways",
    title: "Mercado lateral calmo",
    context: "Ambiente sem direção clara e com baixa oscilação.",
    expectedBehavior: "Preço fica próximo ao inicial durante o período.",
    marketBehavior: "Preço fica próximo ao inicial durante o período.",
    volatilityRead: "Volatilidade baixa para observar carrego e passagem do tempo.",
    usefulFor: "Testar estratégias que dependem de carrego, tempo ou estabilidade.",
    eventMarker: null,
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-volatile_sideways",
    title: "Mercado lateral com volatilidade",
    context: "Ambiente sem tendência definida, mas com oscilações relevantes.",
    expectedBehavior: "Preço alterna movimentos sem sair muito do intervalo.",
    marketBehavior: "Preço alterna movimentos sem sair muito do intervalo.",
    volatilityRead: "Volatilidade mais alta, com oscilação pontual no caminho.",
    usefulFor: "Testar resistência a ruído e impacto de volatilidade em opções.",
    eventMarker: "Oscilação pontual no meio do caminho.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-crisis_recovery",
    title: "Choque de mercado tipo Covid",
    context: "Ambiente inspirado em queda forte seguida de recuperação parcial.",
    expectedBehavior: "Preço cai com força, volatilidade sobe e o caminho tenta se recuperar.",
    marketBehavior: "Preço cai com força, volatilidade sobe e o caminho tenta se recuperar.",
    volatilityRead: "Volatilidade sobe no estresse e ajuda a revelar drawdown teórico.",
    usefulFor:
      "Testar drawdown, sobrevivência da estrutura e capacidade de recuperação.",
    eventMarker: "Choque negativo no início do período.",
    disclaimer: GUIDED_SCENARIO_DISCLAIMER,
  },
  {
    scenarioId: "scenario-vol_crush",
    title: "Queda de volatilidade pós-evento",
    context: "Ambiente depois de evento conhecido, quando a incerteza teórica diminui.",
    expectedBehavior: "Preço muda pouco e a volatilidade cai.",
    marketBehavior: "Preço muda pouco e a volatilidade cai.",
    volatilityRead: "Volatilidade reduzida ao longo do caminho para estudar vol crush.",
    usefulFor: "Testar estruturas sensíveis a queda de prêmio das opções.",
    eventMarker: "Redução de volatilidade ao longo do caminho.",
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
