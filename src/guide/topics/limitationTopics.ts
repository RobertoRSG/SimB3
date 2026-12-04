import type { GuideTopic } from "../guideTypes";

export const LIMITATION_TOPICS = [
  {
    id: "synthetic-study-limitations",
    category: "limitations",
    title: "Limites do estudo sintético",
    summary:
      "Delimita o que preços, caminhos, cenários e probabilidades sintéticos representam dentro do simulador.",
    searchTerms: [
      "dados sintéticos",
      "sem dados reais da B3",
      "cenário teórico",
      "limites do simulador",
      "premissas manuais",
    ],
    surfaces: ["shared"],
    settings: [],
    metrics: [],
    relatedTopicIds: [
      "synthetic-market",
      "scenario-comparison",
      "v1-monte-carlo",
      "operational-risk-paths",
      "model-omissions",
      "not-investment-advice",
    ],
    blocks: {
      inPlainWords:
        "O simulador é um laboratório local. Ele usa preços, caminhos e resultados sintéticos para mostrar consequências das premissas informadas.",
      whyItAppears:
        "O aviso acompanha cálculos V1 e V2 porque tickers conhecidos podem parecer cotações ao vivo, embora o ponto de partida seja uma referência datada e os caminhos sejam sintéticos.",
      whatChanges:
        "Mudar preço inicial, tendência, volatilidade, taxa, cenário ou seed muda o estudo. Nenhuma dessas entradas é atualizada automaticamente por cotações ao vivo da B3.",
      example: {
        title: "Mesmo ticker, outra premissa",
        steps: [
          "Use PETR4 sintética com o preço inicial de referência e volatilidade de 30% ao ano.",
          "Troque a volatilidade para 45% e gere novamente os caminhos possíveis.",
          "Os resultados mudam porque a premissa mudou, não porque houve nova cotação na bolsa.",
        ],
        conclusion:
          "A comparação ajuda a estudar sensibilidade, sem reproduzir o mercado ao vivo.",
      },
      calculation: {
        formula:
          "Resultado sintético = função das posições confirmadas e das premissas informadas no projeto",
        variables: [
          { symbol: "posições", meaning: "pernas ou saldos mantidos no estudo", unit: "quantidades sintéticas" },
          { symbol: "premissas", meaning: "preços, taxa, tendência, volatilidade, cenário e seed aplicáveis", unit: "unidades de cada entrada" },
          { symbol: "resultado", meaning: "valor calculado pelo motor correspondente", unit: "R$ ou %" },
        ],
        notes: [
          "A V1 e a V2 não consultam cotações ao vivo da B3.",
          "Os caminhos não são previsão, garantia ou amostra observada do futuro.",
          "Repetir a seed reproduz o gerador sintético; não reproduz um pregão real.",
        ],
      },
      limitations: [
        "Não há calibração automática com séries históricas, superfície de volatilidade ou eventos corporativos.",
        "Nomes e referências iniciais de ativos reais não transformam os caminhos sintéticos em dados de mercado ao vivo.",
        "Probabilidades valem somente para as premissas e regras do modelo usado.",
      ],
    },
  },
  {
    id: "model-omissions",
    category: "limitations",
    title: "Custos, mercado real e itens não modelados",
    summary:
      "Reúne custos, eventos, infraestrutura e comportamentos reais que ficam fora dos motores atuais.",
    searchTerms: [
      "impostos e corretagem",
      "dividendos",
      "liquidez e slippage",
      "correlações empíricas",
      "sem backend",
      "sem corretora",
    ],
    surfaces: ["shared"],
    settings: [],
    metrics: [],
    relatedTopicIds: [
      "synthetic-study-limitations",
      "limit-order-execution",
      "common-factor-dependence",
      "exercise-vs-close",
      "return-projections-drawdown",
    ],
    blocks: {
      inPlainWords:
        "O resultado calculado não tenta reproduzir todos os custos, eventos e restrições de uma operação real.",
      whyItAppears:
        "Sem esta lista, um valor teórico poderia ser confundido com resultado líquido, preço executável ou capacidade operacional real.",
      whatChanges:
        "Esses itens não mudam os números atuais porque não entram no motor. Incluí-los exigiria novas regras, dados e validação de produto.",
      example: {
        title: "Resultado antes de custos reais",
        steps: [
          "Um cenário sintético termina com R$ 500,00 de resultado calculado.",
          "O motor não subtrai impostos, corretagem ou outros custos operacionais reais.",
          "Também não acrescenta dividendos, juros sobre capital próprio ou eventos corporativos.",
        ],
        conclusion:
          "R$ 500,00 é o resultado do modelo atual, não um resultado líquido de mercado.",
      },
      calculation: {
        formula:
          "Resultado exibido = resultado do motor sintético; ajustes reais omitidos = 0 dentro do modelo atual",
        variables: [
          { symbol: "resultado do motor", meaning: "valor calculado pelas regras documentadas do simulador", unit: "R$ ou %" },
          { symbol: "ajustes reais omitidos", meaning: "custos, proventos, fricções e restrições fora do escopo", unit: "não calculado" },
        ],
        notes: [
          "Não entram impostos, corretagem, emolumentos, dividendos, juros sobre capital próprio ou eventos corporativos.",
          "Não há liquidez real, spread real, fila, contraparte, execução parcial ou slippage. A regra sintética de gap e toque da V2 não substitui esses mecanismos.",
          "A dependência entre ativos não usa correlações empíricas, e os parâmetros não recebem calibração automática em mercado.",
          "Não há login, backend, conexão com corretora ou execução de ordens reais.",
        ],
      },
      limitations: [
        "Margem, garantia e risco operacional de corretora também não são calculados como no mercado real.",
        "A lista descreve o produto atual e não promete a inclusão futura desses itens.",
        "Uma regra sintética pode ser útil para comparação interna sem representar microestrutura de mercado.",
      ],
    },
  },
  {
    id: "not-investment-advice",
    category: "limitations",
    title: "Leitura para estudo, não recomendação",
    summary:
      "Orienta uma leitura simples: a aplicação compara consequências sintéticas e deixa a decisão fora do simulador.",
    searchTerms: [
      "não é recomendação",
      "estudo probabilístico",
      "sem indicação de compra",
      "sem indicação de venda",
      "comparar premissas",
    ],
    surfaces: ["shared"],
    settings: [],
    metrics: [],
    relatedTopicIds: [
      "synthetic-study-limitations",
      "model-omissions",
      "scenario-comparison",
      "v1-monte-carlo",
      "operational-risk-paths",
    ],
    blocks: {
      inPlainWords:
        "A aplicação não oferece indicação para compra, venda, exercício, encerramento ou escolha de estratégia. Ela organiza um estudo probabilístico e sintético.",
      whyItAppears:
        "Cores, percentuais e leituras resumidas facilitam comparar cenários, mas não avaliam objetivos pessoais nem condições completas de mercado.",
      whatChanges:
        "Mudar uma premissa mostra outra consequência matemática. O simulador não classifica o novo valor como escolha certa ou errada.",
      example: {
        title: "Comparação sem indicação",
        steps: [
          "Um cenário termina positivo e outro termina negativo para a mesma carteira.",
          "Observe quais premissas e trechos produziram cada resultado.",
          "Use a diferença para formular novas perguntas dentro do laboratório.",
        ],
        conclusion:
          "O painel ajuda a entender o estudo; ele não recomenda uma ação de investimento.",
      },
      calculation: {
        formula:
          "Saída exibida = consequência das entradas sintéticas; recomendação de investimento = não produzida",
        variables: [
          { symbol: "entradas sintéticas", meaning: "carteira, preços, cenários e premissas do estudo", unit: "unidades de cada entrada" },
          { symbol: "saída exibida", meaning: "métrica, curva ou comparação calculada", unit: "R$, % ou classificação descritiva" },
        ],
        notes: [
          "Textos como positivo, negativo, favorável ou risco elevado descrevem resultados do modelo.",
          "A ferramenta não conhece patrimônio externo, objetivos, prazo pessoal ou tolerância individual.",
          "A leitura mais útil é comparar premissas e limitações antes de tirar conclusões sobre o próprio estudo.",
        ],
      },
      limitations: [
        "O simulador não substitui dados reais, análise individual ou execução por instituição autorizada.",
        "Nenhuma métrica garante que um comportamento sintético ocorrerá no mercado.",
        "O conteúdo explica o produto e não seleciona parâmetros ou estratégias para a pessoa usuária.",
      ],
    },
  },
] satisfies readonly GuideTopic[];
