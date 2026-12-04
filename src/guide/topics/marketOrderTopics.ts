import type { GuideTopic } from "../guideTypes";

export const MARKET_ORDER_TOPICS = [
  {
    id: "account-equity-result",
    category: "calculations",
    title: "Saldo, patrimônio e resultado da conta",
    summary: "Leitura do caixa confirmado, do valor das posições e da diferença contra o capital inicial.",
    searchTerms: ["saldo disponível", "capital inicial", "patrimônio", "resultado", "valor da conta"],
    surfaces: ["v2-market"],
    settings: [],
    metrics: [
      "account-cash-balance",
      "account-initial-capital",
      "account-equity",
      "account-result-absolute",
      "account-result-percent",
    ],
    relatedTopicIds: ["allocation-weight", "daily-result-drawdown", "order-reservations"],
    blocks: {
      inPlainWords:
        "Saldo é o caixa contábil confirmado. Patrimônio soma esse caixa ao valor atual das posições. Resultado compara o patrimônio com o capital inicial fictício.",
      whyItAppears:
        "O resumo da conta mostra esses valores juntos para separar dinheiro em caixa, tamanho total da carteira e ganho ou perda acumulada no estudo.",
      whatChanges:
        "Ordens executadas mudam caixa e posições; novos fechamentos mudam o valor das posições. Uma ordem pendente ainda não debita o caixa contábil, mas sua reserva reduz o saldo livre aceito para novas ordens.",
      example: {
        title: "Conta com PETR4 sintética",
        steps: [
          "Capital inicial: R$ 50.000; saldo em caixa: R$ 40.000.",
          "As posições valem R$ 11.000 no fechamento confirmado.",
          "Patrimônio: R$ 51.000; resultado: R$ 1.000, ou 2% do capital inicial.",
        ],
        conclusion: "O resultado mede a diferença acumulada da conta sintética desde o início.",
      },
      calculation: {
        formula: "valor_posições = Σ(quantidade × último_preço); patrimônio = saldo + valor_posições; resultado = patrimônio - capital_inicial; resultado% = resultado / capital_inicial",
        variables: [
          { symbol: "saldo", meaning: "caixa contábil após ordens já executadas", unit: "R$" },
          { symbol: "quantidade", meaning: "quantidade líquida da posição", unit: "ativos ou contratos" },
          { symbol: "último_preço", meaning: "para ação ou ETF, último fechamento confirmado; para opção operacional, quote.marketPrice gravado como lastPrice da posição", unit: "R$ por unidade" },
          { symbol: "capital_inicial", meaning: "capital fictício no começo da conta", unit: "R$" },
          { symbol: "valor_posições", meaning: "soma do valor marcado de todas as posições", unit: "R$" },
          { symbol: "patrimônio", meaning: "saldo somado ao valor das posições", unit: "R$" },
          { symbol: "resultado/resultado%", meaning: "diferença contra o capital inicial, em valor e proporção", unit: "R$ e %" },
        ],
        notes: [
          "Valores monetários do domínio são arredondados para centavos.",
          "A remarcação teórica de opções pelo Black-Scholes é usada na projeção de risco a partir de t >= 1; ela não substitui quote.marketPrice no patrimônio operacional confirmado.",
          "Se o capital inicial for zero, a interface usa 0 para o percentual em vez de dividir por zero.",
        ],
      },
      limitations: [
        "O rótulo visível Saldo disponível mostra o caixa contábil; reservas pendentes são descontadas separadamente na validação de novas ordens.",
        "Preços e patrimônio são sintéticos e não representam custódia real.",
        "Resultado positivo ou negativo não é recomendação de operação.",
      ],
    },
  },
  {
    id: "allocation-weight",
    category: "calculations",
    title: "Valor e peso da posição",
    summary: "Valor atual de cada posição e sua proporção no patrimônio da conta.",
    searchTerms: ["alocação", "peso na carteira", "valor da posição", "posição atual", "percentual da carteira"],
    surfaces: ["v2-market"],
    settings: [],
    metrics: ["position-current-value", "position-allocation-weight"],
    relatedTopicIds: ["account-equity-result", "daily-result-drawdown"],
    blocks: {
      inPlainWords:
        "O valor da posição é quantidade vezes preço atual. O peso mostra quanto esse valor representa do patrimônio total.",
      whyItAppears:
        "Os cartões de posições usam valor e peso para mostrar onde o patrimônio sintético está concentrado.",
      whatChanges:
        "O peso muda quando a quantidade, o último preço, o saldo ou outra posição muda. Ele é recalculado sobre o patrimônio confirmado atual.",
      example: {
        title: "Peso de VALE3 sintética",
        steps: [
          "100 unidades a R$ 60 valem R$ 6.000.",
          "O patrimônio da conta é R$ 50.000.",
          "O peso da posição é 6.000 / 50.000 = 12%.",
        ],
        conclusion: "O peso é uma proporção da fotografia atual da conta.",
      },
      calculation: {
        formula: "valor = quantidade × último_preço; peso = valor / patrimônio",
        variables: [
          { symbol: "quantidade", meaning: "posição líquida no ativo", unit: "ativos ou contratos" },
          { symbol: "último_preço", meaning: "preço vigente usado na marcação", unit: "R$ por unidade" },
          { symbol: "valor", meaning: "quantidade multiplicada pelo último preço", unit: "R$" },
          { symbol: "patrimônio", meaning: "saldo mais valor de todas as posições", unit: "R$" },
          { symbol: "peso", meaning: "participação da posição no patrimônio", unit: "%" },
        ],
        notes: [
          "O domínio arredonda o valor para centavos. O cartão usa a razão bruta valor / patrimônio e a mostra com formatPercent, que formata a porcentagem exibida com duas casas.",
          "Quando o patrimônio é zero, o peso retornado é 0%.",
        ],
      },
      limitations: [
        "Posições vendidas podem produzir valor e peso negativos.",
        "A soma dos pesos pode não ter a leitura comum de 100% quando há posições vendidas ou patrimônio muito pequeno.",
        "Alocação é descrição da conta sintética, não indicação de diversificação adequada.",
      ],
    },
  },
  {
    id: "daily-result-drawdown",
    category: "calculations",
    title: "Resultado do dia, rentabilidade e pior queda",
    summary: "Três leituras do patrimônio: mudança diária, retorno desde o início e menor nível contra o capital inicial.",
    searchTerms: ["resultado do dia", "rentabilidade", "pior queda", "desempenho", "drawdown"],
    surfaces: ["v2-market"],
    settings: [],
    metrics: [
      "account-day-result-absolute",
      "account-day-result-percent",
      "account-return-percent",
      "account-worst-drop-absolute",
      "account-worst-drop-percent",
    ],
    relatedTopicIds: ["account-equity-result", "allocation-weight", "market-candle-ohlc"],
    blocks: {
      inPlainWords:
        "Resultado do dia compara o patrimônio atual ao dia anterior. Rentabilidade compara o patrimônio atual ao capital inicial. Pior queda mostra quanto o menor patrimônio observado ficou abaixo do capital inicial.",
      whyItAppears:
        "Esses cartões separam o movimento mais recente, o resultado acumulado e o pior nível já confirmado na jornada.",
      whatChanges:
        "Cada novo snapshot confirmado pode mudar as três leituras. No dia sem snapshot anterior, o resultado diário é neutro por definição.",
      example: {
        title: "Leitura de uma conta sintética",
        steps: [
          "Capital inicial: R$ 50.000; patrimônio ontem: R$ 49.000; hoje: R$ 51.000.",
          "Resultado do dia: R$ 2.000, ou 4,08% sobre ontem; rentabilidade: 2% desde o início.",
          "Se o menor patrimônio observado foi R$ 47.500, a pior queda exibida é -R$ 2.500, ou -5% do capital inicial.",
        ],
        conclusion: "Cada percentual usa um ponto de comparação diferente.",
      },
      calculation: {
        formula: "resultado_dia = patrimônio_hoje - patrimônio_anterior; resultado_dia% = resultado_dia / patrimônio_anterior; rentabilidade = (patrimônio_hoje - capital_inicial) / capital_inicial; pior_queda = min(0, menor_patrimônio - capital_inicial)",
        variables: [
          { symbol: "patrimônio_hoje", meaning: "valor confirmado atual da conta", unit: "R$" },
          { symbol: "patrimônio_anterior", meaning: "equity do snapshot do dia anterior", unit: "R$" },
          { symbol: "capital_inicial", meaning: "base fixa da conta", unit: "R$" },
          { symbol: "menor_patrimônio", meaning: "menor equity entre o histórico informado e o valor atual", unit: "R$" },
          { symbol: "resultado_dia/resultado_dia%", meaning: "mudança diária em valor e proporção", unit: "R$ e %" },
          { symbol: "rentabilidade", meaning: "resultado acumulado dividido pelo capital inicial", unit: "%" },
          { symbol: "pior_queda", meaning: "distância negativa do menor patrimônio ao capital inicial", unit: "R$" },
        ],
        notes: [
          "Pior queda percentual = pior_queda / capital_inicial.",
          "A pior queda deste widget é medida contra o capital inicial; não é o drawdown clássico entre um pico e um vale posterior.",
        ],
      },
      limitations: [
        "O histórico contém somente dias confirmados disponíveis para a conta.",
        "Rentabilidade não inclui impostos, corretagem ou custos reais.",
        "Desempenho sintético passado no estudo não é previsão nem recomendação.",
      ],
    },
  },
  {
    id: "synthetic-book-volume",
    category: "simulator",
    title: "Cotação, book e volume sintéticos",
    summary: "Widgets informativos derivados deterministicamente do último candle confirmado.",
    searchTerms: ["book de ofertas", "bid", "ask", "volume sintético", "variação diária"],
    surfaces: ["v2-market"],
    settings: [],
    metrics: [
      "quote-daily-change-percent",
      "quote-day-minimum-price",
      "quote-day-maximum-price",
      "book-best-bid-price",
      "book-best-ask-price",
      "book-bid-depth-percent",
      "book-ask-depth-percent",
      "synthetic-volume",
    ],
    relatedTopicIds: ["synthetic-market", "market-candle-ohlc", "limit-order-execution"],
    blocks: {
      inPlainWords:
        "Cotação, book, profundidade e volume ajudam a ler a tela, mas são números sintéticos calculados a partir do último candle. Não existe uma fila real de compradores e vendedores.",
      whyItAppears:
        "Os widgets dão contexto visual de terminal: variação, mínima, máxima, melhor bid, melhor ask, três níveis de cada lado e volume compacto.",
      whatChanges:
        "Quando um novo candle é confirmado, os widgets são refeitos de forma determinística. A mesma entrada produz a mesma saída.",
      example: {
        title: "Book informativo de PETR4 sintética",
        steps: [
          "O último fechamento confirmado é R$ 30,60.",
          "O melhor bid aparece a R$ 30,59 e o melhor ask a R$ 30,61.",
          "Quantidades e profundidade são derivadas do ticker e do dia, somente para visualização.",
        ],
        conclusion: "O book descreve uma ambientação sintética e não executa ordens.",
      },
      calculation: {
        formula: "variação = fechamento_atual / fechamento_anterior - 1; volume = arred(fecha × 1.000 + (máxima - mínima) × 100.000); bid_n = fecha - R$ 0,01 × n; ask_n = fecha + R$ 0,01 × n",
        variables: [
          { symbol: "fecha", meaning: "último fechamento confirmado", unit: "R$ por ativo" },
          { symbol: "fechamento_anterior", meaning: "fechamento confirmado imediatamente anterior", unit: "R$ por ativo" },
          { symbol: "máxima/mínima", meaning: "extremos do último candle", unit: "R$ por ativo" },
          { symbol: "n", meaning: "nível 1, 2 ou 3 do book sintético", unit: "nível" },
          { symbol: "variação", meaning: "mudança proporcional entre os dois fechamentos", unit: "%" },
          { symbol: "volume", meaning: "quantidade sintética derivada do preço e da faixa", unit: "unidades sintéticas" },
          { symbol: "bid_n/ask_n", meaning: "preços do nível n nos lados comprador e vendedor", unit: "R$ por ativo" },
          { symbol: "profundidade", meaning: "quantidade do lado dividida pela soma dos dois lados", unit: "%" },
        ],
        notes: [
          "Sem fechamento anterior, a variação exibida é 0%.",
          "Quantidades do book usam um hash determinístico de ticker, dia, lado e nível; profundidades bid e ask somam 100%.",
        ],
      },
      limitations: [
        "Bid, ask, spread, volume e profundidade não vêm de ofertas reais.",
        "Ordens não são executadas contra esse book; a execução limitada usa o candle confirmado.",
        "Os widgets são informativos e não recomendam preço ou lado de ordem.",
      ],
    },
  },
  {
    id: "order-reservations",
    category: "simulator",
    title: "Reservas de ordens pendentes",
    summary: "Bloqueios que impedem usar duas vezes o mesmo caixa ou a mesma quantidade enquanto uma ordem está aberta.",
    searchTerms: ["reserva", "saldo livre", "caixa reservado", "quantidade bloqueada", "ordem pendente"],
    surfaces: ["v2-market"],
    settings: [],
    metrics: [
      "pending-order-reserved-cash",
      "pending-order-blocked-quantity",
      "pending-order-cancellation",
    ],
    relatedTopicIds: ["account-equity-result", "limit-order-execution", "timeline-checkpoints-resume"],
    blocks: {
      inPlainWords:
        "Uma compra limitada pendente reserva caixa. Uma venda limitada pendente bloqueia quantidade da posição. Assim, o mesmo recurso não pode financiar duas ordens ao mesmo tempo.",
      whyItAppears:
        "O painel mostra Reservado ou Bloqueado, e a boleta valida novas ordens usando somente caixa e quantidade livres.",
      whatChanges:
        "Criar uma ordem pendente reduz o recurso livre, sem lançar a execução no caixa. Preencher consome o recurso; cancelar libera a reserva ou o bloqueio.",
      example: {
        title: "Reserva de uma compra sintética",
        steps: [
          "Uma conta tem R$ 10.000 de caixa e cria ordem de 100 unidades a R$ 30.",
          "A ordem reserva R$ 3.000; o caixa contábil continua R$ 10.000 até a execução.",
          "O saldo livre para novas ordens passa a R$ 7.000; cancelar devolve os R$ 3.000 ao saldo livre.",
        ],
        conclusion: "Reserva não é débito: é um bloqueio temporário do recurso.",
      },
      calculation: {
        formula: "reserva_compra = quantidade × preço_limite; saldo_livre = caixa - Σ reservas; quantidade_disponível = max(0, posição - Σ bloqueios_de_venda)",
        variables: [
          { symbol: "quantidade", meaning: "tamanho da ordem limitada", unit: "ativos" },
          { symbol: "preço_limite", meaning: "maior preço aceito na compra pendente", unit: "R$ por ativo" },
          { symbol: "caixa", meaning: "saldo contábil confirmado", unit: "R$" },
          { symbol: "bloqueios_de_venda", meaning: "quantidades das vendas pendentes do ticker", unit: "ativos" },
          { symbol: "reserva_compra", meaning: "caixa bloqueado por uma compra limitada", unit: "R$" },
          { symbol: "saldo_livre", meaning: "caixa restante depois das reservas", unit: "R$" },
          { symbol: "quantidade_disponível", meaning: "posição restante depois dos bloqueios", unit: "ativos" },
        ],
        notes: [
          "Somente ordens pending da mesma conta e simulação entram nas somas.",
          "Reservas de compra são arredondadas para centavos; quantidades aceitam até seis casas na normalização.",
        ],
      },
      limitations: [
        "A aplicação não simula margem, garantia ou aluguel de ativos para essas ordens.",
        "A reserva não altera o patrimônio até ocorrer uma execução.",
        "O mecanismo evita duplicidade no laboratório, sem representar regras completas de corretora.",
      ],
    },
  },
  {
    id: "limit-order-execution",
    category: "simulator",
    title: "Execução de ordem limitada",
    summary: "Regra de preenchimento por abertura favorável ou toque da mínima ou máxima do candle confirmado.",
    searchTerms: ["preço limite", "gap", "toque", "preenchimento", "cancelamento de ordem"],
    surfaces: ["v2-market"],
    settings: [],
    metrics: [
      "limit-order-price",
      "pending-order-status",
      "pending-order-created-day",
      "pending-order-filled-day",
      "pending-order-filled-price",
      "limit-order-gap-execution",
      "limit-order-touch-execution",
    ],
    relatedTopicIds: ["market-candle-ohlc", "order-reservations", "playback-controls"],
    blocks: {
      inPlainWords:
        "Na boleta, uma ordem a mercado usa imediatamente o último fechamento confirmado. A ordem limitada espera um candle: compra usa abertura ou mínima; venda usa abertura ou máxima.",
      whyItAppears:
        "O painel mostra preço limite, status, criação e preenchimento. A Timeline e o gráfico registram a execução quando a regra encontra gap ou toque.",
      whatChanges:
        "No gap favorável, a execução usa a abertura, que é melhor que o limite. No toque, usa o preço limite. Sem toque, a ordem continua pendente; cancelar muda o status e libera recursos.",
      example: {
        title: "Compra limitada de PETR4 sintética",
        steps: [
          "A ordem de compra tem limite de R$ 30,00.",
          "Se o candle abrir a R$ 29,80, há gap favorável e o fill ocorre a R$ 29,80.",
          "Se abrir a R$ 30,20 e a mínima tocar R$ 30,00, o fill ocorre a R$ 30,00; se a mínima ficar acima, permanece pendente.",
        ],
        conclusion: "A execução usa somente OHLC confirmado, nunca o book sintético ou um candle oculto.",
      },
      calculation: {
        formula: "Regra operacional descrita em etapas",
        variables: [
          { symbol: "limite", meaning: "preço máximo na compra ou mínimo na venda", unit: "R$ por ativo" },
          { symbol: "OHLC", meaning: "abertura, máxima, mínima e fechamento confirmados do dia", unit: "R$ por ativo" },
        ],
        notes: [
          "1. Compra: se abertura ≤ limite, executa na abertura; senão, se mínima ≤ limite, executa no limite.",
          "2. Venda: se abertura ≥ limite, executa na abertura; senão, se máxima ≥ limite, executa no limite.",
          "3. Sem condição de gap ou toque, mantém status Pendente.",
          "4. Após fill, registra dia, preço, ordem, segmento e candle, e solicita pausa do playback.",
        ],
      },
      limitations: [
        "A regra não modela fila, execução parcial, liquidez, slippage ou volume real.",
        "O book visível não participa do preenchimento.",
        "Status e preços descrevem ordens simuladas, sem envio a corretora e sem recomendação.",
      ],
    },
  },
] satisfies readonly GuideTopic[];
