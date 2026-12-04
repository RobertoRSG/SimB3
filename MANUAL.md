# Manual da Aplicacao

## 1. O que e a aplicacao

O **SimB3** e uma aplicacao web local para estudar estrategias com:

- acoes
- ETFs
- opcoes de compra, chamadas de calls
- opcoes de venda, chamadas de puts

A ideia e permitir que uma pessoa monte uma carteira teorica, teste cenarios de preco e veja como o resultado pode mudar em diferentes situacoes.

Ela funciona como um laboratorio. Voce cria uma simulacao, adiciona operacoes, compara carteiras, salva resultados e registra observacoes.

## 2. Qual problema ela resolve

No mercado financeiro, uma operacao pode ter varios resultados possiveis. O resultado muda conforme:

- o preco do ativo sobe ou cai
- o tempo passa
- a volatilidade muda
- a estrategia usa compra ou venda
- a estrategia mistura acoes e opcoes

Fazer essas contas manualmente e dificil, principalmente quando existem varias pernas na mesma estrategia.

A aplicacao resolve isso mostrando, de forma visual, o que pode acontecer com uma estrategia antes de qualquer operacao real.

Importante: a aplicacao **nao recomenda investimentos**, **nao envia ordens** e **nao recebe cotacoes ao vivo da B3**. Os precos padrao sao uma fotografia de fechamento com data declarada; depois do inicio, candles, trajetorias e resultados sao sinteticos e teoricos.

## 3. Como a aplicacao funciona no geral

A aplicacao e organizada em cinco ideias principais:

1. **Simulacao**
   Um estudo completo sobre um ativo base, como `PETR4 sintetica`.

2. **Carteira**
   Um conjunto de posicoes dentro da simulacao. Uma simulacao pode ter varias carteiras.

3. **Pernas**
   Cada item da carteira. Uma perna pode ser uma acao, ETF, call ou put.

4. **Cenario**
   Uma hipotese sobre como o preco do ativo pode se comportar ao longo do tempo.

5. **Tese da operacao**
   Hipotese que o usuario quer testar: direcao esperada, alvo, invalidacao, capital e perda maxima aceitavel.

6. **Tela principal**
   Area que mostra primeiro o resultado da simulacao, as metricas essenciais, o cenario usado e a posicao simulada.

### Versao descrita neste manual

Este manual descreve a aplicacao com a base da **V1 Final / Estacao Operacional** e a experiencia principal da **V2 Simulador Operacional**, incluindo o Incremento A do mercado de opcoes, a V2 Terminal Escuro, a Estacao de Analise Centrada no Grafico, a Visibilidade da Carteira, o Refinamento do Monte Carlo Operacional, a Estabilizacao do Playback, Persistencia e Controles, as duas entregas consolidadas em 2026-08-10 — **Guia e configuracoes** e **Historico da Simulacao (Timeline Expandida)** —, o **V2 Onboarding Guiado** e as entregas publicadas de **precos iniciais, payoff operacional e leitura precisa de candles** e de **grade de opcoes com Delta por contrato**.

Este manual descreve o comportamento atual do SimB3.

As duas convivem em lugares diferentes da tela: **Guia e configuracoes** e uma area propria, aberta pelos acessos permanentes e pelos links contextuais; **Historico** e uma aba da area dominante, ao lado de Mercado e Risco.

Para evitar confusao entre nomes de entrega:

- **V1 Alpha** foi a primeira base funcional.
- **V1 Beta 6.1** consolidou a experiencia de estudo, leitura visual e polimento.
- **V1 RC** validou a release candidate da V1.
- **V1 Final / Monte Carlo** adicionou a leitura probabilistica.
- **V1 Final UX / Estacao Operacional** reorganizou a tela como uma estacao de estudo inspirada em home broker.
- **V2 Simulador Operacional** passou a usar carteira com capital ficticio, ordens simuladas, timeline, checkpoints e analise operacional.
- **V2 Mercado Continuo - Incremento A** adicionou mercado sintetico continuo, candles OHLC persistidos, futuro reservado oculto, playback diario, grafico operacional, reload e export/import.
- **V2 Mercado Continuo - Incremento B** e a base funcional documentada aqui: ordens limitadas com reservas, execucao por candle/toque/gap, cancelamento, pausa automatica no preenchimento, marcadores no grafico, reload e export/import das ordens pendentes.
- **V2 Marco 4.1 / Estabilizacao e Ajustes da Estacao Operacional** esta implementado e verificado: a V2 e a tela principal, o seletor do mercado sintetico fica preenchido antes de haver candles e **Retomar deste dia** usa uma acao contextual compacta com fluxo final verificado. Por padrao, a V1 deixou de ser exposta; ela continua preservada internamente para compatibilidade e pode ser habilitada localmente pela flag de produto.
- **V2 Marco 5A / Mercado de Opcoes Operacional - Incremento A** adiciona uma aba interna inspirada em home broker para negociar calls e puts sinteticas como instrumentos independentes, sem limitar seu uso a estrategias predefinidas.
- **V2 Retema Terminal Escuro** substituiu o tema claro por um visual escuro unico inspirado em terminais profissionais de home broker: superficies quase pretas, numeros de mercado em fonte monoespacada, fita de cotacoes, livro de ofertas sintetico, watchlist densa e cabecalho de cotacao. O livro de ofertas, o volume da watchlist e o spread exibidos sao **dados sinteticos deterministicos** derivados do ultimo candle confirmado — apenas visualizacao, sem nova regra financeira. Voce pode **renomear a simulacao** pelo botao Renomear ao lado do nome no topo da V2, e **expandir o grafico em tela cheia** pelo botao Tela cheia no cabecalho do grafico (os controles de mercado continuam acessiveis; saia pelo mesmo botao ou pela tecla Esc). A barra superior e a boleta acompanham a rolagem, e a cadeia de opcoes rola internamente com o cabecalho fixo.
- **V2 Estacao de Analise Centrada no Grafico** reorganizou a tela em duas colunas, manteve o grafico como area dominante, acrescentou o indicador `Dia X / Y`, diferenciou os marcadores por formato/cor/aro e passou a mostrar strike e vencimento das posicoes de opcoes abertas no grafico.
- **V2 Visibilidade da Carteira e Seletor de Ativo na Boleta** colocou Saldo disponivel, Capital inicial, Patrimonio e Resultado sempre visiveis, transformou as posicoes em cartoes e permitiu trocar o ativo diretamente na boleta.
- **V2 Refinamento do Monte Carlo Operacional - Risco e Sobrevivencia** substituiu o proxy de um unico ativo por uma projecao correlacionada da carteira confirmada completa, incluiu o ciclo das opcoes e colocou a leitura de risco na area dominante da estacao.
- **V2 Estabilizacao do Playback, Persistencia e Controles** tornou as velocidades proporcionais, manteve Pausar/Avancar dia/Final disponiveis durante a reproducao e fez o reload voltar ao ticker operacional indicado pela Timeline, sem alterar schema ou regras financeiras.
- **V2 Guia e Configuracoes por Simulacao** adiciona uma central local de explicacoes e permite versionar, por simulacao, a volatilidade e a tendencia anual de cada ativo e a taxa de juros. As mudancas valem somente nos dias seguintes, sem recalcular o passado confirmado.
- **V2 Historico da Simulacao (Timeline Expandida)** adicionou a aba **Historico** na area dominante, ao lado de Mercado e Risco, com destaques, resumo por instrumento e cronologia diaria derivados do ledger persistido da Timeline, sem alterar schema, regras financeiras ou motores.
- **V2 Onboarding Guiado** oferece uma apresentacao temporaria de primeira visita: quatro boas-vindas, tres teses demonstrativas e oito passos com spotlight nos controles reais. O usuario faz uma compra demonstrativa de 100 PETR4 e aprende a ler Timeline, resultado da posicao, patrimonio e grafico em 30/180 dias. No segundo segmento, pode experimentar `1x`, `2x`, `5x` ou `10x` e usar **Ir direto ao dia 180** sem esperar o playback completo. A demo nao altera nem persiste o projeto real.
- **V2 Precos iniciais, Payoff e Candles legiveis** permite revisar os oito precos antes de criar a carteira, persiste esses valores por simulacao, acrescenta a aba **Payoff da estrategia** e mostra dia, data sintetica e OHLC completo ao consultar cada candle. O schema corrente passa a `1.8.0`; o IndexedDB permanece v8 com 16 stores.

Como o Historico vem do ledger, ele registra os precos pelos quais voce realmente negociou. Mudar taxa, volatilidade ou tendencia em **Guia e configuracoes** afeta os proximos dias da simulacao, mas nao muda o resultado ja realizado que aparece no Historico.

Desde 2026-07-17, o projeto nao mantem uma fila fixa de funcionalidades futuras. Cada novo incremento e planejado a partir da aplicacao funcionando e das necessidades percebidas no uso. O historico de premios de opcoes e a unica direcao futura preservada, mas ainda nao esta agendado. A Estabilizacao do Playback, Persistencia e Controles foi concluida e verificada em 2026-07-20; o Guia e Configuracoes e o Historico da Simulacao foram consolidados e publicados em 2026-08-10.

## 4. Fluxo principal do inicio ao fim

### Estudo Guiado

O Estudo Guiado organiza a simulacao em uma pergunta simples: como esta estrategia se comporta neste cenario?

Ele junta estrategia, cenario sintetico, resultado no tempo, diagnostico e conclusao de estudo. A aplicacao nao cria a estrategia automaticamente e nao recomenda compra ou venda. Ela ajuda a testar uma ideia mais rapido.

### Estacao Operacional

Na V1 Final UX, a tela principal funciona como uma **estacao operacional de estudo**.

Isso quer dizer que o usuario monta a posicao e acompanha os resultados no mesmo fluxo. A ideia e lembrar a logica de um home broker, mas sem corretora, sem ordens reais e sem recomendacao.

O usuario continua montando a propria estrategia manualmente. Por exemplo, pode manter uma acao na carteira, vender uma call, informar o premio recebido e acompanhar como essa posicao se comporta no cenario escolhido.

A aplicacao nao cria estrategias automaticamente, nao recomenda operacoes e nao envia ordens. Ela simula e mostra as consequencias da estrategia definida pelo usuario.

A tela principal organiza:

- estudos na lateral
- ativo, preco inicial, cenario e periodo no topo
- curva da estrategia e leitura de resultado no centro
- posicao simulada visivel para montagem e ajuste
- replay, comparacao de cenarios e Monte Carlo como leitura de apoio

Por que isso existe:

Antes, parte da montagem ficava escondida em areas recolhidas. Isso deixava a aplicacao mais parecida com um relatorio tecnico. A estacao operacional coloca a montagem da estrategia no centro, porque a simulacao so fica util quando a posicao e facil de ajustar.

### Simulador Operacional V2

A V2 reposiciona a aplicacao como um simulador inspirado em home broker.

A V2 operacional e a unica superficie exposta por padrao. Nao existe botao, rotulo ou retorno publico para a V1. O codigo e os formatos legados continuam preservados para importar e migrar projetos antigos; a consulta V1 pode ser reabilitada localmente por flag de produto. Use a V2 para criar a carteira ficticia, escolher ativos sinteticos, enviar ordens simuladas, gerar segmentos de mercado e acompanhar candles, patrimonio e timeline.

O fluxo comeca pela carteira: o usuario informa um capital ficticio inicial e pode revisar o preco inicial de cada um dos oito ativos antes de iniciar. Esses valores viram a origem imutavel daquela simulacao. A partir do caixa, ele escolhe ativos, define quantidade e preco de execucao, envia ordens simuladas de compra ou venda e acompanha como caixa, posicoes, alocacao e valor da carteira mudam ao longo do tempo.

Os valores oferecidos inicialmente sao referencias de fechamento de **27/08/2026**, nao cotacoes ao vivo: PETR4 R$ 42,70; VALE3 R$ 79,11; ITUB4 R$ 39,10; BBDC4 R$ 16,93; BOVA11 R$ 172,40; SMAL11 R$ 105,17; IVVB11 R$ 450,00; HASH11 R$ 53,77. Use o seletor **Ativo**, altere **Preco inicial** com ponto ou virgula e confira a faixa completa. **Restaurar referencia** devolve somente o ticker selecionado ao padrao. Todos os oito valores devem ser positivos e ter no maximo duas casas decimais. Depois de **Iniciar carteira simulada**, eles ficam congelados; o primeiro segmento parte deles e os segmentos seguintes partem do ultimo fechamento confirmado.

O tempo tambem e controlado pelo usuario. Em vez de rodar apenas uma simulacao fechada, a V2 permite avancar alguns dias sinteticos, observar a nova carteira, criar um checkpoint e depois continuar a jornada. Isso ajuda a testar estrategias que dependem de rebalanceamento, ajustes periodicos, mudanca de cenario ou comparacao entre momentos diferentes.

