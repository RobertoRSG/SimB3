import type { GuideTopic } from "../guideTypes";

export const SIMULATOR_TOPICS = [
  {
    id: "synthetic-market",
    category: "simulator",
    title: "Mercado sintético",
    summary: "Mercado de laboratório gerado localmente, sem cotações reais da B3.",
    searchTerms: ["mercado sintético", "preço simulado", "caminho de preços", "fechamento", "dependência"],
    surfaces: ["v2-market", "shared"],
    settings: ["asset-volatility-annual", "asset-drift-annual"],
    metrics: ["synthetic-market-price", "order-ticket-price"],
    relatedTopicIds: ["market-candle-ohlc", "scenario-shocks", "seed-reproducibility"],
    blocks: {
      inPlainWords:
        "A aplicação cria preços para estudo. Os tickers são nomes simbólicos, mas os valores não vêm da B3, de corretora nem de uma transmissão ao vivo.",
      whyItAppears:
        "Esse mercado permite acompanhar uma conta, enviar ordens simuladas e avançar o tempo sem depender de dados externos.",
      whatChanges:
        "Cada novo dia combina tendência, volatilidade, cenário e números reproduzíveis. Só o dia revelado passa a afetar conta, gráfico e Timeline.",
      example: {
        title: "Um fechamento de PETR4 sintética",
        steps: [
          "O dia começa no fechamento confirmado anterior, por exemplo R$ 32,00.",
          "O motor combina as premissas e o choque sintético daquele dia.",
          "O novo fechamento é gravado, por exemplo R$ 32,41, quando o dia é confirmado.",
        ],
        conclusion: "O preço serve ao laboratório sintético e não reproduz uma cotação real.",
      },
      calculation: {
        formula: "Fechamento = max(R$ 0,01, Abertura × exp(μ_dia - 0,5 × difusão² + difusão × choque) × choque_cenário)",
        variables: [
          { symbol: "Abertura", meaning: "preço no começo do dia, vindo do fechamento anterior", unit: "R$ por ativo" },
          { symbol: "Fechamento", meaning: "preço sintético calculado para o fim do dia", unit: "R$ por ativo" },
          { symbol: "μ_dia", meaning: "soma das tendências anuais do ativo e do cenário dividida por 365", unit: "1/dia" },
          { symbol: "difusão", meaning: "volatilidade efetiva anual dividida por √365", unit: "1/√dia" },
          { symbol: "choque", meaning: "combinação dos números aleatórios comum e próprio do ativo", unit: "desvio-padrão" },
          { symbol: "choque_cenário", meaning: "multiplicador do choque programado, ou 1 nos outros dias", unit: "multiplicador" },
        ],
        notes: [
          "A interface mostra % a.a.; o motor usa razão decimal em 1/ano antes de gerar cada caminho.",
          "O motor faz a média da volatilidade anual do ativo e da volatilidade anual do cenário já ajustada.",
          "O fator comum 0,65 cria dependência sintética entre ativos; não é correlação histórica estimada.",
          "O Preço sintético sugerido exibido pela boleta é o asset.syntheticPrice do catálogo, o preço sintético inicial do catálogo. Ele identifica a referência inicial do ativo e não muda para acompanhar candles confirmados.",
          "O campo de preço da ordem é separado: getOrderTicketPrice usa o último fechamento confirmado quando há conta e histórico. Antes de existir histórico confirmado, ou sem conta, usa asset.syntheticPrice. Em ordem a mercado, o campo aparece como Fechamento confirmado; em ordem limitada, a pessoa informa o Preço limite.",
        ],
      },
      limitations: [
        "Não inclui dados ao vivo, liquidez real, notícias ou formação real de preços.",
        "O fator 0,65 não é correlação histórica e não mede a relação real entre tickers.",
        "O resultado é sintético, para estudo e sem recomendação operacional.",
      ],
    },
  },
  {
    id: "market-candle-ohlc",
    category: "simulator",
    title: "Candle OHLC",
    summary: "Registro diário de abertura, máxima, mínima e fechamento do ativo sintético.",
    searchTerms: ["OHLC", "abertura", "máxima", "mínima", "candle"],
    surfaces: ["v2-market"],
    settings: ["asset-volatility-annual", "asset-drift-annual"],
    metrics: [
      "candle-open-price",
      "candle-high-price",
      "candle-low-price",
      "candle-close-price",
      "candle-effective-volatility-annual",
    ],
    relatedTopicIds: ["synthetic-market", "scenario-shocks", "limit-order-execution"],
    blocks: {
      inPlainWords:
        "Cada candle resume um dia: onde o preço abriu, o ponto mais alto, o mais baixo e onde fechou. OHLC é a sigla desses quatro valores.",
      whyItAppears:
        "O gráfico usa os candles confirmados, e ordens limitadas usam abertura, mínima e máxima para decidir se houve gap ou toque.",
      whatChanges:
        "A volatilidade efetiva altera a amplitude dos novos candles. Candles confirmados ficam persistidos e não são recalculados quando uma configuração muda.",
      example: {
        title: "Candle diário de VALE3 sintética",
        steps: [
          "Abertura: R$ 60,00 e fechamento: R$ 60,40.",
          "O intervalo sintético produz mínima de R$ 59,70 e máxima de R$ 60,85.",
          "O gráfico grava os quatro preços com duas casas decimais.",
        ],
        conclusion: "O candle descreve o dia sintético confirmado, não negociações reais.",
      },
      calculation: {
        formula: "amplitude = max(abertura, fechamento) × max(0,001, σ_efetiva/√365) × (0,35 + |choque_intervalo|); máxima = max(O, C, max(O,C)+amplitude); mínima = min(O, C, min(O,C)-amplitude)",
        variables: [
          { symbol: "O", meaning: "abertura: fechamento persistido e arredondado do candle anterior; no primeiro candle do segmento, preço inicial do segmento", unit: "R$ por ativo" },
          { symbol: "C", meaning: "fechamento sintético do dia", unit: "R$ por ativo" },
          { symbol: "amplitude", meaning: "faixa sintética adicionada ao redor de abertura e fechamento", unit: "R$ por ativo" },
          { symbol: "máxima/mínima", meaning: "extremos persistidos do candle", unit: "R$ por ativo" },
          { symbol: "σ_efetiva", meaning: "volatilidade anual decimal efetivamente usada", unit: "1/ano" },
          { symbol: "choque_intervalo", meaning: "número reproduzível que amplia a faixa intradiária", unit: "desvio-padrão" },
        ],
        notes: [
          "A interface mostra % a.a.; o motor usa razão decimal em 1/ano.",
          "No motor, o piso interno 0,0001 = 0,01% a.a.; não significa 0,0001%.",
          "Preços são arredondados para centavos e nunca ficam abaixo de R$ 0,01.",
          "A máxima nunca fica abaixo da abertura ou do fechamento; a mínima nunca fica acima deles.",
        ],
      },
      limitations: [
        "A faixa intradiária é gerada por regra sintética, não por negócios reais.",
        "O candle não traz volume real, fila de ofertas ou horário de cada negócio.",
        "A forma do candle não é recomendação de compra ou venda.",
      ],
    },
  },
  {
    id: "scenario-shocks",
    category: "simulator",
    title: "Cenário e choques",
    summary: "Preset que acrescenta tendência, volatilidade e, quando previsto, um choque em um dia do segmento.",
    searchTerms: ["cenário", "choque", "preset", "volatility shift", "crise e recuperação"],
    surfaces: ["v2-market", "v1-legacy"],
    settings: ["asset-volatility-annual", "asset-drift-annual"],
    metrics: [],
    relatedTopicIds: ["synthetic-market", "asset-volatility-annual", "asset-drift-annual"],
    blocks: {
      inPlainWords:
        "Um cenário é um conjunto pronto de condições para fazer uma pergunta de estudo, como uma queda brusca ou um período lateral. Ele não conta o que acontecerá no mercado real.",
      whyItAppears:
        "Ao gerar um segmento, o cenário acrescenta sua tendência e volatilidade às premissas do ativo e pode aplicar um salto percentual em um dia programado.",
      whatChanges:
        "Trocar o cenário muda apenas o próximo futuro gerado. Dias confirmados não são refeitos, e um futuro reservado precisa ser descartado antes de gerar outro.",
      example: {
        title: "Choque em um caminho sintético",
        steps: [
          "O cenário define choque de -12% no dia 7.",
          "No dia 7, o fechamento calculado recebe o multiplicador 0,88.",
          "Nos demais dias, o multiplicador de choque é 1.",
        ],
        conclusion: "O choque força uma condição de laboratório para observar consequências.",
      },
      calculation: {
        formula: "σ_cenário = volatilidade_exibida_cenário / 100; μ_cenário = tendência_exibida_cenário / 100; choque = choque_exibido / 100; σ_cenário_ajustada = max(0, σ_cenário × (1 + ajuste)); multiplicador = 1 + choque no dia programado, senão 1",
        variables: [
          { symbol: "volatilidade_exibida_cenário", meaning: "volatilidade anual mostrada para o preset", unit: "% a.a." },
          { symbol: "tendência_exibida_cenário", meaning: "tendência anual mostrada para o preset", unit: "% a.a." },
          { symbol: "choque_exibido", meaning: "salto mostrado para o dia programado", unit: "% do preço" },
          { symbol: "σ_cenário", meaning: "volatilidade anual do preset convertida para o motor", unit: "1/ano" },
          { symbol: "μ_cenário", meaning: "tendência anual do preset convertida para o motor", unit: "1/ano" },
          { symbol: "σ_cenário_ajustada", meaning: "volatilidade decimal do cenário depois do ajuste", unit: "1/ano" },
          { symbol: "ajuste", meaning: "mudança proporcional de volatilidade do preset", unit: "razão decimal" },
          { symbol: "choque", meaning: "salto convertido para multiplicador interno", unit: "razão decimal" },
          { symbol: "dia programado", meaning: "posição do choque dentro do segmento", unit: "dia sintético" },
          { symbol: "multiplicador", meaning: "fator aplicado ao fechamento no dia do choque", unit: "multiplicador" },
        ],
        notes: [
          "A interface mostra % a.a.; o motor usa razão decimal em 1/ano.",
          "O choque percentual deve ser maior que -100%, para o multiplicador permanecer positivo.",
          "A tendência do cenário é somada à tendência do ativo; a volatilidade é combinada por média.",
        ],
      },
      limitations: [
        "Nomes inspirados em situações de mercado não tornam o cenário histórico.",
        "O choque não modela liquidez, notícia ou duração intradiária do evento.",
        "Comparar cenários é estudo sintético, sem recomendação.",
      ],
    },
  },
  {
    id: "seed-reproducibility",
    category: "simulator",
    title: "Seed e reprodução do caminho",
    summary: "Número que permite repetir a mesma sequência quando todas as demais entradas também são iguais.",
    searchTerms: ["seed", "semente", "reprodutibilidade", "determinismo", "repetir cenário"],
    surfaces: ["v2-market", "v2-risk", "shared"],
    settings: [],
    metrics: [],
    relatedTopicIds: ["synthetic-market", "scenario-shocks", "project-export-import"],
    blocks: {
      inPlainWords:
        "Seed é o número de partida do sorteio sintético. Com a mesma seed e as mesmas entradas, a aplicação repete o caminho.",
      whyItAppears:
        "Ela ajuda a comparar estudos sem trocar silenciosamente a sequência aleatória usada na geração.",
      whatChanges:
        "Mudar a seed cria outra sequência futura. Manter a seed, mas mudar ativo, premissas, dia inicial ou versão do algoritmo, também pode mudar o resultado.",
      example: {
        title: "Repetir um segmento sintético",
        steps: [
          "Gere 30 dias com seed 123 e um conjunto definido de premissas.",
          "Refaça o estudo com seed 123 e todas as mesmas entradas.",
          "Os mesmos candles são produzidos na mesma versão do algoritmo.",
        ],
        conclusion: "A seed dá reprodutibilidade, não certeza sobre o mercado.",
      },
      calculation: {
        formula: "Regra operacional descrita em etapas",
        variables: [
          { symbol: "entrada", meaning: "seed, ticker, dia inicial, versão do algoritmo e premissas", unit: "conjunto de valores" },
        ],
        notes: [
          "1. A aplicação combina a seed principal com ticker, dia inicial e versão do algoritmo.",
          "2. Essa combinação inicia sequências determinísticas para o fator comum e para cada ativo.",
          "3. As sequências só repetem o resultado quando as demais entradas também são iguais.",
        ],
      },
      limitations: [
        "A seed não transforma o caminho em previsão.",
        "Resultados podem mudar quando a versão do algoritmo ou qualquer premissa muda.",
        "Repetibilidade matemática não representa frequência histórica.",
      ],
    },
  },
  {
    id: "reserved-future",
    category: "simulator",
    title: "Futuro reservado",
    summary: "Conjunto de candles já gerado e persistido, mas oculto até cada dia ser confirmado.",
    searchTerms: ["futuro reservado", "dias ocultos", "segmento", "revelar", "dia confirmado"],
    surfaces: ["v2-market", "shared"],
    settings: [],
    metrics: [],
    relatedTopicIds: ["playback-controls", "timeline-checkpoints-resume", "incremental-persistence"],
    blocks: {
      inPlainWords:
        "Ao gerar um segmento, o futuro é gerado e salvo, mas fica oculto. A conta só conhece o que já foi revelado.",
      whyItAppears:
        "Essa separação permite reproduzir o mercado dia a dia sem usar antecipadamente preços futuros para ordens, saldo ou resultado.",
      whatChanges:
        "Revelar um dia confirma seus candles e atualiza a conta. Aplicar novas premissas pode descartar somente a parte oculta, mediante confirmação; o histórico revelado fica intacto.",
      example: {
        title: "Segmento sintético de 30 dias",
        steps: [
          "No dia 10, você gera um segmento até o dia 40.",
          "Os 30 dias são persistidos como futuro reservado e oculto; a conta continua no dia 10.",
          "Ao avançar, o dia 11 é confirmado e passa a afetar a carteira.",
        ],
        conclusion: "Gerar não é confirmar: somente dias revelados entram na jornada.",
      },
      calculation: {
        formula: "Regra operacional descrita em etapas",
        variables: [
          { symbol: "cursor", meaning: "último dia revelado do segmento", unit: "dia sintético" },
        ],
        notes: [
          "1. Gerar segmento cria candles e mantém o cursor no dia atual.",
          "2. Filtros de leitura expõem somente candles com dia menor ou igual ao cursor.",
          "3. Cada confirmação move o cursor e aplica o fechamento à conta.",
        ],
      },
      limitations: [
        "O futuro reservado não é uma previsão nem fica visível antes da confirmação.",
        "Editar um rascunho não descarta dias; o descarte exige aplicar e confirmar.",
        "Dados ocultos não podem ser usados para executar ordens antecipadamente.",
      ],
    },
  },
  {
    id: "playback-controls",
    category: "simulator",
    title: "Playback e controles de tempo",
    summary: "Controles que confirmam o futuro reservado em lotes sequenciais e persistidos.",
    searchTerms: ["playback", "reproduzir", "pausar", "avançar dia", "velocidade 10x"],
    surfaces: ["v2-market"],
    settings: [],
    metrics: [],
    relatedTopicIds: ["reserved-future", "limit-order-execution", "incremental-persistence"],
    blocks: {
      inPlainWords:
        "O playback revela dias em sequência. As velocidades mudam quantos dias são confirmados por ciclo, não a duração econômica de cada dia.",
      whyItAppears:
        "Ele permite acompanhar a jornada automaticamente, pausar para inspecionar, avançar exatamente um dia ou processar o restante.",
      whatChanges:
        "1x, 2x, 5x e 10x confirmam 1, 2, 5 ou 10 dias por ciclo de 900 ms. Uma nova velocidade vale no próximo ciclo ainda não iniciado.",
      example: {
        title: "Reprodução de um mercado sintético em 5x",
        steps: [
          "O segmento está pausado no dia 20.",
          "Em 5x, o próximo ciclo tenta confirmar até cinco dias, um após o outro.",
          "Se uma ordem limitada preencher no dia 23, o lote para e o playback pausa para inspeção.",
        ],
        conclusion: "O ciclo respeita o fim do segmento e a pausa automática de preenchimento.",
      },
      calculation: {
        formula: "dias por ciclo = {1x: 1, 2x: 2, 5x: 5, 10x: 10}; intervalo entre ciclos = 900 ms",
        variables: [
          { symbol: "velocidade", meaning: "lote selecionado para o próximo ciclo", unit: "dias/ciclo" },
          { symbol: "intervalo", meaning: "espera agendada depois de um commit concluído", unit: "milissegundos" },
        ],
        notes: [
          "Os ciclos são sequenciais: um novo temporizador é criado somente após o commit anterior.",
          "Pausar deixa no máximo o lote em gravação terminar; Avançar dia confirma exatamente mais um dia; Final processa o restante e ainda respeita fills.",
        ],
      },
      limitations: [
        "900 ms é intervalo do controle, não tempo de pregão real.",
        "Renderização e persistência podem influenciar a duração absoluta percebida.",
        "A velocidade não altera os preços já gerados.",
      ],
    },
  },
  {
    id: "timeline-checkpoints-resume",
    category: "simulator",
    title: "Timeline, pontos de controle e retomada",
    summary: "Registro persistido dos eventos e fotografias usadas para acompanhar ou retomar a jornada.",
    searchTerms: ["Timeline", "ledger", "ponto de controle", "checkpoint", "retomar deste dia"],
    surfaces: ["v2-market", "v2-options", "shared"],
    settings: [],
    metrics: [],
    relatedTopicIds: ["reserved-future", "incremental-persistence", "project-export-import"],
    blocks: {
      inPlainWords:
        "A Timeline é o ledger persistido da simulação: um livro em ordem de dias com ordens, avanços, opções, mudanças e retomadas. Pontos de controle são fotos nomeadas da conta.",
      whyItAppears:
        "O gráfico usa os eventos da Timeline para marcadores, e os snapshots diários permitem reconstruir a conta em um dia confirmado.",
      whatChanges:
        "Retomar um dia restaura a foto da conta e remove o futuro posterior daquela conta. Eventos, candles, ordens e configurações futuras deixam de fazer parte da jornada ativa.",
      example: {
        title: "Retomar o dia 12 de uma conta sintética",
        steps: [
          "A conta já chegou ao dia 20 e tem snapshot do dia 12.",
          "Você confirma Retomar deste dia no dia 12.",
          "A conta volta à foto do dia 12, o futuro posterior é descartado e a Timeline recebe o evento de retomada.",
        ],
        conclusion: "A retomada cria uma nova continuação a partir de um estado confirmado.",
      },
      calculation: {
        formula: "Regra operacional descrita em etapas",
        variables: [
          { symbol: "dia de retomada", meaning: "dia que possui snapshot válido da conta", unit: "dia sintético" },
        ],
        notes: [
          "1. A aplicação localiza exatamente um snapshot da conta e simulação no dia escolhido.",
          "2. Restaura caixa, posições, preços, ordens pendentes e configurações válidas naquele dia.",
          "3. Mantém registros até o dia e descarta ou marca como descartados os registros posteriores.",
          "4. Acrescenta um evento de retomada ao ledger persistido.",
        ],
      },
      limitations: [
        "Sem snapshot válido, o dia não pode ser retomado.",
        "Um ponto de controle ajuda a comparar fotos, mas não substitui o snapshot diário da retomada.",
        "Retomar remove a continuação posterior da jornada ativa; não é uma previsão alternativa automática.",
      ],
    },
  },
  {
    id: "incremental-persistence",
    category: "simulator",
    title: "Persistência incremental",
    summary: "Gravação local que salva diferenças por identificação antes de aplicar uma transição na tela.",
    searchTerms: ["IndexedDB", "persistência", "salvar", "diff incremental", "transação atômica"],
    surfaces: ["shared"],
    settings: [],
    metrics: [],
    relatedTopicIds: ["project-export-import", "timeline-checkpoints-resume", "playback-controls"],
    blocks: {
      inPlainWords:
        "O projeto é salvo no navegador. Nas mudanças normais da V2, a aplicação grava somente registros incluídos, alterados ou removidos.",
      whyItAppears:
        "Mercado, conta, Timeline e ordens precisam permanecer coerentes depois de recarregar a página, inclusive durante o playback.",
      whatChanges:
        "A tela recebe o novo estado somente depois do sucesso da gravação. Se uma fila falha, a próxima transição tenta substituir o estado completo para reconstruir uma base confiável.",
      example: {
        title: "Confirmar um dia sintético",
        steps: [
          "O playback prepara o novo candle, snapshot, conta e eventos.",
          "A persistência calcula diferenças por id e grava tudo em uma transação.",
          "Somente depois do sucesso a tela mostra o novo dia.",
        ],
        conclusion: "Persistir antes de aplicar evita que a tela confirme um estado que não foi salvo.",
      },
      calculation: {
        formula: "Regra operacional descrita em etapas",
        variables: [
          { symbol: "diff por id", meaning: "registros a excluir e registros a inserir ou atualizar", unit: "operações de armazenamento" },
        ],
        notes: [
          "1. Compara cada coleção anterior e nova pelo identificador estável.",
          "2. Executa deletes e puts em uma única transação de leitura e escrita.",
          "3. Aguarda a conclusão da transação antes de aplicar o estado React.",
          "4. Após falha, usa replace integral na próxima transição que chegar à vez e só então retorna aos diffs.",
        ],
      },
      limitations: [
        "Os dados ficam no armazenamento local deste navegador, sem conta online ou backend.",
        "Limpar os dados do navegador pode remover o projeto se não houver exportação.",
        "Persistência não transforma valores sintéticos em dados reais.",
      ],
    },
  },
  {
    id: "project-export-import",
    category: "simulator",
    title: "Exportação e importação do projeto",
    summary: "Arquivo JSON versionado que transporta o estado persistido do laboratório.",
    searchTerms: ["exportar", "importar", "JSON", "backup", "versão do projeto"],
    surfaces: ["shared"],
    settings: [],
    metrics: [],
    relatedTopicIds: ["incremental-persistence", "seed-reproducibility", "timeline-checkpoints-resume"],
    blocks: {
      inPlainWords:
        "Exportar cria um arquivo de texto estruturado com o projeto. Importar valida esse arquivo e substitui o projeto local pelo conteúdo aceito.",
      whyItAppears:
        "O arquivo preserva estudos entre navegadores ou sessões e registra as entradas necessárias para continuar uma simulação sintética.",
      whatChanges:
        "A importação pode trocar todas as simulações visíveis. Ela preserva coleções reconhecidas, como contas, Timeline, segmentos, candles, snapshots, ordens e opções.",
      example: {
        title: "Levar um estudo sintético para outra sessão",
        steps: [
          "Você exporta o projeto depois do dia 30.",
          "O JSON guarda versão, simulações e registros relacionados.",
          "Ao importar um arquivo válido, o estado salvo é reconstruído e pode continuar do dia confirmado.",
        ],
        conclusion: "O arquivo é uma cópia do laboratório, não um extrato de corretora.",
      },
      calculation: {
        formula: "Regra operacional descrita em etapas",
        variables: [
          { symbol: "schemaVersion", meaning: "versão do contrato usada para validar o arquivo", unit: "identificador de versão" },
        ],
        notes: [
          "1. Exportar serializa as coleções reconhecidas e a data de exportação em JSON.",
          "2. Importar primeiro interpreta e valida a estrutura e as relações do arquivo.",
          "3. Registros legados aceitos são normalizados antes da substituição integral do estado local.",
        ],
      },
      limitations: [
        "O arquivo pode conter dados escritos pelo usuário e deve ser guardado com cuidado.",
        "Arquivos inválidos ou versões não aceitas são rejeitados.",
        "Exportar não envia o projeto para nuvem nem busca atualizações de mercado.",
      ],
    },
  },
] satisfies readonly GuideTopic[];
