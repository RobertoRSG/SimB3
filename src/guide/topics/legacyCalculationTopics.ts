import type { GuideTopic } from "../guideTypes";

export const LEGACY_CALCULATION_TOPICS = [
  {
    id: "portfolio-initial-cost-payoff",
    category: "calculations",
    title: "Custo inicial, resultado atual e payoff",
    summary:
      "Explica como a V1 soma o custo das pernas e calcula o resultado da carteira para um preço no vencimento.",
    searchTerms: [
      "custo inicial",
      "payoff",
      "resultado no preço atual",
      "preço usado",
      "curva no vencimento",
    ],
    surfaces: ["v1-legacy"],
    settings: [],
    metrics: [
      "v1-portfolio-initial-cost",
      "v1-portfolio-payoff-current-price",
      "v1-portfolio-current-result",
      "v1-portfolio-leg-count",
      "v1-payoff-expiration-price",
      "v1-payoff-result",
    ],
    relatedTopicIds: [
      "breakeven-max-gain-loss",
      "exercise-vs-close",
      "synthetic-study-limitations",
      "model-omissions",
    ],
    blocks: {
      inPlainWords:
        "Custo inicial é a soma do que cada perna paga ou recebe no começo. Payoff é o lucro ou prejuízo teórico no vencimento para um preço final do ativo.",
      whyItAppears:
        "A V1 mostra Custo inicial e Payoff no preço atual no Resumo. A Leitura da estratégia chama o mesmo payoff de Resultado no preço atual, e o gráfico repete a conta para vários preços de vencimento.",
      whatChanges:
        "Quantidade, compra ou venda, preço de entrada, prêmio e strike mudam a soma. Em opções, o preço usado segue esta ordem: preço manual, se houver; depois preço teórico; por fim preço de entrada.",
      example: {
        title: "Ação e call compradas",
        steps: [
          "Compre 100 ações sintéticas a R$ 32,00 e 100 calls com strike de R$ 35,00 e prêmio de R$ 1,50.",
          "O custo inicial é R$ 3.200,00 + R$ 150,00 = R$ 3.350,00.",
          "Se o ativo terminar a R$ 36,00, a ação gera R$ 400,00 e a call gera (R$ 1,00 - R$ 1,50) × 100 = -R$ 50,00.",
        ],
        conclusion: "O payoff total nesse preço final é R$ 350,00.",
      },
      calculation: {
        formula:
          "Custo = Σ(preço usado × quantidade × direção); ação/ETF = (S_T - entrada) × quantidade × direção; opção = (intrínseco - prêmio) × quantidade × direção",
        variables: [
          { symbol: "direção", meaning: "compra = +1; venda = -1", unit: "sem unidade" },
          { symbol: "S_T", meaning: "preço sintético do ativo no vencimento", unit: "R$ por ativo" },
          { symbol: "entrada", meaning: "preço de entrada da ação ou ETF", unit: "R$ por ativo" },
          { symbol: "quantidade", meaning: "tamanho informado para a perna", unit: "unidades da perna" },
          { symbol: "prêmio", meaning: "preço usado pela call ou put", unit: "R$ por opção" },
          { symbol: "intrínseco", meaning: "max(S_T - strike, 0) para call; max(strike - S_T, 0) para put", unit: "R$ por opção" },
        ],
        notes: [
          "A soma preserva o sinal: compras aumentam o custo e vendas o reduzem.",
          "Ações e ETFs usam o preço de entrada; opções usam preço manual, preço teórico ou preço de entrada, nessa prioridade.",
          "Pernas é simplesmente a quantidade de itens na carteira ativa.",
          "A curva usa preços finais sintéticos e arredonda apenas os pontos apresentados, sem alterar a carteira.",
        ],
      },
      limitations: [
        "Payoff descreve o vencimento e não o caminho percorrido antes dele.",
        "Preços, prêmios e resultados são teóricos ou informados no estudo, sem dados ao vivo da B3.",
        "Custos, impostos, dividendos e liquidez real não entram nessa soma.",
      ],
    },
  },
  {
    id: "breakeven-max-gain-loss",
    category: "calculations",
    title: "Equilíbrio, ganho máximo e perda máxima",
    summary:
      "Mostra como a V1 lê zeros e limites na faixa de preços efetivamente calculada pelo gráfico de payoff.",
    searchTerms: [
      "ponto de equilíbrio",
      "breakeven",
      "ganho máximo",
      "perda máxima",
      "perfil de risco",
    ],
    surfaces: ["v1-legacy"],
    settings: [],
    metrics: [
      "v1-portfolio-max-gain",
      "v1-portfolio-max-loss",
      "v1-portfolio-breakevens",
      "v1-portfolio-risk-profile",
    ],
    relatedTopicIds: [
      "portfolio-initial-cost-payoff",
      "synthetic-study-limitations",
      "model-omissions",
    ],
    blocks: {
      inPlainWords:
        "Ponto de equilíbrio é um preço onde o payoff fica em zero. Ganho e perda máximos resumem os extremos encontrados pela curva, com uma verificação simples da cauda superior.",
      whyItAppears:
        "Esses números aparecem na Leitura da estratégia para ajudar a localizar zonas de lucro, prejuízo e equilíbrio no intervalo desenhado.",
      whatChanges:
        "Alterar qualquer perna muda a curva, seus cruzamentos com zero e seus extremos. A faixa analisada vai de 50% a 150% do preço inicial e contém 41 pontos.",
      example: {
        title: "Cruzamento entre dois pontos",
        steps: [
          "Em R$ 31,00, o payoff calculado é -R$ 100,00.",
          "Em R$ 33,00, o payoff é R$ 100,00.",
          "A interpolação linear posiciona o equilíbrio em R$ 32,00.",
        ],
        conclusion:
          "O ponto é uma aproximação da curva amostrada, não uma cotação de mercado.",
      },
      calculation: {
        formula:
          "Equilíbrio = preço_a - payoff_a × (preço_b - preço_a) / (payoff_b - payoff_a), quando há troca de sinal",
        variables: [
          { symbol: "preço_a", meaning: "preço do ponto antes da troca de sinal", unit: "R$ por ativo" },
          { symbol: "preço_b", meaning: "preço do ponto depois da troca de sinal", unit: "R$ por ativo" },
          { symbol: "payoff_a", meaning: "resultado no primeiro ponto", unit: "R$" },
          { symbol: "payoff_b", meaning: "resultado no segundo ponto", unit: "R$" },
        ],
        notes: [
          "A faixa começa em max(preço inicial × 50%, R$ 0,01) e termina em max(preço inicial × 150%, R$ 0,01).",
          "São 40 intervalos e 41 pontos. Um zero exato também vira ponto de equilíbrio.",
          "Ganho finito é o maior payoff e perda finita é o menor payoff nos pontos calculados.",
          "Se a inclinação na borda superior for positiva, o ganho aparece como ilimitado; se for negativa, a perda aparece como ilimitada.",
          "Com ambos os limites finitos, o perfil aparece como Limitado no intervalo; com uma cauda ilimitada, aparece como Ilimitado.",
        ],
      },
      limitations: [
        "Extremos finitos valem para a faixa de 50% a 150%, não para todos os preços matematicamente possíveis.",
        "A verificação de ilimitado olha somente a inclinação entre os dois últimos pontos da borda superior.",
        "Breakevens são interpolações do payoff teórico e não incluem custos omitidos pelo modelo.",
      ],
    },
  },
  {
    id: "temporal-simulation",
    category: "calculations",
    title: "Simulação temporal, marcação e replay",
    summary:
      "Explica como a V1 marca cada perna ao longo dos dias e transforma o valor da carteira em PnL e replay.",
    searchTerms: [
      "simulação temporal",
      "marcação diária",
      "valor da carteira",
      "pnl da carteira",
      "replay operacional",
    ],
    surfaces: ["v1-legacy"],
    settings: ["risk-free-rate"],
    metrics: [
      "v1-temporal-underlying-price",
      "v1-temporal-portfolio-value",
      "v1-temporal-portfolio-pnl",
      "v1-temporal-final-result",
      "v1-temporal-min-result",
      "v1-temporal-max-result",
      "v1-replay-selected-day",
      "v1-replay-underlying-price",
      "v1-replay-portfolio-value",
      "v1-replay-pnl",
      "v1-replay-return-percent",
      "v1-replay-leg-value",
      "v1-replay-leg-pnl",
      "v1-replay-expiration-days",
      "v1-replay-strike",
    ],
    relatedTopicIds: [
      "scenario-comparison",
      "exercise-vs-close",
      "risk-free-rate",
      "synthetic-study-limitations",
      "model-omissions",
    ],
    blocks: {
      inPlainWords:
        "A simulação temporal calcula quanto a carteira teórica vale em cada dia. O replay permite escolher um desses dias e ler o mesmo caminho com mais detalhe.",
      whyItAppears:
        "O gráfico mostra preço do ativo, valor da carteira e PnL da carteira. Os painéis resumem resultado final, pior trecho e melhor trecho; o replay mostra dia, pernas, vencimento e strike relevantes.",
      whatChanges:
        "O preço sintético do dia muda ações e ETFs diretamente. Opções são remarcadas por Black-Scholes europeu com preço, volatilidade do ponto, taxa livre de risco e dias restantes. A volatilidade do cenário afeta essa marcação, mas não cria oscilação aleatória no preço do cenário.",
      example: {
        title: "Valor entre o início e o dia 10",
        steps: [
          "No dia 0, a carteira marcada vale R$ 3.000,00.",
          "No dia 10, ações, ETFs e opções somam R$ 3.240,00.",
          "O PnL do dia 10 é R$ 3.240,00 - R$ 3.000,00 = R$ 240,00.",
        ],
        conclusion:
          "Selecionar o dia 10 no replay exibe esse mesmo preço, valor e PnL, sem gerar um caminho novo.",
      },
      calculation: {
        formula:
          "Valor_d = Σ(valor da perna_d); PnL_d = valor do dia - valor do dia 0; retorno do replay = PnL_d / |valor do dia 0|; dias restantes = max(vencimento - dia, 0)",
        variables: [
          { symbol: "Valor_d", meaning: "valor teórico consolidado no dia d", unit: "R$" },
          { symbol: "valor da perna_d", meaning: "S_d × quantidade × direção para ação/ETF ou preço Black-Scholes × quantidade × direção para opção", unit: "R$" },
          { symbol: "PnL_d", meaning: "resultado acumulado desde a marcação do dia 0", unit: "R$" },
          { symbol: "valor do dia 0", meaning: "marcação consolidada usada como base do replay", unit: "R$" },
          { symbol: "vencimento", meaning: "prazo original da opção", unit: "dias sintéticos" },
          { symbol: "dia", meaning: "posição escolhida no caminho", unit: "dias sintéticos" },
        ],
        notes: [
          "Resultado mínimo e máximo são o menor e o maior PnL da curva; resultado final é o último PnL.",
          "Valores monetários de perna, carteira e PnL são arredondados para centavos.",
          "Se o valor do dia 0 for zero, a rentabilidade do replay fica indisponível; caso contrário, a razão é arredondada a quatro casas decimais.",
          "PnL da perna = valor da perna no dia escolhido - valor da perna no dia 0.",
          "O vencimento relevante é o menor max(vencimento - dia, 0). O strike relevante é o strike mais próximo do preço; distância de até 2% do strike aparece como perto.",
          "O replay navega nos pontos já calculados e não altera carteira, cenário ou premissas.",
        ],
      },
      limitations: [
        "A marcação de opções é teórica e europeia; não é preço executável nem exercício americano.",
        "O caminho V1 é sintético e não contém cotações históricas ou ao vivo.",
        "PnL não desconta impostos, corretagem, dividendos ou fricções de liquidez.",
      ],
    },
  },
  {
    id: "scenario-comparison",
    category: "calculations",
    title: "Caminhos e comparação de cenários V1",
    summary:
      "Descreve como os cenários determinísticos são gerados e como a mesma carteira é classificada em cada caminho.",
    searchTerms: [
      "comparação de cenários",
      "cenários positivos",
      "cenários negativos",
      "cenários neutros",
      "choque sintético",
    ],
    surfaces: ["v1-legacy"],
    settings: [],
    metrics: [
      "v1-scenario-positive-count",
      "v1-scenario-negative-count",
      "v1-scenario-neutral-count",
      "v1-scenario-dominant-pattern",
      "v1-scenario-final-result",
      "v1-scenario-return-percent",
      "v1-scenario-max-drawdown-amount",
      "v1-scenario-max-drawdown-percent",
    ],
    relatedTopicIds: [
      "temporal-simulation",
      "scenario-shocks",
      "return-projections-drawdown",
      "synthetic-study-limitations",
      "model-omissions",
    ],
    blocks: {
      inPlainWords:
        "A comparação aplica a mesma carteira aos cenários prontos da V1. Cada cenário cria um caminho sintético e termina classificado como positivo, negativo ou neutro.",
      whyItAppears:
        "O painel lista resultado, rentabilidade e drawdown por cenário, conta positivos, negativos e neutros e permite levar uma linha ao gráfico para examinar o caminho.",
      whatChanges:
        "A tendência anual move o preço um pouco por dia. Um choque multiplica o preço somente no dia configurado. O ajuste de volatilidade muda a volatilidade usada na marcação das opções, não adiciona ruído ao caminho do ativo.",
      example: {
        title: "Três resultados finais",
        steps: [
          "A mesma carteira termina com R$ 300,00 em um cenário, -R$ 120,00 em outro e R$ 0,00 no terceiro.",
          "O painel conta 1 cenário positivo, 1 negativo e 1 neutro.",
          "Selecionar uma linha troca somente o cenário detalhado no gráfico.",
        ],
        conclusion:
          "A contagem resume as premissas testadas e não escolhe uma estratégia.",
      },
      calculation: {
        formula:
          "μ = tendência exibida / 100; S_d = max(R$ 0,01, S_(d-1) × (1 + μ / 365) × fator de choque_d); capital usado = |custo inicial|; drawdown em reais = maior(pico anterior de PnL - PnL do dia); drawdown percentual = drawdown em reais / capital usado",
        variables: [
          { symbol: "S_d", meaning: "preço sintético no dia d", unit: "R$ por ativo" },
          { symbol: "S_(d-1)", meaning: "preço sintético no dia anterior", unit: "R$ por ativo" },
          { symbol: "d", meaning: "dia do caminho sintético", unit: "dia" },
          { symbol: "tendência exibida", meaning: "direção média mostrada pelo cenário antes da conversão", unit: "% ao ano" },
          { symbol: "μ", meaning: "tendência anual convertida de percentual para razão decimal", unit: "1/ano" },
          { symbol: "fator de choque_d", meaning: "1 + choque no dia configurado; 1 nos demais dias", unit: "multiplicador" },
          { symbol: "resultado final", meaning: "último PnL temporal da carteira", unit: "R$" },
          { symbol: "capital usado", meaning: "valor absoluto do custo inicial consolidado da carteira", unit: "R$" },
          { symbol: "pico anterior de PnL", meaning: "maior PnL observado até o dia atual", unit: "R$" },
          { symbol: "PnL do dia", meaning: "resultado acumulado no ponto temporal avaliado", unit: "R$" },
        ],
        notes: [
          "Resultado final > 0 conta como positivo; resultado final < 0 conta como negativo; resultado final = 0 conta como neutro.",
          "O motor percorre o PnL em ordem e mede, em cada dia, a queda desde o maior PnL já visto; o maior valor é o drawdown do cenário.",
          "O drawdown em reais é arredondado para centavos. O percentual divide esse valor por |custo inicial| e fica indisponível quando o capital usado não é positivo.",
          "O padrão dominante compara as três contagens; empate vira distribuição mista.",
          "A comparação usa os oito cenários prontos e o mesmo cálculo temporal da carteira.",
        ],
      },
      limitations: [
        "Os caminhos são cenários sintéticos determinísticos, não previsões nem amostras históricas.",
        "A volatilidade do cenário remarca opções, mas não produz oscilações aleatórias no preço V1.",
        "Mais cenários positivos não significam maior chance real de lucro.",
      ],
    },
  },
  {
    id: "v1-monte-carlo",
    category: "calculations",
    title: "Monte Carlo da estratégia V1",
    summary:
      "Explica os caminhos aleatórios de um ativo, as probabilidades finais, os percentis e o histograma da V1.",
    searchTerms: [
      "Monte Carlo V1",
      "probabilidade de lucro",
      "faixa ruim",
      "faixa boa",
      "histograma de resultados",
    ],
    surfaces: ["v1-legacy"],
    settings: ["risk-free-rate"],
    metrics: [
      "v1-monte-carlo-simulation-count",
      "v1-monte-carlo-seed",
      "v1-monte-carlo-drift-annual",
      "v1-monte-carlo-volatility-annual",
      "v1-monte-carlo-duration-days",
      "v1-monte-carlo-profit-probability",
      "v1-monte-carlo-loss-probability",
      "v1-monte-carlo-average-result",
      "v1-monte-carlo-median-result",
      "v1-monte-carlo-percentile-5",
      "v1-monte-carlo-percentile-95",
      "v1-monte-carlo-histogram-count",
    ],
    relatedTopicIds: [
      "seed-reproducibility",
      "temporal-simulation",
      "synthetic-study-limitations",
      "model-omissions",
      "not-investment-advice",
    ],
    blocks: {
      inPlainWords:
        "O Monte Carlo V1 cria muitos caminhos possíveis para um único ativo sintético e mede como a mesma carteira termina em cada um.",
      whyItAppears:
        "O painel mostra probabilidade de lucro e prejuízo, resultado médio, P5 como faixa ruim, P95 como faixa boa e um histograma com marcadores de zero, mediana, P5 e P95.",
      whatChanges:
        "Quantidade de simulações, seed, tendência anual, volatilidade anual e dias mudam a distribuição. A taxa livre de risco muda a marcação teórica das opções em cada caminho. O gerador usa a seed para repetir números uniformes; Box-Muller converte dois números uniformes U1 e U2 em um choque normal padrão Z.",
      example: {
        title: "Contagem de caminhos positivos",
        steps: [
          "Gere 1.000 caminhos sintéticos com as mesmas premissas.",
          "Se 620 resultados finais forem maiores que zero, a probabilidade de lucro exibida será 62%.",
          "Os resultados ordenados também produzem mediana, P5 e P95 por interpolação.",
        ],
        conclusion:
          "Os 62% descrevem somente esse conjunto sintético e suas premissas.",
      },
      calculation: {
        formula:
          "estado_k = (1664525 × estado_(k-1) + 1013904223) mod 2^32; U = estado_k / 2^32; U1 = max(U, Number.EPSILON); Z = sqrt(-2 × ln(U1)) × cos(2 × pi × U2); volatilidade diária = volatilidade anual / raiz quadrada de 365; S_d = max(R$ 0,01, S_(d-1) × exp(tendência anual / 365 - 0,5 × volatilidade diária^2 + volatilidade diária × Z)); índice_p = (N - 1) × p; P_p = valor_inferior × (1 - peso) + valor_superior × peso",
        variables: [
          { symbol: "S_d", meaning: "preço sintético no dia d", unit: "R$ por ativo" },
          { symbol: "S_(d-1)", meaning: "preço sintético no dia anterior", unit: "R$ por ativo" },
          { symbol: "d", meaning: "dia do caminho simulado", unit: "dia" },
          { symbol: "estado_k", meaning: "inteiro reproduzível do gerador no passo k, iniciado pela parte inteira da seed", unit: "inteiro de 0 a 2^32 - 1" },
          { symbol: "estado_(k-1)", meaning: "estado inteiro do passo anterior do gerador", unit: "inteiro de 0 a 2^32 - 1" },
          { symbol: "k", meaning: "passo ou atualização do gerador pseudoaleatório", unit: "passo inteiro" },
          { symbol: "U", meaning: "número uniforme derivado do estado atual", unit: "razão entre 0 e 1" },
          { symbol: "U1 e U2", meaning: "dois números uniformes sucessivos; U1 recebe o piso Number.EPSILON para evitar ln(0)", unit: "razão entre 0 e 1" },
          { symbol: "Number.EPSILON", meaning: "diferença entre 1 e o próximo número representável acima de 1; aqui funciona como piso positivo de U1", unit: "sem unidade" },
          { symbol: "Z", meaning: "choque normal padrão produzido pela transformação Box-Muller", unit: "desvios-padrão" },
          { symbol: "sqrt, ln, cos, pi e exp", meaning: "raiz quadrada, logaritmo natural, cosseno, constante pi e exponencial usados na transformação e no passo de preço", unit: "funções ou constante sem unidade" },
          { symbol: "tendência anual", meaning: "drift anual usado pelo Monte Carlo V1", unit: "razão decimal por ano" },
          { symbol: "volatilidade anual", meaning: "volatilidade anual usada pelo Monte Carlo V1", unit: "razão decimal por ano" },
          { symbol: "volatilidade diária", meaning: "volatilidade anual dividida pela raiz quadrada de 365", unit: "razão por raiz de dia" },
          { symbol: "N", meaning: "quantidade de resultados finais ordenados", unit: "simulações" },
          { symbol: "p", meaning: "percentil desejado em razão decimal; por exemplo, 5% / 100 = 0,05", unit: "razão decimal" },
          { symbol: "índice_p", meaning: "posição decimal do percentil na lista ordenada", unit: "índice" },
          { symbol: "P_p", meaning: "valor interpolado do percentil p", unit: "R$" },
          { symbol: "valor_inferior e valor_superior", meaning: "dois resultados ordenados vizinhos ao índice do percentil", unit: "R$" },
          { symbol: "peso", meaning: "parte fracionária do índice usada para interpolar entre os vizinhos", unit: "razão decimal" },
        ],
        notes: [
          "Probabilidade de lucro = contagem de resultado final > 0 / total; prejuízo usa resultado final < 0; zero é neutro.",
          "A seed é truncada para inteiro sem sinal de 32 bits. Cada atualização usa os multiplicadores 1664525 e 1013904223 antes de dividir o estado por 2^32.",
          "Number.EPSILON é a diferença entre 1 e o próximo número representável acima de 1. Aqui ele é o piso positivo de U1 para evitar ln(0).",
          "Em poucas palavras, Box-Muller transforma dois sorteios uniformes reproduzíveis em um choque com distribuição normal padrão para o passo diário.",
          "O painel mostra tendência e volatilidade em porcentagem ao ano; ao editar, divide os valores por 100 antes de enviá-los ao motor.",
          "O percentil usa a posição (N - 1) × p e interpolação linear entre os resultados vizinhos.",
          "Resultado médio é a média aritmética. O histograma padrão divide do menor ao maior resultado em 12 faixas e mostra a contagem em cada uma.",
          "Quando todos os resultados são iguais, o histograma usa largura interna 1 e coloca toda a contagem na primeira faixa.",
          "Cada caminho é marcado com o mesmo motor temporal; preços são limitados a R$ 0,01 e exibidos com centavos.",
        ],
      },
      limitations: [
        "A V1 simula um ativo por vez e não estima correlações empíricas entre ativos.",
        "Tendência, volatilidade e distribuição normal são premissas, sem calibração automática em dados reais.",
        "Percentis e probabilidades são resultados do estudo sintético, não probabilidades observadas na B3.",
      ],
    },
  },
  {
    id: "exercise-vs-close",
    category: "calculations",
    title: "Exercício teórico versus encerramento teórico",
    summary:
      "Compara o valor intrínseco imediato da opção com sua marcação Black-Scholes antes do vencimento.",
    searchTerms: [
      "exercício teórico",
      "encerramento teórico",
      "valor intrínseco V1",
      "diferença da opção",
      "leitura de vencimento",
    ],
    surfaces: ["v1-legacy"],
    settings: ["risk-free-rate"],
    metrics: [
      "v1-exercise-value",
      "v1-theoretical-close-value",
      "v1-exercise-close-difference",
    ],
    relatedTopicIds: [
      "option-intrinsic-time-value",
      "temporal-simulation",
      "synthetic-study-limitations",
      "model-omissions",
      "not-investment-advice",
    ],
    blocks: {
      inPlainWords:
        "Exercício teórico considera somente o valor intrínseco. Encerramento teórico considera o preço Black-Scholes europeu com o tempo restante.",
      whyItAppears:
        "A Leitura de vencimento e o replay mostram os dois valores assinados por perna e a diferença entre eles.",
      whatChanges:
        "Preço do ativo e strike mudam o intrínseco. Tempo restante, volatilidade e taxa livre de risco também mudam o encerramento teórico. Compra usa sinal positivo e venda, negativo.",
      example: {
        title: "Call comprada antes do vencimento",
        steps: [
          "Uma call comprada tem strike de R$ 32,00, quantidade 100 e ativo a R$ 34,00.",
          "O exercício teórico vale max(R$ 34,00 - R$ 32,00, 0) × 100 = R$ 200,00.",
          "Se o Black-Scholes indicar R$ 2,60 por opção, o encerramento teórico vale R$ 260,00.",
        ],
        conclusion: "A diferença exibida é R$ 260,00 - R$ 200,00 = R$ 60,00.",
      },
      calculation: {
        formula:
          "Call = max(preço do ativo - strike, 0) × quantidade × direção; put = max(strike - preço do ativo, 0) × quantidade × direção; diferença = encerramento - exercício",
        variables: [
          { symbol: "preço do ativo", meaning: "preço sintético no ponto avaliado", unit: "R$ por ativo" },
          { symbol: "strike", meaning: "preço de exercício da opção", unit: "R$ por ativo" },
          { symbol: "quantidade", meaning: "tamanho da perna de opção", unit: "opções" },
          { symbol: "direção", meaning: "compra = +1; venda = -1", unit: "sem unidade" },
          { symbol: "encerramento", meaning: "preço Black-Scholes × quantidade × direção", unit: "R$" },
        ],
        notes: [
          "O encerramento usa max(dias de vencimento - dia avaliado, 0).",
          "Totais são a soma das calls e puts válidas, com valores arredondados para centavos.",
          "A diferença pode mudar de sinal em posições vendidas porque os valores preservam a direção da perna.",
        ],
      },
      limitations: [
        "O modelo é europeu e não simula exercício antecipado americano.",
        "Encerramento é uma marcação teórica, sem bid, ask, liquidez ou slippage real.",
        "A comparação explica valores; não recomenda exercer ou encerrar.",
      ],
    },
  },
  {
    id: "return-projections-drawdown",
    category: "calculations",
    title: "Rentabilidade, projeções, drawdown e reinvestimento",
    summary:
      "Detalha as métricas do Diagnóstico V1 e a forma matemática de projetar e reinvestir o resultado sintético.",
    searchTerms: [
      "rentabilidade V1",
      "projeção mensal",
      "projeção anual",
      "drawdown máximo",
      "ativos acumulados",
      "reinvestimento",
    ],
    surfaces: ["v1-legacy"],
    settings: [],
    metrics: [
      "v1-study-total-result",
      "v1-study-return-percent",
      "v1-study-monthly-projected-return",
      "v1-study-annual-projected-return",
      "v1-study-max-drawdown-amount",
      "v1-study-max-drawdown-percent",
      "v1-study-reinvestable-profit",
      "v1-study-reinvestment-reference-price",
      "v1-study-additional-assets",
      "v1-study-reinvestment-remaining-cash",
      "v1-study-initial-asset-quantity",
      "v1-study-final-asset-quantity",
    ],
    relatedTopicIds: [
      "portfolio-initial-cost-payoff",
      "temporal-simulation",
      "synthetic-study-limitations",
      "model-omissions",
      "not-investment-advice",
    ],
    blocks: {
      inPlainWords:
        "Rentabilidade compara o resultado final ao capital usado. As projeções repetem esse retorno por composição matemática. Drawdown mede a maior queda desde um pico anterior de PnL. Reinvestimento converte apenas lucro positivo em unidades inteiras.",
      whyItAppears:
        "Resultado, Rentabilidade, Pior queda, Projeção mensal, Projeção anual e Ativos acumulados aparecem na faixa principal e no Diagnóstico Visual da V1.",
      whatChanges:
        "O último PnL muda o resultado e a rentabilidade. A duração muda os expoentes de 30 e 365 dias. O caminho inteiro muda o drawdown. O lucro positivo e o preço final mudam a quantidade reinvestível.",
      example: {
        title: "Resultado de 30 dias e unidades adicionais",
        steps: [
          "Uma carteira usa |R$ 3.200,00| e termina 30 dias com R$ 600,00 de resultado.",
          "A rentabilidade é 600 / 3.200 = 18,75%; por ter 30 dias, a projeção mensal também é 18,75%.",
          "Com preço final de R$ 35,00, a parte inteira de 600 / 35 permite 17 unidades e deixa R$ 5,00.",
        ],
        conclusion:
          "As 17 unidades são capacidade matemática de reinvestimento, não uma operação criada pela aplicação.",
      },
      calculation: {
        formula:
          "Rentabilidade = resultado total / |custo inicial|; projeção = (1 + rentabilidade)^(dias alvo / dias do período) - 1; drawdown = maior(pico anterior de PnL - PnL do dia)",
        variables: [
          { symbol: "resultado total", meaning: "PnL do último ponto temporal", unit: "R$" },
          { symbol: "|custo inicial|", meaning: "valor absoluto do custo consolidado da carteira", unit: "R$" },
          { symbol: "dias alvo", meaning: "30 para mensal e 365 para anual", unit: "dias corridos" },
          { symbol: "dias do período", meaning: "dia final do caminho", unit: "dias corridos" },
          { symbol: "pico anterior de PnL", meaning: "maior PnL observado até o ponto", unit: "R$" },
        ],
        notes: [
          "A projeção fica indisponível se o período não for positivo, o capital for zero ou a rentabilidade for menor ou igual a -100%.",
          "Drawdown percentual = drawdown em reais / |custo inicial|.",
          "Lucro reinvestível = max(resultado total, 0); unidades adicionais = parte inteira(lucro / preço final positivo).",
          "Quantidade final = quantidade líquida inicial de ações e ETFs + unidades adicionais; caixa restante é lucro menos unidades × preço.",
          "A faixa principal mostra Ativos acumulados como N/D quando a quantidade adicional é zero ou negativa.",
        ],
      },
      limitations: [
        "Projeções de 30 e 365 dias são equivalências compostas por dias corridos, não previsão de retorno.",
        "Reinvestimento não envia ordem, não escolhe ativo e não considera lote, custos ou liquidez.",
        "Custo inicial líquido pode não representar capital, margem ou garantia exigidos no mercado real.",
      ],
    },
  },
  {
    id: "run-history-provenance",
    category: "simulator",
    title: "Histórico, origem das premissas e replay V1",
    summary:
      "Separa a execução temporal salva, sua origem de premissas e o replay da curva atual.",
    searchTerms: [
      "histórico de execuções",
      "execução salva",
      "origem das premissas",
      "revision id",
      "preview histórico",
    ],
    surfaces: ["v1-legacy"],
    settings: ["risk-free-rate"],
    metrics: [
      "v1-run-base-asset",
      "v1-run-initial-price",
      "v1-run-risk-free-rate",
      "v1-run-temporal-point-count",
      "v1-run-final-result",
      "v1-run-min-result",
      "v1-run-max-result",
    ],
    relatedTopicIds: [
      "temporal-simulation",
      "risk-free-rate",
      "incremental-persistence",
      "synthetic-study-limitations",
    ],
    blocks: {
      inPlainWords:
        "Salvar execução cria um registro da curva e dos resultados daquele momento. O preview lê esse registro; o replay navega na curva temporal atual.",
      whyItAppears:
        "O Histórico lista cenário, carteira e data. O preview mostra ativo, preço inicial, taxa livre de risco salva, quantidade de pontos e resultados final, mínimo e máximo.",
      whatChanges:
        "Uma nova execução captura scenarioId, nomes, ativo-base, preço inicial, taxa, assumptionRevisionId, curvas salvas e resumo. Alterações posteriores na simulação não recalculam o registro existente.",
      example: {
        title: "Consulta depois de mudar uma premissa",
        steps: [
          "Salve uma execução quando a taxa usada for 10% ao ano.",
          "Depois, mude a revisão ativa da simulação para outro valor.",
          "Ao selecionar o registro antigo, o preview continua lendo a taxa e os resultados salvos.",
        ],
        conclusion:
          "O histórico preserva o estudo anterior; ele não transforma uma execução salva em novo replay.",
      },
      calculation: {
        formula:
          "Preview = leitura direta dos parâmetros, curvas e resumo armazenados; quantidade de pontos = tamanho da curva de preços salva",
        variables: [
          { symbol: "assumptionRevisionId", meaning: "identificador da revisão de premissas usada ao salvar", unit: "identificador" },
          { symbol: "taxa salva", meaning: "taxa livre de risco capturada na execução", unit: "% ao ano" },
          { symbol: "quantidade de pontos", meaning: "número de dias, incluindo o ponto inicial, presentes na curva", unit: "pontos temporais" },
          { symbol: "resumo", meaning: "PnL final, mínimo e máximo armazenados", unit: "R$" },
        ],
        notes: [
          "O assumptionRevisionId é guardado para origem técnica, mas o preview atual exibe a taxa salva, não esse identificador.",
          "O histórico não recalcula os resultados com a revisão atualmente ativa.",
          "O replay navega na curva temporal atual e não carrega automaticamente a curva de uma execução selecionada no Histórico.",
        ],
      },
      limitations: [
        "O registro é local ao projeto e ao navegador; não existe conta remota ou sincronização por backend.",
        "A origem preserva a revisão de premissas, mas não transforma dados sintéticos em evidência de mercado real.",
        "Importar, remover ou substituir o projeto pode mudar quais execuções permanecem disponíveis.",
      ],
    },
  },
] satisfies readonly GuideTopic[];