Na V2 operacional, a leitura principal comeca pela carteira simulada: patrimonio, saldo e dia sintetico atual. Abaixo dela, o grafico operacional concentra candles, patrimonio e resultado. Passe o cursor ou toque em um candle para ver **Dia**, **data sintetica**, **Abertura**, **Maxima**, **Minima** e **Fechamento**; um clique/toque tambem fixa o dia no resumo e preserva a retomada historica. A data avanca de segunda a sexta a partir da criacao da simulacao e nao pretende reproduzir feriados oficiais da B3. Os controles de mercado ficam logo abaixo do grafico para gerar segmentos, reproduzir dias, avancar um dia ou ir ao final. A boleta, ordens limitadas, catalogo, checkpoints, timeline e analises continuam disponiveis como apoio da jornada.

A aba **Payoff da estrategia**, entre Mercado e Risco, usa as posicoes abertas ligadas ao ticker selecionado e desenha o resultado em varios cenarios de preco. A linha horizontal marca resultado zero; o violeta marca o preco atual; verde e vermelho separam lucro e prejuizo. Os cartoes mostram resultado no preco atual, pontos de equilibrio, ganho/perda maximos identificaveis e quantidade de posicoes. Acoes e ETFs usam preco medio; calls e puts usam strike, premio medio e quantidade assinada. Caixa livre, resultado realizado, ordens pendentes, custos, dividendos e margem nao entram. Quando existem vencimentos diferentes, a curva consolida os valores intrinsecos para comparacao e avisa que nao modela o caminho entre vencimentos. E estudo sintetico, nao previsao nem recomendacao.

Nesta fundacao da V2:

- o capital e ficticio
- os precos iniciais podem usar uma referencia datada, mas a trajetoria posterior e sintetica
- as ordens nao sao enviadas para corretoras
- a aplicacao nao recomenda compra, venda ou rebalanceamento
- checkpoints registram fotos da carteira para comparacao posterior
- Monte Carlo deve funcionar como apoio probabilistico na area de analise, nao como substituto da jornada principal

#### Onboarding guiado de primeira visita

Na primeira visita, antes de criar uma carteira, a V2 oferece uma apresentacao que pode ser pulada. As quatro mensagens iniciais apresentam o SimB3 como projeto gratuito e de codigo aberto, deixam claro que precos, candles, cenarios, operacoes, resultados e projecoes sao sinteticos/probabilisticos, indicam **Guia e configuracoes** e este Manual para conferir premissas e calculos e convidam o usuario a compartilhar duvidas, divergencias percebidas e sugestoes nas issues do projeto no GitHub.

Depois das boas-vindas, o usuario escolhe uma de tres perguntas demonstrativas: estabilidade em mercado volatil, crescimento em alta gradual ou recuperacao apos queda brusca. As tres usam seeds fixas e a mesma conta temporaria, que comeca com R$ 100 mil somente em caixa. No primeiro dos oito passos, a boleta ja vem preenchida e bloqueada para uma compra a mercado de 100 PETR4 pelo preco de referencia vigente, hoje R$ 42,70. O usuario precisa acionar **Enviar ordem simulada**; a demo entao mostra saldo de R$ 95.730,00, custo e valor inicial da posicao de R$ 4.270,00, resultado inicial de R$ 0,00 e patrimonio ainda igual a R$ 100 mil.

Os passos seguintes geram 30 dias, revelam o primeiro dia, completam a janela e explicam quatro leituras em sequencia: Timeline, resultado da posicao, patrimonio e grafico. A mesma trajetoria e ampliada ate 180 dias e as quatro leituras sao repetidas. Depois de gerar os 150 dias adicionais, o usuario pode experimentar `1x`, `2x`, `5x` ou `10x` e tambem usar **Ir direto ao dia 180** imediatamente; esse salto interrompe um playback em andamento, confirma o restante pelo mesmo motor temporario e devolve o foco ao titulo do tutorial. O cartao **Resultado do ativo** compara preco medio e preco sintetico atual, quantidade, custo, valor atual e resultado nao realizado em reais e percentual. Esses valores descrevem somente a trajetoria sintetica confirmada; nao sao previsao, promessa de retorno ou recomendacao de comprar, manter ou vender.

O spotlight libera somente os controles necessarios em cada passo. **Voltar** revisita a explicacao sem desfazer dias confirmados; **Proximo** so avanca quando a condicao do passo foi atendida; **Pular apresentacao** sai a qualquer momento. Ao final, **Explorar outra tese** descarta a demo atual e **Criar minha simulacao** abre o fluxo normal de capital quando ainda nao existe conta real. O onboarding pode ser reiniciado depois por **Conhecer o simulador**, na Visao geral do Guia.

A demonstracao inteira vive somente em memoria. A compra guiada, a ordem, a posicao, a Timeline e os dias confirmados nao criam conta real, nao gravam `ProjectState`, nao usam as colecoes do IndexedDB e nao participam de exportacao/importacao. Recarregar a pagina descarta toda a jornada demonstrativa. Apenas a preferencia local que registra apresentacao pulada ou concluida permanece no navegador.

#### Guia e configuracoes

**Guia e configuracoes** e a central local para entender o simulador e preparar os valores usados nos proximos calculos. Ela pode ser aberta pelo acesso permanente da aplicacao, pelo onboarding, pelas areas Mercado, Opcoes e Risco e pelos links **Entenda este valor**. Por padrao, a busca e os assuntos relacionados nao exibem topicos exclusivamente V1; uma build com a flag V1 habilitada conserva esse material.

A central guarda de onde voce veio. **Voltar a simulacao** retorna para a mesma simulacao e, quando ainda for possivel, para Mercado, Risco ou Opcoes. Se a origem interna for V1 enquanto a flag publica estiver desligada, ou se a simulacao/conta de origem nao existir mais, o retorno usa a V2 Mercado disponivel sem quebrar a navegacao.

A tela possui quatro partes:

- **Visao geral**: mostra simulacao, dia confirmado, quantidade de valores personalizados e existencia de futuro reservado.
- **Configurar minha simulacao**: edita taxa de juros, volatilidade anual e tendencia anual.
- **Entender o simulador**: explica mercado sintetico, segmentos, playback, ordens, opcoes, risco, persistencia e retomada.
- **Calculos e limitacoes**: detalha formulas, variaveis, exemplos e limites do modelo.

A busca e local, sem rede, e ignora diferencas de maiusculas e acentos. Termos relacionados apontam para o mesmo assunto. Por exemplo, buscar `Selic`, `juros` ou `taxa livre de risco` abre a explicacao de que a taxa e manual e nao recebe atualizacao automatica. Cada assunto comeca com uma explicacao simples, mostra por que aparece, o que muda e um exemplo. **Ver calculo completo** abre a formula somente quando voce quiser aprofundar.

##### Padrao, valor vigente e novo valor

Cada simulacao possui seus proprios valores. Uma simulacao nova copia a taxa de juros e os valores de volatilidade e tendencia dos oito ativos do catalogo que existiam quando ela foi criada. Alterar uma simulacao nao altera outra.

No editor:

- **Padrao da aplicacao** e a copia inicial guardada para aquela simulacao.
- **Valor vigente** e o valor que sera usado no proximo dia da simulacao.
- **Novo valor** e apenas um rascunho; ele nao muda o projeto ate a confirmacao.

**Restaurar padrao** coloca a copia inicial no rascunho. **Descartar alteracoes** volta o rascunho ao valor vigente. Nenhuma dessas acoes apaga revisoes historicas. Os ativos ja usados na simulacao aparecem primeiro; **Ver todos os ativos sinteticos** mostra os demais. A taxa de juros vem antes dos ativos porque e unica para a simulacao.

O editor aceita ponto ou virgula decimal e mostra percentuais como valores humanos, por exemplo `32` para `32%`. Os limites abaixo sao apenas capacidades tecnicas do simulador, nao faixas normais ou recomendadas:

| Campo | Limite tecnico aceito | Alerta educativo, sem bloqueio |
| --- | ---: | ---: |
| Volatilidade anual | `0%` a `1000%` | acima de `150%` |
| Tendencia anual | `-500%` a `500%` | valor absoluto acima de `100%` |
| Taxa de juros | `-100%` a `500%` | abaixo de `0%` ou acima de `100%` |

Campo vazio, formato invalido, valor nao finito ou valor fora do limite tecnico bloqueia a revisao. Um valor extremo dentro do limite mostra um alerta educativo, mas pode ser aplicado depois da revisao. A aplicacao nao classifica o valor como bom, ruim, realista ou recomendado.

##### Revisar, aplicar e preservar o tempo

Voce pode mudar varios campos antes de confirmar. A barra de alteracoes pendentes mantem tudo em rascunho. **Revisar e aplicar** mostra cada mudanca como `antes -> depois`, o que sera afetado e o que permanecera intacto. Todas as mudancas confirmadas juntas criam uma unica revisao e um unico evento **Premissas alteradas** na Timeline.

Uma mudanca confirmada no dia `D` passa a valer no dia `D + 1`. Antes de existir uma conta, o dia confirmado e zero e a primeira mudanca vale no dia 1. Candles revelados, eventos historicos, cotacoes antigas e resultados ja salvos nao sao recalculados.

Se existir futuro reservado, os dias ocultos ainda usam os valores anteriores. Depois da revisao, a aplicacao exige uma confirmacao especifica. Ao confirmar, ela preserva os dias revelados e descarta somente segmentos/candles ocultos, cotacoes futuras de opcoes e ordens pendentes que pertenciam apenas ao futuro descartado. A nova revisao e o descarte sao salvos antes de atualizar a tela. Apenas editar um campo nunca descarta o futuro.

Sair da central, trocar de simulacao, importar um projeto ou alternar V1/V2 com rascunho pendente pede confirmacao. Se a gravacao falhar, a tela confirmada nao muda e o rascunho continua disponivel para nova tentativa ou descarte manual.

##### Onde os novos valores entram

- Novos segmentos usam a volatilidade e a tendencia vigentes de cada ativo. A volatilidade efetiva do candle continua sendo a media entre a volatilidade do ativo e a volatilidade do cenario ajustada; a tendencia diaria continua somando a tendencia do ativo e a do cenario.
- Novas cotacoes de opcoes usam a volatilidade anual do modelo para o ativo-base e a taxa de juros vigentes. Ao abrir no dia confirmado `D` uma cadeia que ainda nao tem cotacao nesse dia, a aplicacao usa a revisao de `D`; a mudanca confirmada continua reservada para a cotacao de `D + 1`. Essa volatilidade nao e calculada a partir do premio e nao e volatilidade implicita.
- Uma nova revisao torna a analise de Risco anterior **Desatualizada**. O proximo calculo usa volatilidade, tendencia e taxa vigentes, mantendo o fator comum sintetico `0.65` e a exclusao de ordens pendentes.
- Execucoes temporais salvas guardam a identificacao e a taxa da revisao usada no proprio calculo. Assim, mesmo quando uma execucao e calculada e salva logo depois de aplicar uma mudanca, antes de avancar a conta, sua curva, seu resumo e suas premissas persistidas continuam com a mesma origem. Cotacoes, candles e resultados historicos continuam ligados aos valores de seu proprio dia.

**Retomar deste dia** tambem restaura o historico das configuracoes. Revisoes que ainda nao valiam no dia escolhido e os eventos ligados a elas sao removidos junto do futuro. Por exemplo, uma mudanca confirmada no dia 30, valida a partir do dia 31, deixa de existir quando a jornada volta ao fim do dia 30.

Recarregar a pagina preserva as revisoes confirmadas, mas nao preserva rascunho. Exportar e importar preserva o historico completo. O formato atual e schema `1.8.0`, IndexedDB v8 e 16 colecoes persistidas, incluindo `assumptionRevisions`. O mapa dos oito precos iniciais fica dentro do registro da simulacao; nenhuma store nova foi criada. Ao abrir ou importar um projeto antigo ate `1.7.0`, a aplicacao cria de forma deterministica os precos iniciais ausentes e, quando necessario, uma unica revisao inicial por simulacao. Repetir a carga/importacao nao duplica a revisao nem altera historico confirmado.

As configuracoes continuam sendo premissas de um laboratorio sintetico. Elas nao usam cotacoes reais, Selic ao vivo, volatilidade implicita de mercado, calibracao historica ou correlacoes empiricas. O produto tambem continua sem impostos, corretagem, dividendos, liquidez real, slippage real, margem/garantia de corretora, login, backend ou envio de ordem real. Nenhum valor ou resultado e recomendacao de investimento.

#### Mercado sintetico continuo

