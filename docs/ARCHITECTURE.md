# Arquitetura do SimB3

Este documento descreve como o SimB3 está organizado por dentro: camadas, modelos financeiros, mercado sintético, persistência e as invariantes que o código preserva. O comportamento apresentado ao usuário está em [`MANUAL.md`](../MANUAL.md); as regras de contribuição estão em [`AGENTS.md`](../AGENTS.md).

## Visão geral

O SimB3 é uma aplicação web **local-first**, sem backend, login ou feed de cotações. Tudo roda no navegador:

- **React 19 + TypeScript + Vite** para a interface;
- **Apache ECharts** para candles, patrimônio, payoff e gráficos de risco;
- **IndexedDB** (via `idb`) para persistência local;
- **Vitest** (com `happy-dom`) para os testes;
- um **Web Worker** dedicado para o Monte Carlo operacional.

Preços, cenários, livros de ofertas e cotações de opções são **sintéticos e teóricos**. Tickers reais (PETR4, VALE3 etc.) são apenas rótulos de ativos sintéticos. O app não conversa com corretoras, não envia ordens reais e não recomenda investimentos.

O princípio estrutural é simples: **regras financeiras e de simulação vivem em módulos TypeScript puros e testados; o React apenas orquestra estado e apresenta view models.**

## Experiências V2 e V1

- **V2 — Simulador Operacional** é a experiência principal: conta com capital fictício, mercado sintético contínuo, ordens a mercado e limitadas, opções, Timeline, Histórico, Risco, Guia e onboarding guiado.
- **V1 — Workbench de estratégias** é legado: montagem de carteiras por pernas, payoff no vencimento, cenários, simulação temporal, diário e Monte Carlo simples. Fica oculta por padrão e só aparece com `VITE_ENABLE_LEGACY_V1=true` no build (`src/config/productFeatures.ts`).

Mesmo com a V1 oculta, seus motores e o schema continuam no código porque a importação de projetos antigos e a migração legada dependem deles. Não remover estruturalmente esses módulos sem uma decisão documentada.

## Camadas e pastas de `src/`

| Pasta | Responsabilidade |
|---|---|
| `domain/` | Tipos centrais (`Simulation`, `Portfolio`, pernas, runs, diário, teses, `ProjectState`), factories, IDs e validação de domínio. |
| `pricing/` | Black-Scholes europeu, distribuição normal, payoff por perna e de carteira, marcação a mercado, comparação exercício × encerramento (V1). |
| `simulation/` | Mercado sintético: geração de caminhos, candles OHLC, segmentos, playback, comandos de playback, calendário sintético, cenários e Monte Carlo da V1. |
| `account/` | Conta simulada da V2: fábrica, ordens a mercado, reservas, execução de ordens limitadas por candle, valuation, snapshots diários, checkpoints, Timeline, retomada histórica e replay analítico do ledger. |
| `options/` | Mercado de opções: contratos, cadeia automática, cotação sintética/teórica, métricas (Delta, Theta), ordens, cobertura, estado de mercado e ciclo de exercício/expiração. |
| `assumptions/` | Revisões imutáveis de premissas por simulação (taxa, volatilidade e tendência), resolução por dia, aplicação com descarte de futuro e migração de projetos legados. |
| `catalog/` | Catálogo de oito ativos sintéticos (PETR4, VALE3, ITUB4, BBDC4, BOVA11, SMAL11, IVVB11, HASH11) e preços iniciais por simulação. |
| `analysis/` | Análises derivadas: Monte Carlo operacional (runtime e protocolo do worker), projeção correlacionada da carteira, resumo de risco, payoff operacional, matriz de cenários e diagnósticos da V1. |
| `workers/` | `operationalMonteCarlo.worker.ts`, que executa o Monte Carlo operacional em lotes com progresso e cancelamento. |
| `storage/` | Schema e validação do projeto, normalização/migração, export/import JSON, IndexedDB, diff incremental entre estados e reset completo dos dados locais. |
| `guide/` | Base de conhecimento tipada do Guia: catálogo de tópicos, busca local determinística, rotas de tópicos, inventário de métricas e auditorias de cobertura. |
| `onboarding/` | Sessão, tutorial e leituras do onboarding guiado, isolados do projeto persistido, e preferência local versionada (`skipped`/`completed`). |
| `strategies/`, `guidance/`, `validation/` | Presets de estratégia, revisão guiada e validador de operação da V1. |
| `config/` | Flags de produto resolvidas a partir de variáveis `VITE_*`. |
| `ui/` | View models puros (`*ViewModel.ts`), formatadores, tema dos gráficos (`chartTheme.ts`), controladores e `components/` com os componentes React. |
| `tests/` | Testes de integração e contrato; testes unitários também ficam ao lado do módulo (`*.test.ts[x]`). |

