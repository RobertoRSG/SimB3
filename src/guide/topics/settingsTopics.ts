import type { GuideTopic } from "../guideTypes";

export const SETTINGS_TOPICS = [
  {
    id: "risk-free-rate",
    category: "settings",
    title: "Taxa livre de risco",
    summary: "Taxa de juros anual informada manualmente para cálculos teóricos futuros.",
    searchTerms: ["juros", "taxa livre de risco", "Selic", "taxa anual", "precificação"],
    surfaces: ["shared", "v2-options", "v2-risk", "v1-legacy"],
    settings: ["risk-free-rate"],
    metrics: ["risk-free-rate-input"],
    relatedTopicIds: ["asset-volatility-annual", "reserved-future", "seed-reproducibility"],
    blocks: {
      inPlainWords:
        "É uma taxa de juros de referência que você informa para esta simulação. O valor é manual e não é buscado na Selic real nem em outra fonte externa.",
      whyItAppears:
        "A aplicação usa essa taxa principalmente na precificação teórica das opções e nas novas projeções de risco que partem do estado atual.",
      whatChanges:
        "Uma alteração passa a valer nos próximos dias e nos cálculos futuros da simulação atual. O histórico confirmado, as cotações já salvas e outras simulações não mudam.",
      example: {
        title: "Taxa manual em uma opção sintética",
        steps: [
          "A simulação usa 10,5% ao ano.",
          "Você aplica 12% ao ano para os próximos dias.",
          "Uma nova cotação teórica de opção sintética usa 12%; a cotação confirmada ontem continua igual.",
        ],
        conclusion: "A taxa muda uma premissa do estudo futuro, não reescreve o passado.",
      },
      calculation: {
        formula: "r = taxa anual digitada (%) / 100",
        variables: [
          { symbol: "r", meaning: "taxa anual em formato decimal usada pelo cálculo", unit: "1/ano" },
          { symbol: "taxa anual digitada", meaning: "valor mostrado e editado na central", unit: "% ao ano" },
        ],
        notes: [
          "Exemplo: 10,5% ao ano é convertido em r = 0,105.",
          "O tempo das opções é expresso em anos, normalmente como dias restantes / 365.",
        ],
      },
      limitations: [
        "Não representa a Selic atual nem uma taxa garantida.",
        "Não altera diretamente os candles do mercado sintético.",
        "É uma premissa de estudo, sem recomendação de valor.",
      ],
    },
  },
  {
    id: "asset-volatility-annual",
    category: "settings",
    title: "Volatilidade anual do ativo",
    summary: "Premissa anual que controla a intensidade das oscilações futuras do ativo sintético.",
    searchTerms: ["volatilidade", "oscilação", "sigma", "incerteza", "percentual anual"],
    surfaces: ["shared", "v2-market", "v2-options", "v2-risk"],
    settings: ["asset-volatility-annual"],
    metrics: ["asset-volatility-annual-input"],
    relatedTopicIds: ["synthetic-market", "market-candle-ohlc", "scenario-shocks"],
    blocks: {
      inPlainWords:
        "Volatilidade indica o quanto o preço pode oscilar. Um valor maior cria movimentos sintéticos mais intensos para cima e para baixo.",
      whyItAppears:
        "Ela participa da geração de novos candles, das novas cotações teóricas de opções e das novas projeções de risco da carteira.",
      whatChanges:
        "A unidade é % ao ano. A mudança vale nos próximos dias e em novos cálculos; o histórico confirmado, candles já revelados e resultados salvos não mudam.",
      example: {
        title: "Oscilação futura de PETR4 sintética",
        steps: [
          "PETR4 sintética está configurada com 28% ao ano.",
          "Você aplica 40% ao ano a partir do próximo dia.",
          "Novos caminhos podem ficar mais espalhados, mas os candles confirmados permanecem intactos.",
        ],
        conclusion: "O valor regula a dispersão do estudo; não determina uma direção.",
      },
      calculation: {
        formula: "σ_ativo = volatilidade_exibida_ativo / 100; σ_cenário = volatilidade_exibida_cenário / 100; σ_cenário_ajustada = max(0, σ_cenário × (1 + ajuste)); σ_efetiva = max(0,0001, (σ_ativo + σ_cenário_ajustada) / 2)",
        variables: [
          { symbol: "volatilidade_exibida_ativo", meaning: "volatilidade mostrada para o ativo", unit: "% a.a." },
          { symbol: "volatilidade_exibida_cenário", meaning: "volatilidade mostrada para o cenário", unit: "% a.a." },
          { symbol: "σ_ativo", meaning: "volatilidade anual do ativo convertida para o motor", unit: "1/ano" },
          { symbol: "σ_cenário", meaning: "volatilidade anual do cenário convertida para o motor", unit: "1/ano" },
          { symbol: "ajuste", meaning: "mudança proporcional de volatilidade definida pelo cenário", unit: "razão decimal" },
          { symbol: "σ_efetiva", meaning: "volatilidade anual decimal gravada no candle", unit: "1/ano" },
        ],
        notes: [
          "A interface mostra % a.a.; o motor usa razão decimal em 1/ano.",
          "O motor atual usa a média da volatilidade anual do ativo e da volatilidade anual do cenário já ajustada.",
          "No motor, o piso interno 0,0001 = 0,01% a.a.; não significa 0,0001%.",
          "Na difusão diária, σ_efetiva é dividida por √365.",
        ],
      },
      limitations: [
        "Não é volatilidade observada na B3 nem calibrada com dados reais.",
        "Mais volatilidade não significa necessariamente ganho ou perda.",
        "É uma premissa sintética de estudo, sem faixa recomendada.",
      ],
    },
  },
  {
    id: "asset-drift-annual",
    category: "settings",
    title: "Tendência anual do ativo",
    summary: "Premissa anual de direção média, também chamada de drift no bloco técnico.",
    searchTerms: ["tendência anual", "drift", "direção média", "inclinação", "crescimento sintético"],
    surfaces: ["shared", "v2-market", "v2-risk"],
    settings: ["asset-drift-annual"],
    metrics: ["asset-drift-annual-input"],
    relatedTopicIds: ["synthetic-market", "scenario-shocks", "reserved-future"],
    blocks: {
      inPlainWords:
        "Tendência anual é a direção média usada para gerar preços futuros. Positiva inclina o estudo para cima; negativa, para baixo; as oscilações continuam existindo.",
      whyItAppears:
        "Ela entra na geração dos próximos fechamentos sintéticos e nas novas projeções que usam as premissas vigentes do ativo.",
      whatChanges:
        "A unidade é % ao ano. A alteração vale nos próximos dias da simulação atual; o histórico confirmado e os preços já revelados permanecem iguais.",
      example: {
        title: "Nova tendência para VALE3 sintética",
        steps: [
          "VALE3 sintética usa tendência de 8% ao ano.",
          "Você aplica -5% ao ano para o futuro.",
          "Os próximos fechamentos passam a usar a nova inclinação, junto do cenário e dos choques aleatórios.",
        ],
        conclusion: "A tendência orienta a média do caminho, mas não fixa o resultado de cada dia.",
      },
      calculation: {
        formula: "μ_ativo = tendência_exibida_ativo / 100; μ_cenário = tendência_exibida_cenário / 100; μ_dia = (μ_ativo + μ_cenário) / 365",
        variables: [
          { symbol: "tendência_exibida_ativo", meaning: "tendência mostrada para o ativo", unit: "% a.a." },
          { symbol: "tendência_exibida_cenário", meaning: "tendência mostrada para o cenário", unit: "% a.a." },
          { symbol: "μ_ativo", meaning: "tendência anual do ativo convertida para o motor", unit: "1/ano" },
          { symbol: "μ_cenário", meaning: "tendência anual do cenário convertida para o motor", unit: "1/ano" },
          { symbol: "μ_dia", meaning: "parcela diária de tendência usada no fechamento", unit: "1/dia" },
        ],
        notes: [
          "A interface mostra % a.a.; o motor usa razão decimal em 1/ano.",
          "O motor soma a tendência do ativo e a do cenário; não calcula uma média entre elas.",
          "O fechamento também inclui volatilidade, choque aleatório e eventual choque de cenário.",
        ],
      },
      limitations: [
        "Não é previsão de retorno nem estimativa baseada em histórico real.",
        "Um drift positivo ainda pode produzir dias de baixa.",
        "É uma premissa sintética de estudo, sem recomendação de valor.",
      ],
    },
  },
] satisfies readonly GuideTopic[];