Os Incrementos A e B da V2 adicionam um mercado sintetico continuo para a conta operacional. Em vez de pular varios dias de uma vez, a aplicacao cria um segmento de candles OHLC para todo o catalogo sintetico e revela apenas os dias confirmados.

Na faixa **Controles de mercado**, o usuario usa uma acao principal e, quando precisar, abre **Configurar segmento** para escolher:

- **Cenario**: preset sintetico usado para gerar o segmento.
- **Duracao**: quantidade de dias do proximo segmento.
- **Seed**: numero que permite repetir a mesma sequencia sintetica.
- **Velocidade**: botoes **1x**, **2x**, **5x** e **10x** para confirmar respectivamente 1, 2, 5 ou 10 dias por ciclo de reproducao. Cada ciclo parte do ultimo estado salvo, e a nova velocidade escolhida vale no proximo ciclo ainda nao iniciado.

As acoes aprovadas dessa faixa sao:

- **Gerar segmento**: reserva um futuro sintetico para a conta atual, sem mover o dia confirmado.
- **Reproduzir**: inicia ciclos automaticos de 900 ms; cada ciclo confirma o lote de dias correspondente a velocidade escolhida.
- **Pausar**: pode ser clicado durante a reproducao, inclusive enquanto um lote esta sendo salvo. O lote ja em gravacao termina, nenhum novo lote e iniciado e o segmento fica pausado no ultimo dia confirmado.
- **Avancar dia**: durante a reproducao, interrompe o avanco automatico e confirma exatamente mais um dia a partir do ultimo estado confirmado. Termina pausado, salvo quando esse unico dia conclui o segmento; em um segmento reservado ou ja pausado, continua funcionando como passo unico com a mesma regra.
- **Final**: pode ser clicado durante a reproducao e processa os dias restantes do segmento. Se uma ordem limitada for executada no caminho, a pausa automatica continua tendo prioridade para que o preenchimento possa ser inspecionado.

Durante **Reproduzir**, **Pausar**, **Avancar dia**, **Final** e os quatro botoes de velocidade continuam acessiveis. Se um clique acontecer enquanto o IndexedDB esta confirmando o lote atual, a aplicacao guarda a intencao e a executa sobre o estado confirmado mais recente; ela nao perde o comando nem cria dois avancos concorrentes.

O comando permanece ligado a conta e ao segmento em que foi clicado. Trocar apenas a simulacao visivel enquanto a gravacao termina nao redireciona Pausar, Avancar dia ou Final para a nova tela; importar outro projeto ou remover a simulacao de origem invalida a intencao pendente. No Avancar dia, a taxa livre da simulacao e a seed do segmento tambem continuam sendo as da origem. A regra do ultimo dia permanece: o passo termina pausado, exceto quando esse unico dia conclui o segmento.

Se qualquer gravacao anterior falhar, a aplicacao considera incerto o ponto salvo no navegador. A proxima mudanca V2 substitui o projeto salvo por uma copia integral do novo estado antes de voltar as atualizacoes incrementais; a tela so recebe a mudanca depois que essa recuperacao termina com sucesso.

O grafico central fica em **Grafico operacional > Mercado sintetico**. Ele mostra candles do ticker selecionado, curva de patrimonio e curva de resultado. Existem dois controles relacionados: o seletor **Ticker** do grafico altera apenas o ativo exibido e deixa a boleta independente; o seletor no topo da boleta troca o ativo da ordem e, enquanto a sincronizacao esta ativa (estado padrao), acompanha grafico, cotacao, livro e watchlist. Se o grafico tiver sido separado manualmente, o botao **Sincronizar ticket** volta a conecta-lo ao ticker da boleta. Candles de alta ou neutros usam verde, e candles de baixa usam vermelho.

##### Como ler os marcadores e o indicador de dia no grafico

O grafico usa simbolos pequenos para marcar eventos importantes, em vez de escrever o texto todo em cima do candle. Cada simbolo conta a mesma historia por tres pistas visuais, que valem para qualquer ativo:

- **Formato**: triangulo = ordem de acao/ETF; losango = ordem de opcao; losango com aro amarelo/ambar = exercicio de opcao no vencimento; circulo vazado = opcao que venceu sem valor (na pratica, "virou po"); bandeira = checkpoint, mudanca de cenario ou retomada de um dia historico.
- **Cor de preenchimento**: verde indica compra, vermelho indica venda — a mesma convencao de alta/baixa usada no resto da aplicacao.
- **Aro (borda) do losango**: azul indica opcao de compra (call), laranja indica opcao de venda (put). Quando o sistema nao consegue identificar com seguranca o tipo do contrato, o losango aparece sem aro colorido, para nao arriscar mostrar uma informacao errada.

Ordens de compra aparecem abaixo do candle e ordens de venda aparecem acima, para nao tampar o preco. Passe o mouse sobre qualquer simbolo para ver a frase completa do evento: dia, tipo de operacao, ativo, quantidade e preco. Uma legenda discreta logo abaixo do grafico lista somente os tipos de simbolo que aparecem no periodo visivel — se um simbolo nao ocorreu ainda, ele nao entra na legenda.

O grafico tambem desenha duas linhas tracejadas para cada posicao de opcao ainda aberta do ativo selecionado:

- uma **linha horizontal** no valor do strike (azul para call, laranja para put), com o rotulo do contrato e o preco de exercicio;
- uma **linha vertical** ambar no dia do vencimento, com o rotulo "Venc. dia X". Vencimentos iguais de mais de uma posicao aparecem como uma unica linha.

Se o vencimento cair depois do ultimo dia ja revelado da simulacao, a linha vertical simplesmente nao aparece ainda — o futuro do mercado sintetico continua reservado e oculto ate ser revelado, o vencimento continua listado normalmente no painel de posicoes.

No topo da tela, o indicador **Dia X / Y** mostra em que ponto da simulacao voce esta, com uma barrinha de progresso do segmento atual logo abaixo do numero. Ele fica sempre visivel porque acompanha a rolagem da pagina.

Importante: os simbolos, linhas e cores descritos aqui sao apenas uma forma de leitura visual de um mercado simulado e sintetico. Eles nao recomendam comprar, vender, exercer ou manter nenhuma posicao.

##### Como ler o resumo da carteira e trocar de ativo

Na coluna lateral, logo acima da boleta, fica um card de resumo sempre visivel. O numero grande e o **Saldo disponivel** — o dinheiro ficticio que ainda da para usar em novas compras. Abaixo dele, tres leituras de contexto: **Capital inicial** (com quanto voce comecou), **Patrimonio** (saldo mais o valor das posicoes) e **Resultado** (quanto ganhou ou perdeu desde o inicio, em reais e em percentual, verde quando positivo e vermelho quando negativo). Juntos, eles respondem "como estou indo?" sem precisar trocar de aba.

Cada posicao da carteira aparece como um cartao: o ativo e o valor atual na primeira linha; a **quantidade × preco medio** e o **peso na carteira** na segunda. E a forma como uma pessoa descreveria a posicao em voz alta — "100 papeis a R$ 32,00, 6% da carteira".

Para trocar o ativo que voce esta operando, clique no **ticker no topo da boleta** (ex.: PETR4) e escolha outro da lista, que mostra o preco sintetico sugerido de cada um. Enquanto o grafico estiver sincronizado com a boleta — comportamento padrao — a troca acompanha grafico, cotacao, livro e watchlist. Se voce tiver escolhido manualmente outro ticker apenas no grafico, use **Sincronizar ticket** para reunir novamente todos os paineis no ativo da boleta.

Na boleta, o usuario escolhe entre **Mercado** e **Limitada**:

- **Mercado** executa imediatamente pelo ultimo fechamento confirmado da conta.
- **Limitada** registra uma ordem pendente pelo preco informado, sem usar candles futuros antes de eles serem revelados.

Na compra limitada, o sistema reserva o saldo necessario para a quantidade e o preco limite. Esse saldo deixa de ficar disponivel para novas compras enquanto a ordem estiver pendente. Na venda limitada, o sistema bloqueia a quantidade da posicao, reduzindo a quantidade disponivel para outras vendas.

Uma ordem limitada e avaliada quando um candle confirmado e revelado:

- compra limitada executa na abertura se houver gap favoravel para baixo, ou no preco limite se a minima tocar o limite;
- venda limitada executa na abertura se houver gap favoravel para cima, ou no preco limite se a maxima tocar o limite;
- se o candle nao tocar o preco, a ordem continua pendente.

Quando uma ordem limitada e executada durante a reproducao, a aplicacao pausa automaticamente para permitir inspecao do preenchimento. A timeline registra o evento e o grafico marca o dia da execucao. Ordens pendentes podem ser canceladas pelo painel de ordens limitadas; ao cancelar, o saldo reservado ou a quantidade bloqueada volta a ficar disponivel.

Candles futuros ficam persistidos como futuro reservado, mas permanecem ocultos e nao alteram caixa, posicoes, patrimonio ou resultado antes de serem revelados. Ao clicar em um dia passado no grafico, o usuario entra em inspecao historica. Se houver snapshot daquele dia, aparece **Retomar deste dia**; confirmar essa acao descarta eventos, candles, snapshots e cursor posteriores para a conta e retoma a jornada a partir do dia escolhido.

Recarregar a pagina durante um segmento pausado preserva segmento, candles, dia confirmado, snapshots e ordens limitadas pendentes. Depois da carga, a aplicacao tambem reconstrui o ticker operacional pelo evento valido mais recente da Timeline: em eventos de opcoes, usa primeiro o ativo-base. Assim, depois de vender uma call de VALE3 e chegar ao exercicio, grafico, boleta e aba de opcoes voltam sincronizados em VALE3 e os marcadores **Venda de call** e **Exercicio** reaparecem no grafico correto. Essa restauracao acontece uma vez por conta e por geracao do projeto; uma selecao manual feita pelo usuario depois da carga continua sendo respeitada mesmo ao alternar entre contas. Exportar e importar o projeto tambem preserva ordens pendentes, executadas, canceladas e descartadas. Ao retomar um dia passado, ordens criadas depois daquele dia sao descartadas e ordens que ainda estavam ativas no snapshot escolhido voltam como pendentes com suas reservas.

#### Mercado de opcoes operacional

O botao **Opcoes** abre uma aba interna separada, inspirada na grade de um home broker. A tela concentra a cadeia de opcoes e a boleta; ela nao adiciona outro grafico. Calls e puts ficam espelhadas em torno de um eixo estreito de strikes, permitindo comparar os dois contratos do mesmo preco sem tratar o strike como um terceiro cartao.

Calls e puts sao tratadas como instrumentos independentes. O sistema nao presume que uma put sera usada apenas como protecao nem que uma call sera necessariamente coberta. O usuario escolhe como interpretar e combinar as posicoes, sempre em ambiente sintetico e sem recomendacao.

A cadeia usa o ticker selecionado e apresenta tres vencimentos sinteticos, strikes ao redor do preco do ativo e filtros por strike e moneyness. Para cada contrato, a grade mostra diretamente:

- **Mercado**, a cotacao sintetica atual;
- **Delta**, a sensibilidade teorica do premio a uma variacao de uma unidade no ativo-base;
- **Teorico**, calculado por Black-Scholes europeu;
- **Dif. p/ teorico**, a diferenca entre a cotacao sintetica e o valor teorico;
- **Pos.**, a quantidade liquida atual daquele contrato.

Mercado e Delta recebem a leitura principal; teorico e diferenca ficam na faixa de apoio. A posicao aparece junto ao codigo para continuar visivel sem apertar os valores. A aplicacao nao calcula volatilidade implicita a partir do premio. Em telas menores, a alternancia **Calls/Puts** mostra um lado por vez com o strike ao lado. A boleta fica lateral somente em telas realmente largas; nas demais, e empilhada abaixo para nao comprimir a cadeia.

A boleta envia ordens de opcoes a mercado pela cotacao sintetica atual. Compras aumentam a quantidade liquida; vendas reduzem a quantidade e podem atravessar uma posicao comprada ate formar uma posicao vendida. Uma compra usa somente o caixa livre: valores ja reservados por ordens limitadas de acoes nao podem ser reutilizados. O Incremento A nao inclui ordens limitadas de opcoes.

**Cobertura atual** descreve a posicao ja executada. O alerta da boleta descreve a posicao resultante se voce confirmar a nova venda preenchida. Depois de registrar uma compra ou venda com sucesso, a quantidade fica vazia: preencha novamente para preparar outra ordem. Em caso de erro ou cancelamento, o preenchimento e preservado. Por exemplo, 1000 acoes livres cobrem 1000 calls vendidas; uma venda adicional de 1000 calls deixa o total de 2000 calls parcialmente coberto.