`src/App.tsx` é o orquestrador: carrega o projeto do IndexedDB, mantém o `ProjectState`, aplica transições (persistindo antes de aplicar), agenda o playback e monta a V2 ou a V1.

### Fluxo de dependência

```mermaid
flowchart TD
  UI["ui/components (React)"] --> VM["ui/*ViewModel.ts (puro)"]
  UI --> APP["App.tsx (orquestração)"]
  APP --> ACC["account / options / assumptions"]
  APP --> STO["storage"]
  APP --> WK["workers (Monte Carlo)"]
  VM --> ACC
  ACC --> SIM["simulation"]
  ACC --> PRC["pricing"]
  SIM --> CAT["catalog"]
  WK --> AN["analysis"]
  AN --> SIM
  AN --> PRC
  STO --> DOM["domain"]
  ACC --> DOM
```

Módulos de domínio, simulação, pricing e storage não importam React. Componentes não fazem cálculo financeiro: recebem números já formatados pelos view models.

## Modelo de precificação

- **Black-Scholes europeu** para calls e puts (`pricing/blackScholes.ts`, `options/optionMetrics.ts`), sem exercício antecipado.
- Tempo em anos = **dias restantes / 365** (convenção de 365 dias corridos, também usada no drift e na difusão dos caminhos).
- Theta é dividido por 365 e exibido por dia.
- **Cotação de mercado sintética** (`options/optionQuote.ts`): parte do preço teórico, aplica um desvio determinístico de −300 a +300 pontos-base derivado de um hash estável de contrato, dia e seed, arredonda para centavos e respeita os limites europeus de não arbitragem. No vencimento, o preço é o valor intrínseco.
- Ágio/desconto = preço de mercado − preço teórico.
- Exercício e expiração são automáticos no vencimento, com **entrega física** do ativo-base ao strike.

## Mercado sintético contínuo

Uma conta V2 avança o tempo por **segmentos** (`MarketSegment`). Cada segmento guarda cenário, `seed`, `algorithmVersion`, tickers, intervalo de dias, `revealedThroughDay` e status (`reserved`, `playing`, `paused`, `completed`).

- Ao criar um segmento, todos os candles OHLC diários dos oito ativos são **gerados de uma vez e persistidos** (`simulation/syntheticMarket.ts`, `simulation/ohlcGenerator.ts`). A geração é determinística a partir do seed.
- Os ativos são correlacionados por um **fator comum de 0,65**: `choque = 0,65 × comum + √(1 − 0,65²) × próprio`. O mesmo fator é usado na projeção do Monte Carlo operacional (`simulation/correlatedPricePaths.ts`).
- Drift diário = (tendência do ativo + tendência do cenário) / 365; difusão = volatilidade efetiva / √365.
- Cada dia tem uma data sintética que pula fins de semana, mas não reproduz feriados da B3 (`simulation/syntheticTradingCalendar.ts`).
- Os preços iniciais padrão vêm de uma fotografia de referência datada no catálogo; podem ser editados antes de criar a conta e são persistidos por simulação (`initialAssetPrices`). Não são cotações ao vivo.

### Histórico confirmado × futuro reservado

Dias até `revealedThroughDay` são **histórico confirmado**; os demais são **futuro reservado** e ficam ocultos. A UI só lê candles confirmados (`collectConfirmedCandles`), e o futuro oculto nunca altera conta, ordens ou opções antes de ser revelado.

O playback (`simulation/segmentPlayback.ts`, `simulation/playbackCommand.ts`) revela dias em lotes:

- ciclo sequencial de **900 ms** com um único `setTimeout` após cada commit (sem `setInterval`);
- 1x/2x/5x/10x confirmam 1/2/5/10 dias por ciclo;
- um lote para no fim do segmento ou quando uma ordem limitada é preenchida (auto-pausa);
- Pausar, Avançar dia e Final continuam disponíveis durante o playback e são serializados em modo *latest-wins*. Cada intenção captura simulação, conta, segmento, geração do projeto e `requestId`; navegar para outra simulação não troca o alvo, e importação ou remoção do alvo invalidam o comando.

