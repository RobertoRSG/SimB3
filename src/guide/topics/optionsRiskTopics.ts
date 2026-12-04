import type { GuideTopic } from "../guideTypes";

export const OPTIONS_RISK_TOPICS = [
  {
    id: "option-chain",
    category: "simulator",
    title: "Cadeia de opções sintéticas",
    summary: "Organiza calls e puts europeias geradas de forma determinística para o ativo-base selecionado.",
    searchTerms: ["cadeia de opções", "calls e puts", "strike", "contrato", "vencimentos"],
    surfaces: ["v2-options"],
    settings: [],
    metrics: ["option-expiration-day"],
    relatedTopicIds: ["option-theoretical-market-price", "option-moneyness", "option-exercise-expiration"],
    blocks: {
      inPlainWords:
        "A cadeia reúne contratos sintéticos de call e put do ativo escolhido. Cada contrato tem código, strike e vencimento próprios; uma unidade de opção corresponde a uma unidade do ativo-base.",
      whyItAppears:
        "Ela permite comparar calls e puts do mesmo vencimento lado a lado antes de abrir a boleta. Os contratos atuais são europeus: o ciclo decide exercício ou expiração somente no vencimento.",
      whatChanges:
        "Ao gerar a cadeia, o sistema cria três vencimentos a 30, 60 e 90 dias do dia atual e até sete strikes, entre 85% e 115% do preço do ativo. Trocar o ativo-base, o dia-base ou o preço usado na geração muda a cadeia criada.",
      example: {
        title: "Cadeia de PETR4 sintética",
        steps: [
          "PETR4 sintética está em R$ 40,00 no dia da geração.",
          "A cadeia cria calls e puts para três vencimentos e strikes ao redor de R$ 40,00.",
          "Você filtra um vencimento e compara os dois lados sem transformar a comparação em recomendação.",
        ],
        conclusion: "A cadeia é um catálogo determinístico de instrumentos sintéticos, não uma lista de opções reais da B3.",
      },
      calculation: {
        formula: "vencimento = dia_atual + {30, 60, 90}; strike = arredondar_para_R$0,50(S × razão), com razão em {0,85; 0,90; 0,95; 1,00; 1,05; 1,10; 1,15}; multiplicador = 1",
        variables: [
          { symbol: "S", meaning: "preço sintético do ativo-base no momento da geração", unit: "R$/ação ou cota" },
          { symbol: "razão", meaning: "proporção usada para distribuir até sete strikes ao redor de S", unit: "razão decimal" },
          { symbol: "dia_atual", meaning: "último dia confirmado da conta", unit: "dia sintético" },
          { symbol: "vencimento", meaning: "dia em que o contrato entra no ciclo europeu", unit: "dia sintético" },
        ],
        notes: [
          "Os três vencimentos são relativos ao dia em que a cadeia é criada.",
          "Strikes repetidos depois do arredondamento são removidos; por isso uma cadeia pode ter menos de sete strikes.",
          "O sistema atual não oferece exercício antes do vencimento nem contratos manuais.",
        ],
      },
      limitations: [
        "A cadeia é sintética e não consulta séries ou códigos reais da B3.",
        "O multiplicador unitário é uma simplificação do laboratório atual.",
        "A presença de um contrato não recomenda compra, venda ou estratégia.",
      ],
    },
  },
  {
    id: "option-theoretical-market-price",
    category: "calculations",
    title: "Preço teórico e cotação sintética da opção",
    summary: "Separa o valor Black-Scholes europeu da cotação determinística usada nas ordens simuladas.",
    searchTerms: ["black-scholes", "preço teórico", "cotação de mercado", "ágio", "desconto", "total da ordem"],
    surfaces: ["v2-options"],
    settings: ["risk-free-rate", "asset-volatility-annual"],
    metrics: [
      "option-market-price",
      "option-theoretical-price",
      "option-market-theoretical-difference",
      "option-volatility-annual",
      "option-order-total",
    ],
    relatedTopicIds: ["risk-free-rate", "asset-volatility-annual", "option-intrinsic-time-value", "option-delta-theta"],
    blocks: {
      inPlainWords:
        "O preço teórico é uma referência matemática. A cotação de mercado sintética é o preço negociável do laboratório: ela recebe um pequeno ajuste determinístico ao redor do teórico. Os dois aparecem separados porque não significam a mesma coisa.",
      whyItAppears:
        "A grade mostra Mercado, Teórico e Ágio / desconto. A boleta usa a cotação de mercado sintética; a projeção de risco marca opções pelo teórico, sem esse ajuste de negociação.",
      whatChanges:
        "Preço do ativo-base, strike, dias restantes, taxa livre de risco e volatilidade anual do catálogo alteram o Black-Scholes europeu. Contrato, dia e seed determinam o ajuste da cotação sintética. Ágio/desconto é uma diferença em reais, e o total da ordem usa o preço de mercado vezes a quantidade.",
      example: {
        title: "Call de VALE3 sintética na boleta",
        steps: [
          "O Black-Scholes calcula R$ 4,20 como referência teórica.",
          "A cotação sintética determinística do contrato naquele dia é R$ 4,25.",
          "A grade mostra ágio de R$ 0,05; uma ordem de 10 unidades totaliza R$ 42,50.",
        ],
        conclusion: "O teórico ajuda a estudar a diferença, mas não é preço real nem garantia de execução ou resultado.",
      },
      calculation: {
        formula: "T = days to expiration / 365; r = taxa_exibida / 100; σ = volatilidade_exibida / 100; d1 = [ln(S / K) + (r + σ² / 2) × T] / (σ × sqrt(T)); d2 = d1 - σ × sqrt(T); Call = S × N(d1) - K × exp(-r × T) × N(d2); Put = K × exp(-r × T) × N(-d2) - S × N(-d1); candidato_mercado = teórico × (1 + pontos_base / 10.000); ágio/desconto = preço de mercado - preço teórico; total da ordem = preço de mercado x quantidade x 1",
        variables: [
          { symbol: "S", meaning: "preço sintético confirmado do ativo-base", unit: "R$/ação ou cota" },
          { symbol: "K", meaning: "strike do contrato", unit: "R$/ação ou cota" },
          { symbol: "T", meaning: "tempo restante convertido por dias / 365", unit: "ano" },
          { symbol: "r", meaning: "taxa livre de risco anual depois da conversão de % para decimal", unit: "1/ano" },
          { symbol: "σ", meaning: "volatilidade anual do catálogo depois da conversão de % para decimal", unit: "1/raiz(ano)" },
          { symbol: "N", meaning: "função de distribuição normal acumulada", unit: "probabilidade decimal" },
          { symbol: "pontos_base", meaning: "ajuste estável derivado de contrato, dia e seed, entre -300 e 300", unit: "pontos-base" },
          { symbol: "quantidade", meaning: "unidades informadas na ordem, com multiplicador atual igual a 1", unit: "opções" },
        ],
        notes: [
          "Exemplo de conversão: 25% a.a. vira σ = 0,25; 10% a.a. vira r = 0,10.",
          "O candidato recebe ajuste determinístico de até ±3%, é arredondado para centavos e limitado às fronteiras europeias implementadas; antes do vencimento há piso negociável de R$ 0,01 quando a faixa permite.",
          "No vencimento, a cotação de mercado sintética é igual ao valor intrínseco.",
          "A volatilidade mostrada é a volatilidade anual do catálogo usada no modelo; o sistema atual não calcula volatilidade implícita a partir do prêmio.",
        ],
      },
      limitations: [
        "Black-Scholes é um modelo europeu simplificado e não garante um prêmio futuro.",
        "A cotação de mercado sintética não é preço real, dado da B3 ou promessa de liquidez.",
        "Taxas, volatilidade e ajuste servem ao estudo; nenhum valor é recomendação.",
      ],
    },
  },
  {
    id: "option-intrinsic-time-value",
    category: "calculations",
    title: "Valor intrínseco e valor temporal",
    summary: "Decompõe a referência teórica entre exercício imediato no vencimento e valor ligado ao tempo restante.",
    searchTerms: ["valor intrínseco", "valor temporal", "prêmio", "call intrinsic", "put intrinsic"],
    surfaces: ["v2-options"],
    settings: ["risk-free-rate", "asset-volatility-annual"],
    metrics: ["option-intrinsic-value", "option-time-value"],
    relatedTopicIds: ["option-theoretical-market-price", "option-moneyness", "option-exercise-expiration"],
    blocks: {
      inPlainWords:
        "Valor intrínseco é quanto a opção valeria pelo exercício no vencimento com o preço atual. Valor temporal é a parte adicional da referência teórica associada ao tempo e à incerteza que ainda restam.",
      whyItAppears:
        "A boleta detalha as duas parcelas para explicar por que uma opção pode ter valor teórico mesmo quando ainda está fora do dinheiro.",
      whatChanges:
        "O intrínseco muda com a distância entre preço do ativo e strike. O temporal pode mudar com os dias restantes, volatilidade e taxa; no vencimento ele fica zero no motor atual.",
      example: {
        title: "Call de PETR4 sintética",
        steps: [
          "PETR4 sintética está em R$ 42,00 e a call tem strike de R$ 40,00.",
          "O valor intrínseco é R$ 2,00.",
          "Se o teórico for R$ 2,70, o valor temporal exibido é R$ 0,70.",
        ],
        conclusion: "A decomposição descreve a referência teórica e não garante que a cotação sintética fique no mesmo valor.",
      },
      calculation: {
        formula: "intrínseco da call = max(S - K, 0); intrínseco da put = max(K - S, 0); valor temporal = max(preço teórico - valor intrínseco, 0)",
        variables: [
          { symbol: "S", meaning: "preço sintético do ativo-base", unit: "R$/ação ou cota" },
          { symbol: "K", meaning: "strike do contrato", unit: "R$/ação ou cota" },
          { symbol: "preço teórico", meaning: "referência Black-Scholes europeia", unit: "R$/opção" },
        ],
        notes: [
          "Os valores monetários exibidos são arredondados para centavos.",
          "O piso em zero evita valor intrínseco ou temporal negativo.",
          "No vencimento, o preço teórico converge para o intrínseco e o temporal fica zero.",
        ],
      },
      limitations: [
        "Valor temporal não é um rendimento prometido.",
        "A decomposição usa o modelo atual e premissas sintéticas.",
        "Ela não recomenda manter, exercer, comprar ou vender a opção.",
      ],
    },
  },
  {
    id: "option-delta-theta",
    category: "calculations",
    title: "Delta e theta",
    summary: "Mostra sensibilidades locais do preço teórico da opção ao ativo-base e à passagem de um dia.",
    searchTerms: ["delta", "theta", "gregas", "sensibilidade", "decaimento temporal"],
    surfaces: ["v2-options"],
    settings: ["risk-free-rate", "asset-volatility-annual"],
    metrics: ["option-delta", "option-theta", "option-average-delta"],
    relatedTopicIds: ["option-theoretical-market-price", "option-intrinsic-time-value", "option-moneyness"],
    blocks: {
      inPlainWords:
        "Delta estima a reação local do preço teórico a uma pequena mudança no ativo-base. Theta estima a mudança teórica associada à passagem de um dia, mantendo as outras premissas constantes.",
      whyItAppears:
        "As duas medidas ajudam a ler sensibilidade, não direção certa. A tela também mostra um delta médio simples dos contratos do ativo-base e vencimento selecionados.",
      whatChanges:
        "Preço do ativo, strike, dias restantes, volatilidade e taxa mudam as gregas. Perto do vencimento ou do strike, pequenas alterações podem mudar bastante a leitura local.",
      example: {
        title: "Sensibilidade de uma call de VALE3 sintética",
        steps: [
          "A call mostra delta 0,55 e theta diário -0,04.",
          "Um movimento pequeno de R$ 1,00 no ativo sugere cerca de R$ 0,55 de variação teórica local, não uma regra exata.",
          "A passagem de um dia sugere cerca de R$ 0,04 de redução teórica se todas as outras entradas fossem mantidas.",
        ],
        conclusion: "Delta e theta são aproximações locais do modelo e não garantem a próxima cotação.",
      },
      calculation: {
        formula: "Delta_call = N(d1); Delta_put = N(d1) - 1; Theta_call_por_dia = [-S × φ(d1) × σ / (2 × sqrt(T)) - r × K × exp(-rT) × N(d2)] / 365; Theta_put_por_dia = [-S × φ(d1) × σ / (2 × sqrt(T)) + r × K × exp(-rT) × N(-d2)] / 365",
        variables: [
          { symbol: "Delta", meaning: "sensibilidade local do preço teórico à variação de S", unit: "R$/R$" },
          { symbol: "Theta", meaning: "sensibilidade teórica à passagem do tempo", unit: "R$/opção por dia" },
          { symbol: "φ", meaning: "densidade da distribuição normal padrão", unit: "densidade" },
          { symbol: "N", meaning: "distribuição normal acumulada", unit: "probabilidade decimal" },
          { symbol: "r, σ, T", meaning: "taxa e volatilidade anuais decimais e tempo em dias / 365", unit: "1/ano, 1/raiz(ano), ano" },
        ],
        notes: [
          "Taxa e volatilidade mostradas em percentual devem ser divididas por 100 antes das fórmulas.",
          "Delta médio é a média aritmética dos deltas cotados dos contratos do ativo-base e vencimento selecionados.",
          "Theta já é dividido por 365 e, portanto, aparece por dia.",
          "No vencimento, o motor usa a relação exata entre S e K: na igualdade, delta é 0,5 para call e -0,5 para put; theta é zero. Com volatilidade zero antes do vencimento, usa o limite determinístico próprio.",
        ],
      },
      limitations: [
        "As gregas descrevem uma vizinhança do ponto atual e não uma trajetória completa.",
        "Delta e theta não garantem preço, ganho, proteção ou resultado.",
        "O cálculo é sintético e não constitui recomendação operacional.",
      ],
    },
  },
  {
    id: "option-moneyness",
    category: "calculations",
    title: "ITM, ATM e OTM",
    summary: "Classifica a relação entre o preço do ativo-base e o strike de cada call ou put.",
    searchTerms: ["itm", "atm", "otm", "moneyness", "dentro do dinheiro"],
    surfaces: ["v2-options"],
    settings: [],
    metrics: ["option-moneyness"],
    relatedTopicIds: ["option-chain", "option-intrinsic-time-value", "option-exercise-expiration"],
    blocks: {
      inPlainWords:
        "ITM significa dentro do dinheiro, ATM perto do strike e OTM fora do dinheiro. Para call, preço acima do strike favorece ITM; para put, preço abaixo do strike favorece ITM.",
      whyItAppears:
        "A classificação funciona como filtro da cadeia e ajuda a relacionar strike, valor intrínseco e o que acontece no vencimento.",
      whatChanges:
        "Ela é recalculada com o preço confirmado do ativo. O motor considera ATM uma faixa estreita, e não apenas a igualdade exata entre preço e strike.",
      example: {
        title: "Call e put sobre PETR4 sintética",
        steps: [
          "PETR4 sintética está em R$ 40,00 e o strike é R$ 38,00.",
          "A call fica ITM porque o ativo está acima do strike.",
          "A put do mesmo strike fica OTM; perto de R$ 40,00, dentro da tolerância, um contrato seria ATM.",
        ],
        conclusion: "Moneyness é uma classificação do ponto atual, não uma previsão de exercício futuro.",
      },
      calculation: {
        formula: "tolerância_ATM = max(R$ 0,01; 0,5% de S); ATM se |S - K| <= tolerância_ATM; call ITM se S > K; put ITM se S < K; caso contrário, OTM",
        variables: [
          { symbol: "S", meaning: "preço sintético do ativo-base", unit: "R$/ação ou cota" },
          { symbol: "K", meaning: "strike do contrato", unit: "R$/ação ou cota" },
          { symbol: "0,5% de S", meaning: "S multiplicado pela razão decimal 0,005", unit: "R$" },
        ],
        notes: [
          "A tolerância usada pelo motor é o maior valor entre um centavo e 0,5% do preço do ativo.",
          "ATM é verificado antes de ITM ou OTM.",
          "No vencimento, igualdade exata ao strike não é exercício: a opção expira sem valor.",
        ],
      },
      limitations: [
        "ITM não significa lucro líquido porque o prêmio pago ou recebido não entra nessa sigla.",
        "ATM é uma tolerância da interface atual, não uma convenção universal.",
        "A classificação não sugere uma operação.",
      ],
    },
  },
  {
    id: "option-coverage",
    category: "simulator",
    title: "Posição líquida e cobertura de opções",
    summary: "Mostra se uma posição vendida está coberta por recursos livres, parcialmente coberta ou descoberta.",
    searchTerms: ["posição líquida", "cobertura", "venda descoberta", "caixa livre", "opções compatíveis"],
    surfaces: ["v2-options"],
    settings: [],
    metrics: ["option-net-position", "option-coverage-status", "option-uncovered-count"],
    relatedTopicIds: ["order-reservations", "option-chain", "option-exercise-expiration"],
    blocks: {
      inPlainWords:
        "Compras somam e vendas subtraem na posição líquida. Quando ela é negativa, o simulador procura recursos livres que possam atender a entrega futura e classifica a exposição como total, parcial ou descoberta.",
      whyItAppears:
        "A cobertura torna visível uma exposição vendida sem transformá-la em bloqueio. O laboratório permite venda descoberta e não simula margem, garantia ou chamada de margem.",
      whatChanges:
        "Para call vendida, entram primeiro o ativo-base livre e depois opções longas compatíveis. Para put vendida, entram primeiro opções longas compatíveis e depois caixa livre para o strike. Reservas de ordens limitadas reduzem os recursos disponíveis.",
      example: {
        title: "Call vendida de VALE3 sintética",
        steps: [
          "A posição líquida da call é -10 unidades.",
          "Há 6 unidades livres de VALE3 sintética e 2 calls longas compatíveis.",
          "O painel cobre 8 unidades e mostra 2 descobertas, portanto a cobertura é parcial.",
        ],
        conclusion: "A classificação informa recursos atuais; ela não bloqueia a venda nem garante proteção econômica.",
      },
      calculation: {
        formula: "posição líquida = compras - vendas; exigência = abs(posição líquida negativa); coberta = soma das unidades livres alocadas; descoberta = exigência - coberta; put_coberta_por_caixa = floor(caixa_livre / strike)",
        variables: [
          { symbol: "posição líquida", meaning: "quantidade assinada do contrato", unit: "opções" },
          { symbol: "caixa_livre", meaning: "saldo que não está reservado por ordens limitadas", unit: "R$" },
          { symbol: "strike", meaning: "valor por unidade necessário na entrega da put", unit: "R$/ação ou cota" },
          { symbol: "coberta, descoberta", meaning: "partes da quantidade vendida classificadas pelo motor", unit: "opções" },
        ],
        notes: [
          "Descobertas conta contratos (células da cadeia) com exposição descoberta no ativo-base e vencimento selecionados; não soma a quantidade descoberta de cada contrato.",
          "Uma opção longa compatível tem mesmo tipo, ativo-base e vencimento; para call, strike longo menor ou igual ao vendido, e para put, strike longo maior ou igual.",
          "Ativo-base livre, caixa livre e opções longas compatíveis formam pools compartilhados entre todas as posições vendidas; cada recurso é usado uma única vez.",
          "Para manter uma ordem determinística, o motor percorre as vendas por vencimento, ativo-base e tipo; entre calls, começa pelo menor strike, e entre puts, pelo maior. IDs desempatam, e opções longas compatíveis seguem strike e ID.",
          "Ativos e caixa já reservados por ordens limitadas não contam como livres.",
          "Cobertura total pode aparecer como ativo-base, caixa, opção ou combinação mista.",
        ],
      },
      limitations: [
        "A cobertura é informativa e não calcula margem, garantia ou risco máximo.",
        "Uma classificação total não significa ausência de perda.",
        "Venda descoberta é permitida somente no ambiente sintético e não é recomendação.",
      ],
    },
  },
  {
    id: "option-exercise-expiration",
    category: "simulator",
    title: "Vencimento, exercício e expiração",
    summary: "Explica o ciclo europeu automático e a entrega física sintética de calls e puts ITM.",
    searchTerms: ["vencimento", "dias restantes", "exercício", "expiração", "entrega física"],
    surfaces: ["v2-options"],
    settings: [],
    metrics: ["option-days-to-expiration"],
    relatedTopicIds: ["option-chain", "option-moneyness", "option-coverage"],
    blocks: {
      inPlainWords:
        "Dias restantes contam até o dia de vencimento. Como os contratos atuais são europeus, o sistema decide somente no vencimento: ITM exerce automaticamente com entrega física sintética; OTM ou exatamente no strike expira sem valor.",
      whyItAppears:
        "O ciclo remove a posição de opção e registra exercício ou expiração na Timeline. A mesma regra é usada no mercado operacional e nos caminhos de risco.",
      whatChanges:
        "Uma call ITM movimenta o ativo-base na mesma direção da quantidade da opção e o caixa no sentido oposto pelo strike. Uma put ITM movimenta o ativo-base na direção oposta à quantidade da opção. Posições vendidas podem gerar caixa negativo ou ativo-base vendido.",
      example: {
        title: "Exercício de call de PETR4 sintética",
        steps: [
          "Uma call comprada de 5 unidades tem strike de R$ 40,00.",
          "No vencimento, PETR4 sintética está em R$ 43,00, então a call está ITM.",
          "O ciclo adiciona 5 unidades do ativo e retira R$ 200,00 do caixa; uma opção OTM seria apenas removida sem valor.",
        ],
        conclusion: "A entrega é um evento contábil sintético do vencimento, não uma operação enviada a uma corretora.",
      },
      calculation: {
        formula: "dias_restantes = max(0, dia_vencimento - dia_atual); call ITM: S > K, delta_ativo = quantidade, delta_caixa = -quantidade × K; put ITM: S < K, delta_ativo = -quantidade, delta_caixa = quantidade × K; OTM ou S = K: expira sem valor",
        variables: [
          { symbol: "S", meaning: "preço confirmado ou projetado do ativo-base no vencimento", unit: "R$/ação ou cota" },
          { symbol: "K", meaning: "strike do contrato", unit: "R$/ação ou cota" },
          { symbol: "quantidade", meaning: "posição líquida assinada, positiva comprada e negativa vendida", unit: "opções" },
          { symbol: "delta_ativo, delta_caixa", meaning: "movimentos da entrega física sintética", unit: "ações ou cotas, R$" },
        ],
        notes: [
          "O multiplicador atual é 1, então cada opção movimenta uma unidade do ativo-base.",
          "O processamento é automático, idempotente e acontece exatamente uma vez por posição no vencimento.",
          "A marcação teórica antes do vencimento usa dias restantes / 365; não há decisão de exercício antes do vencimento.",
          "OTM expira sem valor; igualdade exata ao strike também não produz entrega.",
        ],
      },
      limitations: [
        "A entrega física é sintética e pode permitir saldo ou posição de ativo negativos no laboratório.",
        "O sistema não modela escolha manual, exercício antes do vencimento, margem ou garantia.",
        "O ciclo não recomenda exercer, encerrar ou montar qualquer posição.",
      ],
    },
  },
  {
    id: "operational-risk-paths",
    category: "simulator",
    title: "Caminhos de risco da carteira confirmada",
    summary: "Projeta diariamente caixa e todas as posições confirmadas em muitos caminhos sintéticos reproduzíveis.",
    searchTerms: ["caminhos de risco", "monte carlo operacional", "carteira completa", "horizonte", "simulações"],
    surfaces: ["v2-risk"],
    settings: ["risk-free-rate", "asset-volatility-annual", "asset-drift-annual"],
    metrics: [
      "risk-horizon-days",
      "risk-simulation-count",
      "risk-seed",
      "risk-median-minimum-equity",
      "risk-median-minimum-loss",
    ],
    relatedTopicIds: ["common-factor-dependence", "risk-loss-bands", "pending-orders-risk-exclusion"],
    blocks: {
      inPlainWords:
        "A análise parte da carteira confirmada completa: caixa, ações, ETFs, calls e puts. Cada caminho cria uma evolução diária possível do patrimônio; o conjunto ajuda a estudar risco de caminho, sem escolher uma previsão como certa.",
      whyItAppears:
        "Horizonte define quantos dias serão projetados, Simulações define quantos caminhos serão agregados e Seed permite repetir a mesma sequência com o mesmo snapshot. As escolhas atuais são 30, 90, 180 ou 252 dias e 500, 1.000, 2.000 ou 5.000 simulações.",
      whatChanges:
        "Cada dia marca ações e ETFs pelos próprios caminhos, reprecifica calls e puts pelo Black-Scholes europeu e aplica vencimento com entrega física quando necessário. O resumo conserva patrimônio final, patrimônio mínimo e percentis, não a matriz completa de preços.",
      example: {
        title: "Carteira mista de PETR4 e VALE3 sintéticas",
        steps: [
          "A conta confirmada possui caixa, PETR4 sintética, VALE3 sintética, uma call e uma put.",
          "Você escolhe horizonte de 90 dias, 2.000 simulações e seed 42.",
          "O motor projeta todas as posições em conjunto e resume o patrimônio mínimo mediano e a distribuição final.",
        ],
        conclusion: "O resultado é um estudo probabilístico sintético da carteira atual, não uma recomendação ou previsão.",
      },
      calculation: {
        formula: "patrimônio(j,0) = patrimônio_confirmado; para t >= 1: patrimônio(j,t) = caixa(j,t) + soma[quantidade_spot × preço_spot(j,t)] + soma[quantidade_opção × preço_teórico_opção(j,t)]; mínimo(j) = min_t patrimônio(j,t)",
        variables: [
          { symbol: "j", meaning: "identificador do caminho reproduzível pela seed", unit: "trajetória" },
          { symbol: "t", meaning: "deslocamento a partir do último dia confirmado, incluindo t = 0", unit: "dia sintético" },
          { symbol: "quantidade", meaning: "posição confirmada assinada", unit: "ações, cotas ou opções" },
          { symbol: "patrimônio", meaning: "caixa mais valor marcado de todas as posições", unit: "R$" },
        ],
        notes: [
          "t = 0 usa o patrimônio confirmado, inclusive a última marcação das opções; a reprecificação teórica começa em t >= 1.",
          "As taxas anuais exibidas em % são convertidas para razão decimal com divisão por 100 antes do motor.",
          "Opções além do horizonte permanecem marcadas pelo valor teórico no último dia; opções que vencem dentro dele passam pelo ciclo físico.",
          "A mediana do patrimônio mínimo é o percentil 50 dos mínimos de cada caminho, e não o mínimo de um caminho médio.",
          "Perda mediana no ponto mínimo é a mediana do patrimônio mínimo menos o capital inicial.",
        ],
      },
      limitations: [
        "Os caminhos usam premissas e choques sintéticos, sem calibração histórica da B3.",
        "A seed dá reprodutibilidade, não maior probabilidade de um caminho acontecer.",
        "A análise não otimiza nem recomenda posições.",
      ],
    },
  },
  {
    id: "common-factor-dependence",
    category: "calculations",
    title: "Dependência sintética por fator comum",
    summary: "Liga os ativos por um choque comum fixo de 0,65 e preserva uma parcela própria para cada ticker.",
    searchTerms: ["fator comum", "0,65", "dependência", "choques correlacionados", "movimento browniano"],
    surfaces: ["v2-risk"],
    settings: ["asset-volatility-annual", "asset-drift-annual"],
    metrics: [],
    relatedTopicIds: ["operational-risk-paths", "asset-volatility-annual", "asset-drift-annual"],
    blocks: {
      inPlainWords:
        "Em cada dia, todos os ativos recebem uma parte do mesmo choque e uma parte própria. Isso cria movimentos relacionados sem obrigar os tickers a andar exatamente juntos.",
      whyItAppears:
        "A carteira tem vários ativos-base. Projetá-los isoladamente perderia a dependência sintética já usada pelo mercado; usar um fator comum mantém uma estrutura simples e reproduzível.",
      whatChanges:
        "O fator comum é fixo em 0,65. Ele não é correlação histórica nem uma matriz estimada com dados reais. Drift e volatilidade anuais do catálogo continuam específicos de cada ativo.",
      example: {
        title: "PETR4 e VALE3 sintéticas no mesmo caminho",
        steps: [
          "No dia projetado, os dois ativos recebem o mesmo choque comum.",
          "Cada um também recebe um choque próprio e usa suas premissas anuais.",
          "Os preços podem se mover juntos ou divergir, sempre de forma sintética e determinada pela seed.",
        ],
        conclusion: "O fator cria dependência de laboratório; ele não mede a relação histórica entre PETR4 e VALE3.",
      },
      calculation: {
        formula: "choque_correlacionado = 0,65 × choque_comum + sqrt(1 - 0,65^2) × choque_próprio; S(t+1) = S(t) × exp[(μ - 0,5 × σ²) / 365 + (σ / sqrt(365)) × choque_correlacionado]",
        variables: [
          { symbol: "choque_comum", meaning: "normal padrão compartilhada por todos os tickers no dia", unit: "desvios-padrão" },
          { symbol: "choque_próprio", meaning: "normal padrão independente do ticker", unit: "desvios-padrão" },
          { symbol: "μ", meaning: "tendência anual do ativo convertida de % para decimal", unit: "1/ano" },
          { symbol: "σ", meaning: "volatilidade anual do ativo convertida de % para decimal", unit: "1/raiz(ano)" },
          { symbol: "S(t)", meaning: "preço sintético do ativo no dia t", unit: "R$/ação ou cota" },
        ],
        notes: [
          "Exemplo: 8% de tendência e 30% de volatilidade entram como μ = 0,08 e σ = 0,30.",
          "O ano usa exatamente 365 dias tanto no drift quanto na difusão.",
          "O piso de preço do caminho atual é R$ 0,01 e os tickers são ordenados antes do consumo aleatório.",
        ],
      },
      limitations: [
        "O coeficiente 0,65 é fixo e não é correlação histórica.",
        "Uma estrutura de fator único não representa todas as dependências de mercado.",
        "O caminho é sintético e não prevê preços.",
      ],
    },
  },
  {
    id: "risk-loss-bands",
    category: "calculations",
    title: "Faixas de perda, toque e recuperação",
    summary: "Mede tocar e terminar abaixo de perdas de 5%, 10% e 20% do capital inicial.",
    searchTerms: ["faixas de perda", "toque", "terminou abaixo", "recuperação", "primeiro toque mediano"],
    surfaces: ["v2-risk"],
    settings: [],
    metrics: [
      "risk-loss-threshold-5",
      "risk-loss-threshold-10",
      "risk-loss-threshold-20",
      "risk-touch-probability",
      "risk-terminal-below-probability",
      "risk-recovery-rate",
      "risk-median-first-touch-day",
    ],
    relatedTopicIds: ["operational-risk-paths", "risk-percentiles-p5", "survival-corridor"],
    blocks: {
      inPlainWords:
        "Cada faixa responde perguntas diferentes: o caminho tocou a perda em algum dia, terminou ainda abaixo dela ou conseguiu terminar acima depois de tocar. O primeiro toque mediano indica quando metade dos toques ocorreu antes e metade depois.",
      whyItAppears:
        "Uma carteira pode atravessar uma perda e se recuperar antes do fim. Separar toque de término evita esconder esse risco de caminho em um único número terminal.",
      whatChanges:
        "Os limites são sempre 95%, 90% e 80% do capital inicial, correspondendo a perdas de 5%, 10% e 20%. Tocar e terminar abaixo incluem igualdade; recuperar exige terminar estritamente acima.",
      example: {
        title: "Faixa de 10% numa conta sintética",
        steps: [
          "O capital inicial é R$ 50.000,00, então o limite de 10% é R$ 45.000,00.",
          "Em 600 de 2.000 caminhos, o patrimônio fica em R$ 45.000,00 ou menos ao menos uma vez.",
          "Se 240 desses 600 terminam estritamente acima do limite, a recuperação entre quem tocou é 40%.",
        ],
        conclusion: "A recuperação usa somente os caminhos que tocaram como denominador; não usa todas as simulações.",
      },
      calculation: {
        formula: "limite_5 = capital inicial x 0,95; limite_10 = capital inicial x 0,90; limite_20 = capital inicial x 0,80; P(toque) = trajetórias_que_tocaram / n; P(terminou_abaixo) = trajetórias_com_final_menor_ou_igual / n; recuperação = trajetórias recuperadas / trajetórias que tocaram",
        variables: [
          { symbol: "capital inicial", meaning: "âncora fixa das três faixas", unit: "R$" },
          { symbol: "n", meaning: "quantidade total de caminhos válidos", unit: "trajetórias" },
          { symbol: "trajetórias recuperadas", meaning: "caminhos que tocaram e terminaram estritamente acima do limite", unit: "trajetórias" },
          { symbol: "primeiro toque", meaning: "primeiro índice diário com patrimônio menor ou igual ao limite", unit: "dia sintético" },
        ],
        notes: [
          "Os percentuais 5%, 10% e 20% entram como razões 0,05, 0,10 e 0,20; por isso os multiplicadores são 0,95, 0,90 e 0,80.",
          "O dia-base confirmado pertence à série como dia 0 e pode ser o primeiro toque.",
          "Se nenhuma trajetória toca, recuperação e mediana do primeiro dia valem null, não 0% nem dia zero.",
        ],
      },
      limitations: [
        "As probabilidades descrevem somente os caminhos e premissas escolhidos.",
        "Recuperar acima da faixa não significa terminar acima do capital inicial.",
        "As faixas não são alertas de compra, venda ou adequação da carteira.",
      ],
    },
  },
  {
    id: "risk-percentiles-p5",
    category: "calculations",
    title: "P5 terminal, mediana final e histograma",
    summary: "Resume a distribuição do patrimônio final sem escolher um caminho isolado como previsão.",
    searchTerms: ["p5 terminal", "percentil", "mediana final", "histograma", "distribuição final"],
    surfaces: ["v2-risk"],
    settings: [],
    metrics: ["risk-terminal-p5", "risk-median-final-equity", "risk-median-final-result", "risk-terminal-histogram"],
    relatedTopicIds: ["expected-shortfall", "survival-corridor", "operational-risk-paths"],
    blocks: {
      inPlainWords:
        "P5 terminal é um patrimônio final baixo dentro da distribuição: cerca de 5% dos caminhos terminam abaixo dele. A mediana final divide a amostra ao meio. O histograma mostra quantos caminhos acabaram em cada faixa de patrimônio.",
      whyItAppears:
        "Percentis e histograma mostram posição e forma da distribuição sem destacar um único melhor ou pior caminho, que seria instável e pouco representativo.",
      whatChanges:
        "Carteira confirmada, horizonte, quantidade de simulações, seed e premissas dos ativos alteram os finais. O cálculo ordena os valores e interpola quando o índice do percentil cai entre duas observações.",
      example: {
        title: "P5 de uma carteira com VALE3 sintética",
        steps: [
          "Foram gerados 1.000 patrimônios finais sintéticos.",
          "O P5 terminal calculado é R$ 43.000,00 e a mediana final é R$ 51.000,00.",
          "O histograma distribui os 1.000 finais em intervalos e mostra frequência e probabilidade de cada intervalo.",
        ],
        conclusion: "P5, mediana e histograma descrevem esta amostra sintética; nenhum deles é previsão ou garantia.",
      },
      calculation: {
        formula: "índice_percentil = (n - 1) x p; Pp = valor_inferior × (1 - peso) + valor_superior × peso; P5 usa p = 0,05; mediana usa p = 0,50; probabilidade_bin = contagem_bin / n",
        variables: [
          { symbol: "n", meaning: "número de patrimônios finais ordenados", unit: "trajetórias" },
          { symbol: "p", meaning: "percentil em razão decimal, como 5% / 100 = 0,05", unit: "razão decimal" },
          { symbol: "peso", meaning: "parte fracionária do índice usada na interpolação linear", unit: "razão decimal" },
          { symbol: "contagem_bin", meaning: "caminhos cujo patrimônio final caiu no intervalo do histograma", unit: "trajetórias" },
        ],
        notes: [
          "A frase '5% dos caminhos terminam abaixo' é uma leitura aproximada do percentil interpolado.",
          "O histograma atual usa 12 intervalos por padrão e inclui marcadores de capital inicial, P5 e mediana.",
          "A mediana do resultado final é calculada sobre patrimônio final menos capital inicial; o cartão principal mostra o patrimônio final mediano.",
          "Resultado final mediano é o percentil 50 dos resultados finais, cada um calculado como patrimônio final menos capital inicial.",
        ],
      },
      limitations: [
        "P5 não é garantia, limite máximo de perda ou piso de patrimônio.",
        "A distribuição sintética não é previsão da B3.",
        "Percentis e histograma não recomendam ajustes na carteira.",
      ],
    },
  },
  {
    id: "expected-shortfall",
    category: "calculations",
    title: "Expected shortfall de 5%",
    summary: "Calcula a média dos resultados finais no grupo de caminhos mais desfavorável da amostra.",
    searchTerms: ["expected shortfall", "es 5%", "cauda", "piores resultados", "perda extrema"],
    surfaces: ["v2-risk"],
    settings: [],
    metrics: ["risk-expected-shortfall-5"],
    relatedTopicIds: ["risk-percentiles-p5", "operational-risk-paths", "risk-loss-bands"],
    blocks: {
      inPlainWords:
        "O expected shortfall olha além do ponto P5 e faz a média dos resultados finais do grupo de 5% mais desfavorável. Ele mostra severidade média da cauda, não o pior caso possível.",
      whyItAppears:
        "Dois conjuntos de caminhos podem ter P5 parecido e perdas bem diferentes dentro da cauda. A média desse grupo acrescenta contexto sobre a intensidade dos resultados ruins.",
      whatChanges:
        "O motor transforma cada patrimônio final em resultado contra o capital inicial, ordena do menor para o maior, pega os primeiros 5% com arredondamento para cima e calcula a média aritmética.",
      example: {
        title: "Cauda de uma carteira com PETR4 sintética",
        steps: [
          "A análise tem 1.000 caminhos, então a cauda usa 50 resultados finais.",
          "Cada resultado é o patrimônio final menos o capital inicial.",
          "A média dos 50 menores resultados é o expected shortfall de 5% exibido em reais.",
        ],
        conclusion: "O ES descreve a cauda desta simulação; não é previsão nem garantia de perda máxima.",
      },
      calculation: {
        formula: "R_i = patrimônio_final_i - capital_inicial; k = ceil(n x 0,05); ES_5 = [soma dos k menores resultados finais ordenados] / k",
        variables: [
          { symbol: "R_i", meaning: "resultado final do caminho i contra o capital inicial", unit: "R$" },
          { symbol: "n", meaning: "quantidade total de trajetórias", unit: "trajetórias" },
          { symbol: "k", meaning: "tamanho inteiro da cauda de 5%, arredondado para cima", unit: "trajetórias" },
          { symbol: "ES_5", meaning: "média aritmética dos resultados finais selecionados", unit: "R$" },
        ],
        notes: [
          "Cinco por cento é convertido para a razão decimal 0,05.",
          "O cálculo atual usa resultados finais, não patrimônios finais, portanto zero representa terminar no capital inicial.",
          "Uma amostra vazia é erro; não vira ES igual a zero.",
        ],
      },
      limitations: [
        "Expected shortfall não é garantia nem pior perda possível.",
        "O valor depende da amostra sintética, horizonte, seed e premissas.",
        "ES não é previsão e não recomenda hedge ou rebalanceamento.",
      ],
    },
  },
  {
    id: "survival-corridor",
    category: "calculations",
    title: "Corredor de sobrevivência",
    summary: "Mostra percentis diários P5 a P95 ao redor da mediana do patrimônio projetado.",
    searchTerms: ["corredor de sobrevivência", "p5 p95", "p25 p75", "mediana diária", "faixa central"],
    surfaces: ["v2-risk"],
    settings: [],
    metrics: ["risk-survival-corridor-p5-p95"],
    relatedTopicIds: ["risk-percentiles-p5", "risk-loss-bands", "operational-risk-paths"],
    blocks: {
      inPlainWords:
        "Em cada dia, o gráfico ordena o patrimônio de todos os caminhos. A faixa externa vai de P5 a P95, a interna de P25 a P75 e a linha central é a mediana P50.",
      whyItAppears:
        "O corredor permite ver quando a dispersão cresce e como ela cruza os limites de 5%, 10% e 20% do capital inicial, sem fingir que existe uma trajetória central garantida.",
      whatChanges:
        "Cada coluna diária é calculada separadamente. Horizonte, carteira, seed, quantidade de caminhos e premissas podem alargar, estreitar ou deslocar as faixas ao longo do tempo.",
      example: {
        title: "Corredor de uma carteira sintética por 90 dias",
        steps: [
          "No dia 0, todos os caminhos partem do patrimônio confirmado.",
          "Ao longo dos dias, P5 e P95 delimitam a faixa externa e P25 e P75 a faixa interna.",
          "A mediana P50 atravessa o centro, enquanto as linhas de perda permanecem ancoradas ao capital inicial.",
        ],
        conclusion: "O corredor mostra dispersão probabilística sintética; não é previsão nem garantia de intervalo futuro.",
      },
      calculation: {
        formula: "para cada dia t: corredor_externo(t) = [P5(t), P95(t)]; corredor_interno(t) = [P25(t), P75(t)]; centro(t) = P50(t), com índice = (n - 1) × p e interpolação linear",
        variables: [
          { symbol: "t", meaning: "dia projetado, incluindo o estado confirmado no índice zero", unit: "dia sintético" },
          { symbol: "P5, P25, P50, P75, P95", meaning: "percentis diários do patrimônio entre todos os caminhos", unit: "R$" },
          { symbol: "p", meaning: "percentual convertido para decimal, por exemplo 95% / 100 = 0,95", unit: "razão decimal" },
          { symbol: "n", meaning: "quantidade de caminhos naquele dia", unit: "trajetórias" },
        ],
        notes: [
          "Cada percentil diário usa a mesma interpolação linear do resumo terminal.",
          "P5-P95 não afirma que 90% do mercado real ficará dentro da faixa; descreve somente a amostra gerada.",
          "Patrimônio mínimo mediano e patrimônio final mediano são cartões separados e não substituem o corredor diário.",
        ],
      },
      limitations: [
        "O corredor P5-P95 não é garantia de cobertura nem intervalo de confiança calibrado historicamente.",
        "A faixa não é previsão e pode mudar com qualquer entrada confirmada ou parâmetro.",
        "O gráfico não recomenda uma decisão de investimento.",
      ],
    },
  },
  {
    id: "pending-orders-risk-exclusion",
    category: "limitations",
    title: "Ordens pendentes fora da análise de risco",
    summary: "Mantém intenções ainda não executadas fora da carteira projetada e mostra um aviso explícito.",
    searchTerms: ["ordens pendentes", "exclusão", "saldos confirmados", "posições confirmadas", "aviso de risco"],
    surfaces: ["v2-risk"],
    settings: [],
    metrics: [],
    relatedTopicIds: ["order-reservations", "operational-risk-paths", "limit-order-execution"],
    blocks: {
      inPlainWords:
        "Ordens pendentes são intenções, não posições confirmadas. Elas ficam excluídas dos caminhos; o painel avisa que somente saldos e posições confirmados são considerados.",
      whyItAppears:
        "Uma ordem pode nunca tocar o preço limite. Projetá-la como executada inventaria caixa e posição que ainda não existem, por isso o Monte Carlo não simula seu preenchimento.",
      whatChanges:
        "Criar ou cancelar uma ordem pendente, sem execução, não muda o resultado da análise. Quando uma ordem é realmente executada e passa a alterar caixa ou posição confirmada, o resultado anterior fica desatualizado e um novo cálculo usa o estado confirmado.",
      example: {
        title: "Compra limitada de VALE3 sintética ainda aberta",
        steps: [
          "A conta tem uma ordem pendente para comprar 100 VALE3 sintéticas.",
          "A análise mantém essa compra fora dos caminhos e exibe o aviso de exclusão.",
          "Se a ordem for preenchida por um candle confirmado, caixa e posição mudam e a próxima análise inclui a execução.",
        ],
        conclusion: "A fronteira evita tratar uma intenção como fato; não estima a chance de preenchimento.",
      },
      calculation: {
        formula: "estado_projetado_inicial = caixa_confirmado + posições_confirmadas; contribuição_de_ordens_pendentes = 0; criar_ou_cancelar_ordem_pendente => snapshot_financeiro_inalterado",
        variables: [
          { symbol: "caixa_confirmado", meaning: "saldo persistido da conta no último dia confirmado", unit: "R$" },
          { symbol: "posições_confirmadas", meaning: "quantidades já executadas de ações, ETFs, calls e puts", unit: "posições" },
          { symbol: "ordens_pendentes", meaning: "intenções limitadas ainda sem preenchimento", unit: "ordens" },
        ],
        notes: [
          "O aviso não bloqueia a análise; ele documenta o limite do snapshot.",
          "Reservas de ordens pendentes continuam existindo na conta operacional, mas não viram execução provável dentro dos caminhos.",
          "A análise não altera, cancela nem executa ordens.",
        ],
      },
      limitations: [
        "O Monte Carlo atual não calcula probabilidade de preenchimento de ordem limitada.",
        "O resultado ignora efeitos futuros possíveis da intenção ainda aberta.",
        "A exclusão é uma regra de consistência, não recomendação para cancelar ou manter a ordem.",
      ],
    },
  },
] satisfies readonly GuideTopic[];