Vendas descobertas sao permitidas para estudo. Quando existe uma posicao vendida, a grade evidencia cobertura **total**, **parcial** ou **descoberta** e destaca as quantidades sem cobertura; contratos neutros ou comprados nao repetem um selo de cobertura que nao se aplica. Para uma call vendida, o sistema usa primeiro a quantidade livre do ativo-base e depois calls longas compativeis. Para uma put vendida, usa primeiro puts longas compativeis e depois o caixa livre necessario para o strike. Uma opcao longa compativel tem o mesmo tipo, ativo-base e vencimento; a call longa precisa ter strike menor ou igual ao da call vendida, e a put longa, strike maior ou igual ao da put vendida. Caixa, ativo-base e opcoes longas formam recursos compartilhados e cada unidade so pode cobrir uma venda. Recursos reservados por ordens limitadas nao contam como disponiveis. Essa classificacao e informativa: a versao atual nao calcula margem, garantia ou chamada de margem e nao bloqueia a venda descoberta por esses criterios.

Ao confirmar um novo dia do mercado sintetico, contratos ainda ativos sao reprecificados com o novo fechamento e com um dia a menos ate o vencimento. No vencimento, opcoes fora do dinheiro expiram; opcoes dentro do dinheiro sao exercidas automaticamente com entrega fisica sintetica do ativo subjacente. A timeline registra os eventos de exercicio/expiracao.

As posicoes de opcoes entram nos snapshots diarios, enquanto contratos, cotacoes, ordens e eventos relacionados permanecem no estado persistido e sao reconciliados na retomada historica. Recarregar a pagina, exportar/importar o projeto e retomar um dia historico preservam ou restauram o estado coerente daquele momento. O formato de projeto atual e `1.8.0`, e o IndexedDB usa a versao 8; arquivos legados continuam importaveis sem inventar posicoes de opcoes e recebem os valores de configuracao ausentes de forma deterministica.

A versao atual nao oferece contratos personalizados/manuais, ordens limitadas de opcoes nem controles avancados. Esses itens nao fazem parte do backlog ativo. O historico de premios de opcoes permanece como unica direcao futura preservada, ainda sem escopo ou data.

#### Analise operacional com Monte Carlo

A V2 divide a area dominante entre as abas **Mercado** e **Risco**. Mercado mantem o grafico e os controles diarios; Risco calcula, na propria interface, varios caminhos sinteticos possiveis para a conta atual. Ao sair de Risco para Mercado, um calculo ainda ativo e cancelado. Ao voltar para Risco, a aplicacao reutiliza um resultado ainda valido para a configuracao e a carteira atuais ou inicia um novo calculo quando nao existe resultado valido.

Para abrir a analise, use **Risco** ao lado de Mercado. O painel inicia com horizonte de 30 dias e permite escolher 30, 90, 180 ou 252 dias. Em **Configuracoes**, tambem e possivel escolher 500, 1000, 2000 ou 5000 simulacoes e informar a seed usada para repetir a mesma sequencia sintetica.

A projecao considera toda a carteira confirmada:

- caixa disponivel e posicoes de acoes/ETFs
- trajetorias dos ativos ligadas por um fator comum de correlacao `0.65`
- calls e puts reprecificadas teoricamente a cada dia
- expiracao e, quando aplicavel, exercicio com entrega fisica sintetica dentro do horizonte

Ordens pendentes nao entram na projecao. Quando existe uma ordem aberta, o painel mostra esse limite explicitamente: somente saldos e posicoes confirmados sao considerados. Criar ou cancelar uma ordem pendente, sem execucao, nao muda o resultado do Monte Carlo.

A leitura principal usa tres faixas de perda calculadas sobre o capital inicial: 5%, 10% e 20%. Para cada faixa, o painel separa:

- **Tocou a perda**: probabilidade de o caminho atingir a faixa em algum momento
- **Terminou abaixo**: probabilidade de acabar o horizonte abaixo da faixa
- **Recuperacao**: entre as trajetorias que tocaram a faixa, percentual que terminou novamente acima dela; terminar exatamente no limite nao conta como recuperacao

O painel tambem apresenta:

- **P5 terminal**: patrimonio que apenas 5% dos caminhos terminam abaixo
- **Expected shortfall**: media dos resultados no grupo mais desfavoravel alem do P5
- **Corredor de sobrevivencia**: evolucao da faixa central dos patrimonios ao longo do horizonte

Enquanto a aba Risco esta visivel, o calculo roda em um Web Worker para manter a navegacao responsiva e mostra o progresso. Ocultar a aba cancela o trabalho ativo. Quando uma mudanca confirmada altera caixa, posicoes, precos ou dia, o resultado anterior aparece como **Desatualizado** e a aplicacao inicia novo calculo, passando por **Calculando** ate **Pronto**.

Resultado, horizonte, quantidade de simulacoes e seed da aba Risco nao sao persistidos. Ao recarregar a pagina, a conta, o dia, as posicoes e as ordens pendentes continuam salvos, mas a analise recomeca com os parametros padrao e sem reaproveitar o resultado anterior. A entrega original do refinamento de risco preservou historicamente o schema `1.6.0` e o IndexedDB v7; **Guia e configuracoes** levou o projeto a `1.7.0`/v8 e o mapa de precos iniciais por simulacao levou o formato corrente a `1.8.0`, sem nova store.

Todos os numeros dessa area sao teoricos e sinteticos. Eles nao usam dados reais da B3, nao sao previsao, nao garantem resultado e nao recomendam compra, venda, rebalanceamento ou qualquer estrategia.

Por que isso existe:

O usuario precisa entender rapidamente para que a ferramenta serve. A carteira simulada, a boleta, a timeline e os checkpoints tornam o valor mais claro: experimentar decisoes de investimento em ambiente sintetico, com controle do tempo e sem risco operacional real.

#### Historico da simulacao

A aba **Historico** fica na area dominante da V2, ao lado de **Mercado** e **Risco**. Ela existe para responder uma pergunta simples: o que realmente aconteceu nesta simulacao, dia a dia, e qual foi o efeito no caixa e no patrimonio?

Voce chega ate ela de duas formas: clicando diretamente na aba **Historico**, ou clicando no botao **Expandir** no cabecalho do painel compacto da Timeline, na coluna lateral. As duas abrem a mesma visualizacao completa.

O cabecalho da aba mostra o intervalo de dias da conta (do dia 0 ate o dia atual) e um conjunto de filtros:

- chips **Negocios**, **Opcoes**, **Ordens limitadas** e **Processo** ligam ou desligam cada categoria de evento; **Processo** comeca desligado, porque eventos como avanco de dia, checkpoint ou troca de cenario tendem a poluir a leitura dos negocios;
- um seletor de **ativo** filtra a cronologia para um unico ticker ou contrato de opcao, com a opcao **Todos** selecionada por padrao.

Logo abaixo dos filtros, cartoes de destaque resumem a simulacao inteira:

- **Resultado realizado**: soma de tudo o que ja foi efetivamente ganho ou perdido, sem contar posicoes ainda abertas;
- **Maior ganho** e **Maior perda** realizados em um unico evento, com o ativo e o dia em que aconteceram;
- **Negocios executados**, separando quantas foram compras e quantas foram vendas;
- **Opcoes no vencimento**, separando quantas foram exercidas e quantas expiraram sem valor.

Em seguida vem o **resumo por instrumento**: uma linha por acao, ETF ou contrato de opcao que ja apareceu na simulacao, mostrando quanto foi comprado, quanto foi vendido, o preco medio e a posicao atuais (vindos diretamente da carteira, a mesma fonte usada no resto da V2) e o resultado ja realizado daquele instrumento especificamente.

Por fim, a **cronologia** agrupa os eventos por dia, do primeiro ao mais recente, com rolagem interna e o cabecalho de cada dia fixo enquanto voce rola (**Dia N**, o patrimonio ao final daquele dia e a variacao em relacao ao dia anterior). Cada linha de evento usa os mesmos simbolos, cores e aros do grafico operacional — triangulo para acao/ETF, losango para opcao, aro azul para call e laranja para put, circulo vazado para opcao que expirou sem valor — e mostra o ativo, a quantidade x preco em fonte mono, o impacto no caixa (verde quando entra dinheiro, vermelho quando sai) e, quando existir, o resultado realizado daquele evento especifico. Fills de ordens limitadas ganham um selo **limitada**, para diferencia-los das ordens a mercado. Clicar em uma linha, ou pressionar Enter com o foco nela, expande os detalhes completos daquele evento: strike, vencimento, contrato, ordem limitada vinculada, segmento, entrega fisica e patrimonio apos o evento, entre outros campos disponiveis.

Se ainda nao existir uma conta simulada, a aba mostra uma orientacao para cria-la primeiro. Se os filtros escolhidos nao deixarem nenhum evento visivel, aparece um aviso de que nenhum evento corresponde as categorias selecionadas.

Importante: assim como o restante da V2, todos os valores desta aba sao teoricos e sinteticos. O Historico nao recalcula nem reinterpreta nenhuma regra financeira: ele apenas organiza, para leitura, o mesmo ledger que ja fica persistido na Timeline.

### Leitura principal

A leitura principal mostra:

- curva da estrategia ao longo do tempo
- resultado total
- rentabilidade
- pior queda
- projecao mensal e projecao anual
- ativos acumulados com reinvestimento
- cenario sintetico usado no estudo

As configuracoes tecnicas completas ficam em **Avancado**. A montagem da carteira, porem, fica visivel em **Posicao simulada**, porque ela faz parte do fluxo principal de estudo.

Por que isso existe:

O usuario precisa bater o olho e entender tres coisas: o que foi montado, como performou e onde estao os riscos. Detalhes tecnicos continuam disponiveis, mas nao devem atrapalhar a leitura principal.

### Diagnostico Visual

O Diagnostico Visual mostra os principais numeros em destaque:

- Resultado total
- Rentabilidade
- Projecao mensal
- Projecao anual
- Pior queda
- Ativos acumulados com reinvestimento

As projecoes mensal e anual usam dias corridos. Elas mostram o que aconteceria matematicamente se o desempenho do periodo se repetisse. Isso nao e previsao de retorno.

Por que isso existe:

O usuario nao deve precisar interpretar varias tabelas para entender se uma estrategia funcionou no cenario. O diagnostico transforma o resultado em uma leitura direta de desempenho, risco e potencial de crescimento patrimonial teorico.

### Cenarios Historicos Sinteticos

Alguns cenarios usam nomes inspirados em contextos reais, como choque de mercado, alta forte ou queda de volatilidade. Na V1, esses cenarios continuam sinteticos. Eles nao usam dados historicos reais da B3.

Dados historicos reais nao fazem parte da aplicacao nem do backlog ativo. Qualquer incremento desse tipo exigiria uma nova decisao baseada no estado futuro do produto.

Por que isso existe:

Nomes mais proximos de eventos de mercado ajudam o usuario a pensar em perguntas praticas, como "o que aconteceria em uma queda brusca?" ou "essa estrategia sobrevive a um choque de volatilidade?". Ainda assim, os numeros continuam teoricos nesta versao.

### Passo 1: Criar ou selecionar uma simulacao

Na barra lateral ficam as simulacoes existentes. Uma simulacao representa um estudo.

Ao criar uma nova simulacao, o sistema cria tambem uma carteira inicial para ela.

Voce tambem pode remover um estudo pela lateral. Quando um estudo e removido, a aplicacao remove a simulacao e os dados ligados a ela, como carteiras, historico, diario e tese. O sistema pede confirmacao antes de apagar e nao permite deixar a aplicacao sem nenhum estudo.

Por que isso existe:

Uma simulacao guarda o contexto geral do estudo. Assim, varias carteiras podem ser comparadas usando o mesmo ativo, preco inicial e cenario.

### Passo 2: Definir os parametros da simulacao

No painel **Simulacao**, voce define:

- nome da simulacao
- ticker do ativo
- preco inicial
- volatilidade padrao

A taxa livre de risco aparece nesse painel apenas para leitura. Use **Ajustar em Guia e configuracoes** para mudar a taxa da simulacao sem criar uma segunda fonte de valor.

Esses valores servem como base para os calculos.

### Passo 3: Escolher ou ajustar um cenario sintetico

No painel **Cenario sintetico**, voce escolhe uma hipotese de movimento do ativo.

Exemplos:

- alta gradual
- alta explosiva
- queda gradual
- queda brusca
- lateral calmo
- lateral volatil
- crise e recuperacao
- queda de volatilidade

O sistema usa esse cenario para criar uma curva teorica do preco ao longo dos dias.

No topo da tela, o campo **Periodo** define quantos dias sinteticos o estudo deve simular. Esse prazo afeta o grafico principal, o Replay Operacional, a Comparacao de cenarios e as premissas iniciais do Monte Carlo. Na V1, o limite inicial e 252 dias para manter a aplicacao leve.