**Retomar deste dia** (`account/timelineResume.ts`) restaura o snapshot diário escolhido e descarta o futuro posterior: segmentos/candles, cotações de opções, ordens pendentes criadas depois e revisões de premissas com vigência posterior.

## Conta, ordens e opções

- Ordens a mercado executam na hora, ao preço corrente do ativo exibido na boleta (`account/orderSimulator.ts`), e só podem usar caixa e quantidade livres.
- Ordens limitadas **reservam** caixa (compra) ou quantidade (venda) e executam por candle, considerando toque e gap (`account/orderReservation.ts`, `account/limitOrderExecution.ts`).
- Opções são instrumentos independentes, com posições líquidas compradas ou vendidas. Venda descoberta é permitida como simulação, sempre evidenciada, sem margem ou garantia simulada.
- **Cobertura informativa** (`options/optionCoverage.ts`) usa apenas recursos livres: reservas de ordens limitadas não financiam compras de opções nem contam como cobertura. Call vendida é coberta primeiro por ativo-base livre e depois por calls compradas compatíveis; put vendida, por puts compradas compatíveis e depois por caixa livre. Compatível = mesmo tipo, ativo-base e vencimento, com strike comprado ≤ vendido (call) ou ≥ vendido (put). Cada recurso é consumido uma única vez.
- Snapshots diários (`account/dailyAccountSnapshot.ts`) registram caixa, posições e patrimônio para retomada e gráficos.
- Livro de ofertas, volume e spread exibidos são sintéticos, derivados do último candle confirmado (`ui/tradingWidgetsViewModel.ts`). São informativos: nenhuma regra financeira os usa.

## Timeline como ledger persistido

Os eventos da conta (`TimelineEvent`: conta criada, ordem executada, ordem limitada criada/cancelada/preenchida/descartada, segmento gerado, playback, premissas alteradas, futuro descartado, retomada, opção exercida/expirada, checkpoint, nota etc.) formam um **ledger persistido**. Ele é a fonte para:

- **marcadores do gráfico** (`buildTimelineEventMarker` em `ui/operationalMarketViewModel.ts`), filtrados pelo ticker exibido; eventos de opções aparecem no gráfico do ativo-base;
- **foco operacional após reload/import** (`ui/operationalMarketFocus.ts`): o ticker do evento válido mais recente é restaurado uma vez por conta e por geração do projeto, priorizando `metadata.underlyingTicker`, sem sobrescrever seleções posteriores do usuário;
- **aba Histórico**: `account/timelineAnalytics.ts` faz um replay puro do ledger em centavos inteiros (preço médio, resultado realizado por evento e por instrumento, destaques). No exercício, a opção realiza só o prêmio e a entrega física entra na base do ativo-base ao strike. Metadata inválida fica fora dos agregados sem lançar erro.

Como o replay usa os preços efetivamente executados, alterar premissas depois não muda o resultado realizado.

### Linguagem visual dos marcadores

- **Forma** = classe do instrumento: triângulo (ação/ETF), losango (opção), círculo vazado (expirou sem valor), bandeira (checkpoint, cenário, retomada).
- **Preenchimento** = lado: verde compra, vermelho venda (convenção B3).
- **Aro** = tipo de opção: azul call, laranja put.
- Opção cujo contrato não pode ser resolvido degrada para marcador neutro, sem aro; nunca presumir call ou put.

As cores dos marcadores ficam como hex em `ui/chartTheme.ts` porque o ECharts desenha em canvas e não lê CSS custom properties.

## Revisões imutáveis de premissas

Cada simulação tem uma cadeia de `SimulationAssumptionRevision` (`assumptions/`) com taxa de juros livre de risco e volatilidade/tendência anual por ativo.

- A revisão inicial tem `effectiveFromDay = 0`.
- Uma mudança confirmada no dia **D** cria uma revisão válida a partir de **D + 1**. Dias confirmados nunca são recalculados.
- Mercado, opções, Risco, playback, runs salvos e retomada resolvem a revisão **pelo dia** (`resolveSimulationAssumptionRevision`), nunca pelo último registro global.
- Se houver futuro reservado, aplicar exige confirmação explícita e descarta somente o futuro da conta.
- A aplicação gera eventos `assumptions_changed` (e `future_discarded`, quando houver) ligados ao `assumptionRevisionId`.
- Projetos legados recebem exatamente uma revisão inicial determinística por simulação (`ensureInitialAssumptionRevisions`), de forma idempotente.
- `Simulation.riskFreeRate` continua como espelho para compatibilidade com a V1.