### Passo 4: Montar a carteira

Na area **Posicao simulada**, voce adiciona e revisa as pernas da estrategia.

Uma carteira pode misturar:

- compra de acao
- venda de acao
- compra de call
- venda de call
- compra de put
- venda de put

Cada perna tem seus proprios parametros, como quantidade, preco de entrada, strike, dias ate vencimento e volatilidade.

### Passo 5: Definir a tese da operacao

Na area **Avancado**, voce pode abrir **Tese da operacao** para descrever o que a operacao precisa provar para fazer sentido no estudo.

Voce informa:

- direcao esperada: alta, queda ou lateral
- intensidade da ideia
- prazo da tese
- preco alvo
- preco de invalidacao
- capital disponivel
- perda maxima aceitavel
- notas da tese

Por que isso existe:

Antes, a aplicacao mostrava calculos. Agora ela tambem compara a carteira com uma tese declarada. Isso ajuda a responder:

> Esta carteira combina com a ideia que eu quero testar?

### Passo 6: Validar a operacao

Em **Avancado > Validacao da operacao**, o sistema mostra a leitura tecnica da operacao.

Ela compara a carteira atual com a tese da operacao, os limites de risco, o capital disponivel e alguns cenarios padrao.

A validacao nao recomenda executar uma operacao. Ela organiza os riscos e resultados para estudo.

### Passo 7: Ver o payoff

Em **Avancado > Payoff**, o sistema mostra o resultado da carteira no vencimento para varios precos possiveis do ativo.

Ela responde uma pergunta simples:

> Se o ativo terminar em determinado preco, quanto essa carteira ganha ou perde no vencimento?

### Passo 8: Comparar carteiras

Em **Avancado > Comparacao**, voce pode ver carteiras diferentes lado a lado.

Isso ajuda a responder:

- qual carteira custa mais para montar
- qual carteira tem maior ganho potencial
- qual carteira tem maior perda em determinados pontos
- como estrategias parecidas se comportam de forma diferente

### Passo 9: Ver o replay da simulacao

O **Replay Operacional** mostra a evolucao teorica da carteira dia a dia.

Ele existe para responder uma pergunta pratica:

> Como a operacao se comporta durante o caminho, antes de chegar ao vencimento?

A leitura principal mostra a evolucao teorica da carteira ao longo do tempo.

Ela usa o cenario sintetico escolhido para simular:

- preco do ativo por dia
- valor teorico da carteira por dia
- lucro ou prejuizo teorico por dia

Como usar:

- mova o slider para escolher o dia da simulacao
- use os marcadores **Inicio**, **Pior ponto** e **Final** para saltar para pontos importantes
- clique diretamente no grafico para selecionar um dia e ver a leitura daquele ponto

O painel mostra, para o dia selecionado:

- preco teorico do ativo
- valor teorico da carteira
- resultado acumulado da carteira
- pior ponto do caminho quando ele estiver identificado
- status das pernas da estrategia, incluindo acoes, ETFs, calls e puts

O Replay ajuda a entender que uma estrategia nao muda apenas no vencimento. Ela tambem pode variar durante o caminho. Uma carteira pode terminar positiva, mas passar por um ponto ruim antes; ou pode terminar negativa mesmo depois de ter ficado positiva em algum momento.

### Leitura de vencimento no Replay

Quando existem opcoes na carteira, o Replay tambem ajuda a comparar de forma didatica a leitura de vencimento.

Essa leitura mostra valores teoricos, como:

- quanto uma opcao teria de valor intrinseco em determinado preco do ativo
- como a marcacao teorica por Black-Scholes europeu pode diferir do valor de exercicio
- quais pernas estao dentro ou fora do dinheiro no ponto analisado

Essa comparacao nao recomenda exercer, encerrar, comprar, vender ou montar nenhuma estrategia. Ela apenas organiza a diferenca entre valor intrinseco, marcacao teorica e resultado da carteira para estudo.

Importante: na V1, todos esses caminhos sao sinteticos e teoricos. O sistema nao usa cotacoes reais da B3, nao consulta livro de ofertas, nao considera liquidez real, nao calcula custos operacionais reais e nao substitui analise profissional.

### Passo 10: Comparar a mesma carteira em varios cenarios

Na **Comparacao de cenarios**, a aplicacao pega a carteira que voce montou manualmente e testa essa mesma posicao em varios cenarios sinteticos.

Ela nao cria outra estrategia, nao altera as pernas e nao tenta escolher a melhor operacao. A Comparacao de cenarios serve para responder:

- em quantos cenarios a carteira termina positiva?
- em quantos termina negativa?
- em quantos fica perto do neutro?
- qual foi o melhor caminho?
- qual foi o pior caminho?
- houve Pior queda forte durante o percurso?

Ao selecionar uma linha da comparacao, o grafico principal passa a mostrar aquele caminho em detalhe. Isso ajuda a sair da visao resumida e olhar dia a dia como a carteira chegou ao resultado.

### Passo 11: Comparar exercicio e encerramento

Em **Avancado > Leitura de vencimento**, o sistema compara duas formas teoricas de olhar para opcoes:

- exercicio teorico
- encerramento teorico

O exercicio usa apenas o valor intrinseco da opcao.

O encerramento usa marcacao a mercado teorica, baseada em Black-Scholes europeu.

Essa comparacao nao e uma recomendacao. Ela apenas mostra valores teoricos para estudo.

### Passo 12: Salvar uma execucao

Em **Avancado > Historico**, voce pode salvar uma execucao temporal.

Quando uma execucao e salva, o sistema guarda:

- cenario usado
- carteira usada
- parametros principais
- caminho temporal
- resumo de resultado

Isso permite voltar depois e comparar estudos anteriores.

### Passo 13: Registrar notas e decisoes no diario

Em **Avancado > Diario**, voce pode escrever observacoes manuais.

Exemplos:

- por que escolheu determinada estrategia
- o que queria testar
- o que chamou atencao no resultado
- alguma decisao ou duvida para revisar depois

O sistema tambem cria entradas automaticas quando uma execucao e salva.

Em **Avancado > Validacao da operacao**, voce tambem pode registrar uma **decisao de estudo**:

- aprovada para estudo
- rejeitada
- revisar premissas

Isso nao significa comprar, vender ou executar nada. Significa apenas guardar a conclusao do estudo para consulta futura.

### Passo 14: Exportar ou importar o projeto

Voce pode exportar o estado do projeto para um arquivo JSON e importar novamente depois.

Por seguranca e para evitar travar o navegador com um arquivo excessivo, a importacao aceita projetos de ate 50 MB. O arquivo continua sendo processado apenas no navegador e nao e enviado a um servidor.

Isso serve para:

- guardar um backup
- transportar o estudo para outra maquina
- preservar simulacoes, carteiras, historico e diario

Ao lado dessas acoes, **Recomecar do zero** permite apagar todos os dados locais. Antes de confirmar, use **Exportar antes** se quiser guardar uma copia. Exportar nao inicia o reset automaticamente.

## 5. Exemplo Pratico de Uso do Sistema

Esta secao mostra um exemplo simples para entender como a aplicacao funciona na pratica.

A ideia nao e prever o mercado. A ideia e criar uma hipotese, configurar essa hipotese no sistema, deixar a aplicacao calcular os efeitos e depois interpretar os resultados com calma.

### Cenario ficticio

Imagine que uma pessoa quer estudar a seguinte ideia:

> "Acredito que PETR4 pode subir um pouco nos proximos 30 dias, mas nao espero uma alta muito forte."

Com essa ideia, ela decide comparar duas carteiras:

- **Carteira A:** comprar apenas a acao.
- **Carteira B:** comprar a acao e vender uma call.

A Carteira B representa uma estrategia parecida com uma venda coberta de call.

Em linguagem simples:

- a pessoa compra a acao
- tambem vende uma opcao de compra
- recebe um premio pela opcao vendida
- em troca, se a acao subir muito, parte do ganho fica limitada

Essa estrategia pode fazer sentido quando a pessoa espera uma alta leve ou moderada, nao uma explosao de preco.

### Configuracao inicial usada no teste

Parametros da simulacao:

```text
Ativo base: PETR4 sintetica
Preco inicial: R$ 32,00
Taxa livre de risco: 10% ao ano
Volatilidade padrao: 28% ao ano
Cenario: Alta gradual
Duracao do cenario: 30 dias
```

Carteira A:

```text
Perna 1:
- Tipo: Acao
- Operacao: Compra
- Quantidade: 100
- Preco usado: R$ 32,00
```

Carteira B:

```text
Perna 1:
- Tipo: Acao
- Operacao: Compra
- Quantidade: 100
- Preco usado: R$ 32,00

Perna 2:
- Tipo: Call
- Operacao: Venda
- Quantidade: 100
- Strike: R$ 34,00
- Dias ate vencimento: 30
- Volatilidade: 28% ao ano
- Preco usado: aproximadamente R$ 0,41
```

### Por que esses parametros foram escolhidos

**PETR4 sintetica**

E apenas um nome simbolico para o estudo. Nesta versao, a aplicacao nao busca cotacoes reais.

**Preco inicial de R$ 32,00**

E o ponto de partida. O sistema precisa saber de onde o ativo comeca para calcular cenarios, payoff e resultado.

**Compra de 100 acoes**

Facilita a interpretacao. Se o ativo sobe R$ 1,00, uma compra de 100 acoes ganha aproximadamente R$ 100,00.

**Venda de 100 calls com strike R$ 34,00**

A call esta acima do preco inicial. Isso significa que ela so passa a ter valor intrinseco se o ativo subir acima de R$ 34,00.

**Vencimento em 30 dias**

Representa uma operacao curta. O tempo ate o vencimento influencia o preco teorico da opcao.

**Volatilidade de 28%**

Indica uma oscilacao relevante. Quanto maior a volatilidade, maior tende a ser o preco teorico da opcao.

**Cenario de alta gradual**

Serve para testar uma alta sem movimento extremo. A pergunta principal e:

> Se o ativo subir aos poucos, a carteira com call vendida fica melhor ou pior do que comprar apenas a acao?

### Fluxo completo da execucao no sistema

1. O usuario cria uma simulacao chamada `Estudo PETR4 alta moderada`.
2. Define o ativo base como `PETR4 sintetica`.
3. Define o preco inicial em `R$ 32,00`.
4. Escolhe o cenario `Alta gradual`.
5. Cria a Carteira A com compra de 100 acoes.
6. Duplica ou cria outra carteira.
7. Na Carteira B, mantem a compra de 100 acoes e adiciona a venda de 100 calls.
8. O sistema calcula o preco teorico da call pelo modelo Black-Scholes.
9. O usuario olha a leitura principal para ver a evolucao da carteira ao longo dos dias.
10. O usuario abre **Avancado > Payoff** para entender o resultado no vencimento.
11. O usuario usa **Avancado > Comparacao** para comparar Carteira A e Carteira B.
12. O usuario salva a execucao em **Avancado > Historico**.
13. O usuario escreve em **Avancado > Diario** por que testou essa estrategia.

### O que o sistema analisou internamente

O sistema nao olha a carteira como uma coisa unica logo de inicio. Ele analisa cada perna separadamente.

Primeiro, a acao:

```text
100 acoes compradas a R$ 32,00
Custo inicial: 100 x R$ 32,00 = R$ 3.200,00
```

Depois, a call vendida:

```text
100 calls vendidas
Strike: R$ 34,00
Preco teorico: cerca de R$ 0,41 por opcao
Premio total recebido: 100 x R$ 0,41 = R$ 41,00
```

Depois, o sistema combina as duas pernas.

A logica fica assim:

- a acao comprada ganha quando o ativo sobe
- a call vendida ganha quando a opcao perde valor ou vence sem valor
- a call vendida perde quando o ativo sobe muito acima do strike
- o premio recebido ajuda no resultado, mas nao elimina o risco da acao

Essa e a relacao principal:

```text
Configuracao escolhida
-> calculo individual das pernas
-> combinacao da carteira
-> simulacao dos cenarios
-> exibicao dos resultados
-> interpretacao pelo usuario
```

### Exemplo de resultados no vencimento

Vamos imaginar tres precos possiveis para PETR4 no vencimento.

#### Caso 1: PETR4 termina em R$ 30,00

A acao caiu R$ 2,00 em relacao ao preco inicial.

Resultado da acao:

```text
100 x -R$ 2,00 = -R$ 200,00
```

A call vendida vence sem valor, porque o ativo ficou abaixo do strike de R$ 34,00.

Resultado da call:

```text
premio recebido = +R$ 41,00
```

Resultado aproximado da Carteira B:

```text
-R$ 200,00 + R$ 41,00 = -R$ 159,00
```

Interpretacao:

A carteira perdeu dinheiro porque a acao caiu. Mas perdeu menos do que uma compra simples de acao, porque o premio recebido na call reduziu parte da perda.

#### Caso 2: PETR4 termina em R$ 33,00

A acao subiu R$ 1,00.

Resultado da acao:

```text
100 x R$ 1,00 = +R$ 100,00
```

A call ainda fica fora do dinheiro, porque R$ 33,00 esta abaixo do strike de R$ 34,00.

Resultado da call:

```text
premio recebido = +R$ 41,00
```

Resultado aproximado da Carteira B:

```text
R$ 100,00 + R$ 41,00 = R$ 141,00
```

Interpretacao:

Esse e um bom resultado para a tese original. O ativo subiu de forma moderada e a call vendida nao limitou o ganho.

#### Caso 3: PETR4 termina em R$ 36,00

A acao subiu R$ 4,00.

Resultado da acao:

```text
100 x R$ 4,00 = +R$ 400,00
```

Agora a call vendida esta dentro do dinheiro.

Valor intrinseco da call:

```text
R$ 36,00 - R$ 34,00 = R$ 2,00 por opcao
100 opcoes = R$ 200,00
```

Como a call foi vendida, esse valor pesa contra a carteira.

Resultado aproximado da call:

```text
premio recebido: +R$ 41,00
valor contra a posicao: -R$ 200,00
resultado liquido da call: -R$ 159,00
```

Resultado aproximado da Carteira B:

```text
R$ 400,00 - R$ 159,00 = R$ 241,00
```

Interpretacao:

A carteira ainda ganha, mas ganha menos do que comprar apenas a acao. Isso acontece porque a call vendida limitou parte do ganho acima do strike.

### Como interpretar as areas nesse exemplo

**Leitura principal**

Mostra o caminho da carteira antes do vencimento. O usuario deve observar se a carteira sofre perdas grandes durante o percurso, mesmo que o resultado final pareca bom.

**Payoff em Avancado**

Mostra a curva de resultado no vencimento. O usuario deve observar em quais precos a carteira ganha, perde ou fica proxima do zero.

**Comparacao em Avancado**

Mostra Carteira A e Carteira B lado a lado. O usuario deve verificar se o premio da call realmente compensa a limitacao do ganho.

**Historico**

Fica dentro de **Avancado** e guarda a execucao para consulta futura. Isso evita perder as premissas usadas no teste.

**Diario**

Fica dentro de **Avancado** e permite registrar a tese:

```text
Teste de venda coberta: avaliar se o premio recebido compensa limitar o ganho acima de R$ 34,00.
```

**Leitura de vencimento**

Mostra o valor teorico de exercicio e encerramento das opcoes dentro de **Avancado**. Essa area ajuda a entender quanto a opcao vale pelo valor intrinseco e quanto vale pela marcacao teorica.

### Como interpretar corretamente as metricas

**Resultado final**

E o resultado no ultimo ponto da simulacao temporal. Se for positivo, indica lucro teorico. Se for negativo, indica prejuizo teorico.

**Resultado minimo**

E o pior ponto do caminho. Ele e importante porque uma estrategia pode terminar bem, mas passar por uma perda grande antes.

**Resultado maximo**

E o melhor ponto do caminho. Ele mostra o melhor momento teorico da carteira dentro do cenario escolhido.

**Diferenca entre carteiras**

Mostra quanto uma carteira se saiu melhor ou pior que outra sob as mesmas premissas.

**Exercicio vs encerramento**

Mostra valores teoricos das opcoes. Nao mostra uma recomendacao operacional.

### O que seria um bom resultado

Neste exemplo, um bom resultado seria:

- a carteira ganhar se o ativo subir pouco ou moderadamente
- a perda ser um pouco amortecida se o ativo cair
- o usuario entender que o ganho fica limitado se o ativo subir muito
- a estrategia fazer sentido com a tese original

Ou seja, o resultado e bom se ele responde bem a pergunta inicial:

> Quero ganhar com uma alta moderada e aceito limitar parte do ganho em troca de receber premio.

### O que seria um mau resultado

Um mau resultado seria:

- a carteira perder muito se o ativo cair
- o ganho ficar limitado demais em uma alta forte
- o premio recebido ser pequeno perto do risco assumido
- o resultado minimo mostrar uma perda desconfortavel durante o caminho
- a estrategia nao combinar com a tese do usuario

Exemplo:

Se o usuario espera uma alta muito forte, vender call pode ser ruim, porque a call vendida corta parte importante do ganho.

### O que o usuario deveria concluir

Ao final desse estudo, o usuario deveria entender que:

1. A estrategia nao e automaticamente boa ou ruim.
2. Ela depende do cenario imaginado.
3. Ela tende a funcionar melhor em alta leve ou moderada.
4. Ela pode reduzir um pouco a perda em queda, por causa do premio recebido.
5. Ela pode limitar o ganho em alta forte.
6. O sistema nao decide pelo usuario. Ele mostra as consequencias das premissas escolhidas.

A conclusao correta nao e "comprar" ou "vender".

A conclusao correta e:

> Com as premissas escolhidas, esta estrategia troca parte do ganho em uma alta forte por um premio recebido no inicio. Ela pode fazer sentido se a expectativa for de alta moderada, mas pode ser pior que comprar apenas a acao se o ativo subir muito.

Esse e o objetivo da aplicacao: ajudar o usuario a entender a relacao entre configuracao, processamento e resultado.

## 6. Parametros da simulacao

### Nome

Nome livre para identificar o estudo.

Exemplo: `Estudo PETR4 volatilidade`.

Por que existe:

Ajuda a organizar varios estudos diferentes.

### Ticker

Codigo simbolico do ativo.

Exemplo: `PETR4`.

Na V1, o ticker e apenas um nome simbolico. A aplicacao nao busca dados reais da B3.

### Preco inicial

Preco usado como ponto de partida da simulacao.

Exemplo: se o ativo comeca em `R$ 32,00`, os cenarios e graficos partem desse valor.

Por que existe:

Toda simulacao precisa de um preco inicial para calcular payoff, curvas e valores teoricos.

### Taxa livre de risco

Taxa usada no modelo de precificacao de opcoes.

Ela representa uma taxa teorica de referencia, como uma taxa de juros sem risco.

Exemplo: `0,105` significa `10,5% ao ano`.

Por que existe:

Metodos de precificacao de opcoes usam a taxa de juros para estimar o valor teorico da opcao.

Na experiencia atual, a V1 legado mostra essa taxa como somente leitura. A alteracao e feita em **Guia e configuracoes**, fica registrada em uma revisao da simulacao e passa a valer nos proximos dias. A `Volatilidade padrao` da V1 continua sendo um campo legado separado; ela nao substitui a volatilidade anual por ativo da V2.

### Volatilidade padrao

Medida de quanto o ativo pode variar.

Quanto maior a volatilidade, maior tende a ser o valor teorico de uma opcao, porque existe mais incerteza sobre o preco futuro.

Exemplo: `0,28` significa `28% ao ano`.

Por que existe:

Opcoes dependem muito da volatilidade. Uma opcao pode ficar mais cara mesmo sem o ativo subir, se a volatilidade aumentar.

## 7. Parametros da carteira

### Carteira

Uma carteira e um conjunto de posicoes.

Uma simulacao pode ter varias carteiras, para comparar estrategias diferentes sob as mesmas premissas.

Exemplo:

- Carteira 1: compra de acao
- Carteira 2: compra de acao + venda de call
- Carteira 3: compra de call + venda de call

### Criar carteira

Cria uma nova carteira vazia ou padrao para a simulacao atual.

Por que existe:

Permite testar ideias diferentes sem perder a carteira anterior.

### Duplicar carteira

Copia a carteira atual com novas identificacoes internas.

Por que existe:

Permite alterar uma estrategia parecida sem reconstruir tudo do zero.

### Renomear carteira

Altera o nome da carteira.

Por que existe:

Ajuda a organizar estudos com nomes mais claros.

### Excluir carteira

Remove uma carteira da simulacao.

Regra importante:

O sistema nao deixa excluir a ultima carteira da simulacao.

Por que existe:

Uma simulacao precisa ter pelo menos uma carteira para continuar fazendo sentido.

## 8. Parametros das pernas

Uma perna e uma posicao individual dentro da carteira.

### Ativo

Define o tipo da perna:

- **Acao**: participacao direta no ativo.
- **ETF**: fundo negociado em bolsa, tratado de forma parecida com acao nesta versao.
- **Call**: opcao de compra.
- **Put**: opcao de venda.

### Operacao

Define se a perna e de compra ou venda:

- **Compra**: voce se beneficia quando o valor da perna sobe.
- **Venda**: voce se beneficia quando o valor da perna cai, mas pode assumir obrigacoes teoricas.

Por que existe:

Compra e venda mudam o sinal do resultado. Uma call comprada e uma call vendida reagem de forma oposta.

### Quantidade

Quantidade da perna.

Exemplo: `100` acoes ou `100` opcoes.

Por que existe:

O resultado total depende do tamanho da posicao.

### Preco usado

Preco usado para calcular o custo inicial e o lucro ou prejuizo.

Para acoes e ETFs, este campo representa o preco do ativo.

Para calls e puts, este campo representa o premio que voce quer usar na simulacao: o valor pago
em uma compra de opcao ou recebido em uma venda de opcao.

Exemplo:

Se voce compra 100 acoes a `R$ 32,00`, o custo inicial e `R$ 3.200,00`.

Por que existe:

Sem esse preco, o sistema nao consegue calcular se a posicao esta dando lucro ou prejuizo.

### Periodo da simulacao

Quantidade de dias sinteticos que o sistema vai simular.

Esse campo fica no topo da estacao operacional. Se voce informa 90 dias, por exemplo, a aplicacao cria uma curva teorica de 90 dias para acompanhar a estrategia.

Por que existe:

Algumas operacoes sao curtas, outras precisam de mais tempo para serem estudadas. O periodo permite testar horizontes maiores sem mudar a estrategia. Na V1, o limite inicial e 252 dias sinteticos.

### Strike

Preco de exercicio de uma opcao.

Esse campo so faz sentido para calls e puts.

Exemplo:

Uma call com strike `34` da direito teorico de comprar o ativo a `R$ 34,00` no vencimento.

Por que existe:

O strike define quando uma opcao passa a ter valor intrinseco.

### Dias ate vencimento

Quantidade de dias ate o vencimento da opcao.

Por que existe:

Opcoes perdem valor com o tempo. O modelo precisa saber quanto tempo falta para o vencimento.

### Volatilidade

Volatilidade usada para precificar a opcao.

Na simulacao temporal, o cenario tambem pode influenciar a volatilidade usada na marcacao teorica.

Por que existe:

Mais volatilidade geralmente aumenta o valor teorico das opcoes.

### Preco teorico

Mostra a estimativa calculada pelo sistema para a opcao.

Para opcoes, o sistema usa Black-Scholes europeu.

Para acoes e ETFs, nao existe preco teorico de opcao, entao o campo aparece como `-`.

Por que existe:

O preco teorico serve como referencia. Ele ajuda a comparar o valor informado em
**Preco usado** com o valor estimado pelo modelo.

## 9. Regras para acoes, ETFs, calls e puts

### Acao

Uma acao representa exposicao direta ao preco do ativo.

Se voce compra uma acao, ganha quando o preco sobe e perde quando o preco cai.

Se voce vende uma acao, acontece o contrario.

### ETF

Na V1, o ETF e tratado de forma parecida com uma acao.

Ele serve para representar uma exposicao direta a um ativo ou cesta de ativos.

### Call

Call e uma opcao de compra.

Ela ganha valor quando o ativo fica acima do strike.

Exemplo:

Uma call com strike `34` tem valor intrinseco se o ativo estiver acima de `R$ 34,00`.

### Put

Put e uma opcao de venda.

Ela ganha valor quando o ativo fica abaixo do strike.

Exemplo:

Uma put com strike `30` tem valor intrinseco se o ativo estiver abaixo de `R$ 30,00`.

### Compra de opcao

Quem compra uma opcao paga um premio de entrada.

O risco teorico fica limitado ao valor pago, mas o ganho depende do movimento do ativo.

### Venda de opcao

Quem vende uma opcao recebe um premio de entrada.

O resultado pode ser positivo se a opcao perder valor, mas pode haver perdas maiores se o ativo se mover contra a posicao.

Por isso, a aplicacao mostra cenarios e payoff para ajudar a visualizar o risco.

## 10. Analise tecnica em Avancado

A area **Analise** fica em **Avancado** e complementa a leitura principal da carteira atual.