Limites técnicos do editor (contratos, não recomendações): volatilidade 0%–1000% (alerta acima de 150%), tendência −500%–500% (alerta acima de 100% em módulo), taxa −100%–500% (alerta abaixo de 0% ou acima de 100%). Rascunho inválido bloqueia; alerta não bloqueia.

## Persistência

### IndexedDB

`storage/indexedDb.ts` abre o banco `simulador-estrategias-b3` na **versão 8**, com **16 object stores**:

`simulations`, `assumptionRevisions`, `portfolios`, `runs`, `journalEntries`, `tradeTheses`, `simulatedAccounts`, `simulatedOrders`, `pendingOrders`, `timelineEvents`, `accountCheckpoints`, `marketSegments`, `marketCandles`, `dailyAccountSnapshots`, `optionContracts`, `optionQuotes`.

O upgrade cria stores e índices que faltam (`by-simulation`, `by-account`, `by-segment`, `by-status`, `by-contract`, `by-underlying`, `by-effective-day`) sem apagar dados.

### Transições

- **Persist-before-apply**: o estado React só muda depois que a gravação termina com sucesso.
- Transições normais da V2 usam `updateStoredProjectState(previous, next)`: um diff determinístico por `id` (`storage/projectStateDiff.ts`) aplicado numa única transação atômica nas 16 stores, sem `clear()`.
- `replaceStoredProjectState` substitui tudo e é usado em importações e substituições integrais, protegido contra corrida com commits incrementais.
- Depois de qualquer falha na fila de gravação, o baseline persistido é tratado como incerto: a próxima transição grava o estado completo por replace e só então volta aos diffs.
- `storage/completeReset.ts` apaga as 16 stores e a preferência do onboarding, com falha segura.

### Schema do projeto e import/export

- `storage/schema.ts` define `PROJECT_SCHEMA_VERSION = "1.8.0"` e aceita importar de `1.0.0` a `1.8.0`.
- A exportação gera um JSON versionado com todo o `ProjectState`; a importação valida a estrutura (`assertProjectExport`), normaliza (`storage/normalization.ts`) e migra sem reescrever histórico.
- Projetos antigos recebem preços iniciais normalizados e a revisão inicial de premissas.

O onboarding guiado não participa do `ProjectState`, do IndexedDB nem do export/import; só a preferência local versionada é persistida.

## Monte Carlo operacional (aba Risco)

- Projeta a **carteira confirmada completa**, com ativos correlacionados pelo fator comum de 0,65, precificação teórica das opções e ciclo até exercício/expiração com entrega física.
- Mede toque, término e recuperação nas faixas de perda de **5%, 10% e 20%** do capital inicial, percentis (P5–P95), *expected shortfall* no P5 e corredor de sobrevivência.
- Roda em Web Worker (`workers/operationalMonteCarlo.worker.ts`, protocolo em `analysis/operationalMonteCarloWorkerProtocol.ts`), em lotes com progresso e cancelamento, controlado por `ui/operationalMonteCarloController.ts` e `ui/useOperationalMonteCarlo.ts`.
- Ordens pendentes ficam fora da projeção, com aviso. Mudanças confirmadas marcam o resultado como desatualizado e disparam recálculo.
- Resultado e parâmetros **não são persistidos**.

## Guia e onboarding

- O **Guia e configurações** é carregado sob demanda (lazy). Tem busca local sem distinção de acento e caixa, tópicos com fórmulas e símbolos, links contextuais que preservam o contexto de retorno (`ui/v2GuideNavigation.ts`) e o editor de premissas da simulação.
- O **onboarding guiado** roda uma demonstração temporária em memória, com spotlight nos controles reais, e pode ser pulado ou reiniciado pelo Guia.

## Interface

- Tema escuro único, com design tokens no `:root` de `src/styles.css` e fonte mono para preços, tickers, quantidades e gregas.
- Verde = alta/lucro, vermelho = baixa/prejuízo (convenção B3); call azul, put laranja.
- Layout V2 em duas colunas: gráfico, controles e métricas na área dominante (abas Mercado, Risco e Histórico); cotação, boleta, carteira, Timeline, ordens e watchlist na coluna lateral fixa.
- `html` e `body` usam `overflow-x: clip`: no mobile, `clientWidth == scrollWidth` na página **não** prova que nada foi cortado. Meça também os descendentes de painéis largos.