Ela existe para transformar os numeros da carteira em uma explicacao mais simples. Em vez de olhar apenas graficos e tabelas, o usuario recebe um resumo do que a estrategia parece fazer sob as premissas escolhidas.

Essa aba mostra:

- uma leitura geral da carteira atual
- custo inicial teorico
- payoff no preco atual
- faixas de preco importantes
- resumo de leitura de vencimento teorica
- alertas sobre riscos e limitacoes
- proximas acoes sugeridas dentro do proprio app

Por que isso existe:

Uma estrategia com opcoes pode ser dificil de interpretar olhando apenas as pernas separadas. A area **Analise** ajuda a responder:

- qual e a ideia geral desta carteira?
- onde ela tende a ganhar ou perder no vencimento?
- existe opcao vendida?
- existe diferenca relevante entre exercicio e encerramento teorico?
- qual area do sistema vale olhar em seguida?

Importante:

A area **Analise** nao recomenda compra, venda, montagem, desmontagem ou exercicio. Ela apenas organiza a leitura da carteira para estudo.

## 11. Guia da Carteira Atual

Dentro de **Avancado > Analise**, o **Guia da Carteira Atual** conduz o usuario por uma revisao passo a passo.

Ele normalmente segue esta ordem:

1. **Visao geral**
   Mostra o tipo de estrategia formada pelas pernas da carteira e resume a exposicao principal.

2. **Payoff**
   Explica como olhar o resultado no vencimento e quais regioes de preco merecem atencao.

3. **Leitura de vencimento**
   Resume as opcoes da carteira, o vencimento valido mais proximo e a comparacao teorica entre exercicio e encerramento.

4. **Riscos**
   Destaca pontos de atencao, como opcoes vendidas, perda teorica relevante ou informacoes incompletas.

5. **Proximos testes**
   Sugere quais areas usar em seguida, como leitura principal, **Payoff**, **Comparacao** ou **Leitura de vencimento** em **Avancado**.

Por que isso existe:

O guia cria um roteiro de estudo. Ele ajuda o usuario a nao pular diretamente para uma conclusao sem antes verificar payoff, vencimento, riscos e cenarios.

O guia tambem nao e uma recomendacao. Ele e apenas uma sequencia de leitura.

## 12. Validador de Operacoes

O **Validador de Operacoes** e uma area avancada criada para aproximar a aplicacao do uso pratico de estudo.

Antes de olhar apenas graficos, o usuario declara uma tese e limites. Depois, o sistema pergunta:

- a carteira combina com a tese?
- o risco fica dentro do limite informado?
- o capital necessario cabe no capital disponivel?
- o resultado melhora no alvo?
- o que acontece se a tese for invalidada?
- o que acontece em cenarios fortes de alta, queda ou lateralidade?

A validacao nao recomenda executar uma operacao. Ela organiza os riscos e resultados para estudo.

### Tese da Operacao

A tese e a ideia que voce quer testar.

Campos principais:

- **Direcao esperada**: se a ideia depende de alta, queda ou mercado lateral.
- **Intensidade**: se a expectativa e leve, moderada ou forte.
- **Prazo da tese**: por quantos dias a ideia sera avaliada.
- **Preco alvo**: preco em que a tese estaria funcionando.
- **Preco de invalidacao**: preco em que a tese deixaria de fazer sentido.
- **Capital disponivel**: quanto capital teorico voce aceita usar no estudo.
- **Perda maxima aceitavel**: perda teorica maxima que voce aceita antes de rejeitar a ideia.
- **Notas**: explicacao livre sobre o motivo da tese.

Por que isso existe:

Sem tese, a carteira vira apenas uma curva. Com tese, o sistema consegue comparar configuracao, risco e resultado com uma intencao clara.

### Cenarios de Validacao

Em **Avancado > Validacao da operacao**, o sistema usa cenarios padrao para testar a carteira:

- **Tese correta**: preco chega ao alvo.
- **Tese invalidada**: preco chega ao ponto de invalidacao.
- **Ativo lateral**: preco fica perto do atual.
- **Alta forte**: preco sobe mais do que o alvo basico.
- **Queda forte**: preco cai de forma relevante.
- **Meio do caminho**: preco fica entre o atual e o alvo.
- **Vencimento**: leitura teorica no fim do prazo.

Por que isso existe:

Uma estrategia pode parecer boa apenas no alvo, mas ser ruim se o ativo andar pouco, cair forte ou subir demais. Os cenarios ajudam a ver se a operacao e robusta ou se depende de uma unica situacao perfeita.

### Como interpretar a validacao

A validacao mostra tres leituras principais:

- **Adequacao a tese**: mede se a carteira ganha ou se comporta melhor quando a tese acontece.
- **Risco dentro do limite**: compara a perda teorica com a perda maxima aceitavel.
- **Capital necessario**: compara o custo inicial com o capital disponivel.

Os status podem ser:

- **Adequado**: esta coerente com a premissa.
- **Parcial**: tem pontos aceitaveis, mas precisa de revisao.
- **Fraco**: a carteira parece pouco alinhada com a tese.
- **Invalido**: existe conflito relevante, como geometria de tese invertida ou risco teorico ilimitado detectado.

Um bom resultado e aquele em que a carteira responde bem ao alvo, respeita o limite de perda e nao exige mais capital do que o planejado.

Um mau resultado e aquele em que a carteira so parece boa em um ponto muito especifico, perde demais na invalidacao, exige capital excessivo ou nao combina com a direcao da tese.

### Registro de decisao de estudo

Depois de analisar a validacao, voce pode registrar uma decisao no diario:

- **Aprovada para estudo**: a operacao parece fazer sentido para continuar sendo estudada.
- **Rejeitada**: as premissas ou resultados nao ficaram aceitaveis.
- **Revisar premissas**: a ideia ainda pode ser estudada, mas precisa de ajustes.

O registro salva:

- status da decisao
- carteira analisada
- resumo da validacao
- motivo escrito pelo usuario

Isso cria memoria do estudo. Depois, voce consegue entender por que uma carteira foi aceita, rejeitada ou colocada em revisao.

## 13. Presets de Estrategias

Os **Presets de Estrategias** sao modelos iniciais de carteiras para estudo.

Ao aplicar um preset, o sistema cria uma **nova carteira** na simulacao atual. A carteira que ja estava selecionada continua preservada. Isso permite testar uma estrutura pronta sem perder o estudo em andamento.

Exemplos de uso:

- criar rapidamente uma compra simples de acao
- montar uma venda coberta para estudo
- criar uma trava de alta ou de baixa teorica
- comparar um preset com uma carteira criada manualmente

Como usar:

1. Escolha a simulacao.
2. Abra a area de presets de estrategias.
3. Selecione o preset desejado.
4. Aplique o preset.
5. O sistema cria uma nova carteira com as pernas do modelo.
6. Revise os parametros antes de interpretar os resultados.

Importante:

Os presets sao apenas pontos de partida didaticos. Eles nao significam que a estrategia e adequada, barata, cara, segura, rentavel ou recomendada.

## 14. Payoff

Payoff e o resultado da estrategia no vencimento.

Ele responde:

> Quanto a carteira ganha ou perde se o ativo terminar em determinado preco?

Em **Avancado > Payoff**, o sistema mostra uma curva. Cada ponto da curva representa um preco possivel do ativo e o resultado da carteira nesse preco.

Por que isso e importante:

Muitas estrategias com opcoes nao tem resultado linear. Pequenas mudancas no preco final podem mudar bastante o resultado.

## 15. Comparacao de carteiras

Em **Avancado > Comparacao**, o sistema coloca varias carteiras da mesma simulacao lado a lado.

Ela usa o mesmo ativo, preco inicial e intervalo de precos para todas.

Por que isso e importante:

Assim a comparacao fica justa. Se cada carteira fosse testada com premissas diferentes, seria dificil saber qual diferenca veio da estrategia e qual veio da configuracao.

## 16. Cenarios sinteticos

Cenarios sinteticos sao caminhos teoricos para o preco do ativo.

Eles nao sao previsoes reais. Sao apenas formas de testar perguntas como:

- E se o ativo subir devagar?
- E se cair rapido?
- E se ficar parado?
- E se a volatilidade aumentar?
- E se houver uma queda e depois recuperacao?

### Duracao em dias

Quantidade de dias do cenario.

Por que existe:

Define o tamanho da simulacao temporal.

### Drift anual

Tendencia media anual do preco.

Um drift positivo indica tendencia de alta. Um drift negativo indica tendencia de queda.

Por que existe:

Permite criar cenarios com direcao esperada.

### Volatilidade anual

Nivel de oscilacao usado no cenario.

Por que existe:

Ajuda a simular um caminho mais calmo ou mais instavel.

### Dia do choque

Dia em que ocorre um movimento brusco no preco.

Exemplo: dia 10.

Por que existe:

Permite testar eventos fortes, como uma queda repentina ou uma alta explosiva.

### Choque

Percentual aplicado no dia do choque.

Exemplo:

- `-15%` simula uma queda brusca.
- `+12%` simula uma alta forte.

### Ajuste de volatilidade

Mudanca na volatilidade depois de determinado ponto.

Por que existe:

Em momentos de crise ou euforia, a volatilidade pode mudar bastante.

### Comparacao de cenarios

A **Comparacao de cenarios** compara a mesma carteira em varios ambientes sinteticos.

Ela usa a estrategia que voce ja definiu manualmente na **Posicao simulada**. O sistema nao troca as pernas, nao cria uma nova carteira e nao tenta otimizar a operacao.

Cada linha da comparacao representa um cenario. A leitura mostra se, naquele caminho, a carteira terminou positiva, negativa ou perto do neutro.

Como interpretar:

- **Cenarios positivos**: caminhos em que o resultado final teorico ficou acima de zero.
- **Cenarios negativos**: caminhos em que o resultado final teorico ficou abaixo de zero.
- **Cenarios neutros**: caminhos em que o resultado final ficou perto de zero.
- **Melhor cenario**: maior resultado final entre os cenarios testados.
- **Pior cenario**: menor resultado final entre os cenarios testados.
- **Pior queda**: maior queda no caminho antes do fim da simulacao. Em financas, essa medida tambem pode aparecer como drawdown.
- **Padrao dominante**: leitura resumida do comportamento mais frequente da carteira, como alta, queda, lateralidade ou dependencia de volatilidade, quando essa informacao estiver disponivel.

Se a Comparacao de cenarios mostrar muitos cenarios positivos, isso nao significa que a estrategia deve ser feita. Significa apenas que, nas premissas sinteticas testadas, ela terminou positiva mais vezes.

Se mostrar muitos cenarios negativos, isso tambem nao e uma ordem para descartar a ideia. Significa que a carteira merece revisao nas premissas, no risco ou na estrutura.

Ao clicar ou selecionar uma linha da comparacao, o grafico principal passa a mostrar aquele cenario em detalhe. Assim voce pode ver o caminho do ativo e da carteira, e nao apenas o numero final.

## 17. Simulacao temporal

A simulacao temporal mostra o caminho da carteira ao longo dos dias.

Ela combina:

- o cenario sintetico do ativo
- as pernas da carteira
- a marcacao teorica das opcoes
- a passagem do tempo

Na leitura principal da simulacao, o sistema mostra:

- resultado final
- resultado minimo
- resultado maximo
- curva do ativo
- curva do valor da carteira
- curva de lucro ou prejuizo

Por que isso e importante:

Uma estrategia pode parecer boa no vencimento, mas sofrer perdas grandes antes dele. A simulacao temporal ajuda a enxergar esse caminho.

## 18. Probabilidade da estrategia Monte Carlo

Monte Carlo e uma forma de repetir a mesma simulacao muitas vezes, criando varios caminhos possiveis para o preco do ativo.

Na pratica, em vez de olhar apenas um caminho de mercado, a aplicacao cria muitos caminhos sinteticos e mede como a mesma estrategia terminaria em cada um deles.

Isso ajuda a responder:

- em quantas simulacoes a estrategia terminou no lucro;
- em quantas terminou no prejuizo;
- qual foi o resultado medio;
- qual foi uma faixa ruim plausivel;
- qual foi uma faixa boa plausivel.

Por que isso e importante:

Uma estrategia pode parecer boa em um unico cenario, mas ser muito instavel quando testada em muitos caminhos possiveis. O Monte Carlo ajuda a enxergar essa distribuicao de resultados, separando melhor resultado provavel, risco e dispersao.

Como interpretar:

- **Probabilidade de lucro**: percentual de simulacoes que terminaram positivas.
- **Probabilidade de prejuizo**: percentual de simulacoes que terminaram negativas.
- **Resultado medio**: media dos resultados finais de todos os caminhos.
- **Faixa ruim**: resultado proximo do percentil 5, ou seja, uma regiao negativa/plausivelmente ruim dentro das premissas.
- **Faixa boa**: resultado proximo do percentil 95, ou seja, uma regiao favoravel dentro das premissas.
- **Histograma**: grafico que mostra onde os resultados ficaram mais concentrados.

Premissas editaveis no painel:

- **Simulacoes**: quantidade de caminhos sinteticos gerados. Mais simulacoes podem deixar a leitura mais estavel, mas exigem mais processamento.
- **Seed**: numero usado para repetir a mesma sequencia aleatoria. Mantendo a mesma seed, os resultados ficam reproduziveis.
- **Drift anual**: tendencia media usada nos caminhos de preco.
- **Volatilidade anual**: intensidade de oscilacao usada nos caminhos.
- **Dias**: prazo analisado no Monte Carlo.

Esses resultados nao sao previsao e nao sao garantia. Eles dependem das premissas escolhidas, como volatilidade, prazo, drift e preco inicial.

Na V1, o Monte Carlo usa dados sinteticos. Ele nao usa dados reais da B3 e nao considera custos, impostos, liquidez, dividendos ou eventos reais.

### Replay Operacional

O **Replay Operacional** e a leitura dia a dia da simulacao temporal.

Em vez de olhar apenas o resultado final, voce escolhe um dia especifico e observa como a operacao estava naquele ponto. Isso ajuda a estudar o caminho da estrategia, nao apenas o destino.

Como usar:

- mova o slider para avancar ou voltar no tempo
- clique nos marcadores **Inicio**, **Pior ponto** e **Final**
- clique em um ponto do grafico para selecionar diretamente aquele dia

O painel mostra:

- preco teorico do ativo no dia selecionado
- valor teorico da carteira naquele dia
- resultado acumulado em relacao ao inicio da simulacao
- pior ponto do caminho quando houver perda mais intensa no percurso
- status das pernas, incluindo quantidade, operacao, tipo, valor teorico e leitura de vencimento quando aplicavel

Por que isso e importante:

Uma operacao com opcoes pode mudar bastante antes do vencimento. O ativo pode subir, a opcao pode perder valor pela passagem do tempo, a volatilidade sintetica pode mudar e o resultado da carteira pode oscilar mesmo sem alterar as pernas.

### Leitura de vencimento

No Replay Operacional, a leitura de vencimento serve para comparar conceitos, nao para sugerir acao.

A aplicacao pode mostrar:

- valor intrinseco teorico de uma call ou put
- diferenca entre exercicio teorico e encerramento teorico
- status aproximado da perna em relacao ao strike
- efeito dessa perna no valor total da carteira

O exercicio teorico olha para o valor intrinseco. O encerramento teorico usa a marcacao por Black-Scholes europeu antes do vencimento. A diferenca entre os dois ajuda a entender por que uma opcao pode ter valor mesmo antes de estar no dinheiro, ou por que uma opcao pode valer mais do que seu valor intrinseco.

Essa leitura continua sendo apenas educativa. A V1 usa cenarios sinteticos, precos teoricos e premissas informadas no estudo. Ela nao usa dados reais da B3, nao recomenda exercicio ou encerramento e nao representa condicoes reais de mercado.

### Resumo operacional da posicao

O painel **Posicao simulada** tambem mostra um resumo operacional da carteira.

Esse resumo ajuda a entender o que foi montado antes de olhar o grafico:

- exposicao em acoes e ETFs
- premios pagos em opcoes compradas
- premios recebidos em opcoes vendidas
- premio liquido da carteira
- impacto inicial no caixa
- vencimento mais proximo entre as opcoes validas

Exemplo simples:

Se voce compra uma acao e vende uma call, o painel pode mostrar exposicao comprada no ativo, premio recebido pela call, impacto inicial de caixa e o vencimento mais proximo da opcao.

Esse resumo nao calcula margem real, garantia exigida por corretora, imposto, corretagem, liquidez ou slippage. Ele e apenas uma leitura operacional teorica da posicao informada.

## 18. Historico

Em **Avancado > Historico**, o sistema salva execucoes da simulacao temporal.

Ao clicar em **Salvar execucao**, o sistema guarda:

- data e hora
- cenario
- carteira
- parametros usados
- resultado final
- resultado minimo
- resultado maximo
- pontos da curva temporal

Por que existe:

Permite comparar estudos feitos em momentos diferentes e lembrar quais premissas foram usadas.

## 19. Diario

Em **Avancado > Diario**, o sistema permite registrar notas da simulacao.

Voce pode escrever:

- ideias
- duvidas
- decisoes
- observacoes sobre risco
- motivos para testar uma estrategia

O sistema tambem registra automaticamente quando uma execucao e salva.

Por que existe:

O diario transforma a simulacao em um estudo rastreavel. Voce consegue entender depois o que estava pensando quando montou a estrategia.

## 20. Exercicio vs encerramento

Em **Avancado > Leitura de vencimento**, o sistema compara dois valores teoricos para opcoes.

### Exercicio teorico

Usa apenas o valor intrinseco da opcao.

Para call:

```text
max(preco do ativo - strike, 0)
```

Para put:

```text
max(strike - preco do ativo, 0)
```

Se a opcao estiver fora do dinheiro, o valor intrinseco e zero.

### Encerramento teorico

Usa a marcacao a mercado teorica por Black-Scholes europeu.

Antes do vencimento, uma opcao pode ter valor mesmo sem valor intrinseco, porque ainda existe tempo para o ativo se mover.

### Diferenca

Mostra a diferenca entre encerramento teorico e exercicio teorico.

Importante:

Essa aba nao diz o que voce deve fazer. Ela apenas compara valores teoricos.

## 21. Persistencia local

A aplicacao salva os dados no navegador usando IndexedDB.

Isso significa que, ao recarregar a pagina, os dados continuam ali no mesmo navegador.

O projeto e local-first: nesta versao, esses dados nao sao enviados para uma conta, backend ou corretora. Outro navegador, perfil ou aparelho nao recebe o estudo automaticamente; use a exportacao JSON para transportar ou guardar uma copia.

O sistema salva:

- simulacoes
- carteiras
- pernas
- tese da operacao
- cenario selecionado
- historico
- diario
- contas, ordens, timeline e checkpoints operacionais da V2
- segmentos de mercado, candles OHLC, snapshots diarios da conta e ordens limitadas pendentes
- contratos, cotacoes, ordens, posicoes e eventos do mercado de opcoes
- revisoes de taxa de juros, volatilidade e tendencia anual por simulacao

Por que existe:

Sem persistencia, todo estudo seria perdido ao fechar ou recarregar a pagina.

## 22. Exportacao e importacao

A aplicacao permite exportar o projeto para um arquivo JSON.

Esse arquivo contem:

- simulacoes
- carteiras
- tese da operacao
- historico
- diario
- parametros principais
- estado operacional da V2
- segmentos de mercado sintetico, candles OHLC, snapshots diarios, ordens limitadas e dia confirmado da conta
- contratos e cotacoes de opcoes, com as posicoes e eventos associados a conta operacional
- historico completo das revisoes de configuracao e o dia em que cada uma passa a valer

Depois, o arquivo pode ser importado novamente.

Por que existe:

Serve para backup, transferencia e preservacao de estudos.

## 22.1 Recomeçar do zero

**Recomecar do zero** apaga as 16 colecoes do projeto no IndexedDB e somente a preferencia versionada do onboarding. A confirmacao deixa claro que a acao e irreversivel e oferece **Exportar antes**, **Cancelar** e **Apagar dados locais**.

Durante o reset, a aplicacao bloqueia novas alteracoes e espera gravacoes anteriores terminarem. Ela so recarrega depois de verificar que o projeto e a preferencia foram removidos. Se qualquer etapa falhar, a tela informa o erro, nao declara sucesso e permite tentar novamente; quando necessario, a preferencia do onboarding e restaurada para evitar um reset parcial silencioso. Depois de um reset concluido, a aplicacao volta ao estado de primeira visita e reapresenta o onboarding opcional.

## 22.2 Recuperacao de erro inesperado

Se um erro inesperado impedir a renderizacao, a aplicacao mostra uma tela de recuperacao em vez de ficar em branco. **Recarregar aplicacao** tenta montar a interface novamente. Essa tela nao apaga IndexedDB, `localStorage` nem qualquer dado do projeto; erros de importacao, persistencia e acoes assíncronas continuam usando seus tratamentos especificos.

## 23. Termos tecnicos e financeiros

### Ativo

Algo negociado no mercado, como uma acao ou ETF.

### B3

Bolsa de valores brasileira.

### Ticker

Codigo usado para identificar um ativo.

Exemplo: `PETR4`.

### Carteira

Conjunto de posicoes de uma estrategia.

### Perna

Uma parte individual da carteira.

Exemplo: compra de 100 acoes ou venda de 100 calls.

### Estrategia

Combinacao de pernas criada para estudar um comportamento financeiro.

### Acao

Participacao em uma empresa negociada em bolsa.

### ETF

Fundo negociado em bolsa. Pode representar uma cesta de ativos.

### Opcao

Contrato que depende do preco de outro ativo.

### Call

Opcao de compra. Ganha valor quando o ativo sobe acima do strike.

### Put

Opcao de venda. Ganha valor quando o ativo cai abaixo do strike.

### Strike

Preco de exercicio da opcao.

### Vencimento

Data ou prazo em que a opcao deixa de existir.

### Premio

Preco pago ou recebido por uma opcao.

Na tela da carteira, esse valor fica no campo **Preco usado**, porque e o valor que
entra no custo e no resultado da simulacao.

### Preco teorico

Estimativa calculada pelo sistema para uma opcao. Serve como referencia, mas nao substitui o
preco utilizado pelo usuario.

### Payoff

Resultado da estrategia no vencimento.

### PnL

Lucro ou prejuizo. Vem de "profit and loss".

### Volatilidade

Medida de variacao do preco. Mais volatilidade significa mais incerteza.

### Taxa livre de risco

Taxa teorica usada como referencia em modelos financeiros.

### Black-Scholes

Metodo matematico usado para estimar o preco teorico de opcoes europeias.

### Opcao europeia

Opcao considerada pelo modelo como exercivel apenas no vencimento.

### Opcao americana

Opcao que pode permitir exercicio antes do vencimento. A Beta nao modela exercicio antecipado americano.

### Valor intrinseco

Valor imediato de uma opcao se ela fosse exercida naquele preco.

### Marcacao a mercado

Estimativa de quanto uma posicao vale em determinado momento.

### Cenario sintetico

Caminho teorico criado pelo sistema. Nao e previsao real.

### Drift

Tendencia media de alta ou queda usada no cenario.

### Choque

Movimento brusco aplicado em determinado dia do cenario.

### Historico

Secao dentro de **Avancado** com a lista de execucoes salvas.

### Diario

Secao dentro de **Avancado** para notas e eventos da simulacao.

### JSON

Formato de arquivo usado para exportar e importar o projeto.

### IndexedDB

Banco de dados local do navegador.

## 24. Limites da versao Beta

A versao Beta ainda tem limites importantes:

- a estrategia e sempre definida manualmente pelo usuario
- nao usa dados reais da B3
- nao executa ordens
- nao se conecta a corretoras
- nao recomenda compra ou venda
- nao recomenda exercicio, encerramento ou montagem de estrategias
- nao cria estrategias automaticamente
- usa dados sinteticos e precos teoricos
- nao considera custos operacionais
- nao considera impostos
- nao considera liquidez, spread, fila, slippage ou disponibilidade real de contraparte
- nao considera dividendos, juros sobre capital proprio ou eventos corporativos
- nao calcula margem operacional real
- permite venda descoberta de opcoes para estudo; a cobertura informativa considera ativo-base, caixa e opcoes longas compativeis ainda livres, mas nao simula margem ou garantia
- nao oferece contratos manuais nem ordens limitadas de opcoes no Incremento A
- nao gera relatorio PDF
- nao modela exercicio antecipado americano

Esses limites existem porque a Beta foca em estudo, visualizacao e organizacao das simulacoes. Os resultados devem ser lidos como consequencias das premissas escolhidas, nao como uma estimativa completa de mercado real.

## 25. Como interpretar os resultados

Use os resultados como ferramenta de estudo.

Uma curva positiva nao significa que a estrategia e boa. Uma curva negativa nao significa que ela e ruim.

O resultado depende das premissas escolhidas.

Sempre observe:

- qual cenario foi usado
- qual preco inicial foi usado
- qual volatilidade foi usada
- se as opcoes estao compradas ou vendidas
- qual e o risco no pior ponto
- como a carteira se comporta antes do vencimento

O objetivo da aplicacao e ajudar a fazer perguntas melhores, nao dar respostas automaticas.
