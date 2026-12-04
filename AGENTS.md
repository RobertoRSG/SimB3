# AGENTS.md

Instruções para agentes de código e pessoas que contribuem com o **SimB3**.

## O projeto

O SimB3 é um simulador web de estratégias com ações, ETFs, calls e puts inspirado na B3. Roda inteiro no navegador (React + TypeScript + Vite), sem backend, e guarda os dados localmente em IndexedDB. Serve para estudar operações com capital fictício, mercado sintético, payoff, precificação teórica e análise de risco.

Tudo é **sintético e teórico**: não há corretora, ordens reais, feed de cotações ao vivo, login, multiusuário nem recomendação de investimento.

- Comportamento para o usuário: [`MANUAL.md`](MANUAL.md)
- Arquitetura, modelos e persistência: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Estado e próximos passos: [`roadmap.md`](roadmap.md)

## Comandos

Requer Node.js 22 ou superior.

```bash
npm ci               # instala dependências exatas do lockfile
npm run dev          # servidor local do Vite
npm test -- --run    # suíte completa (Vitest)
npm run build        # checagem de tipos (tsc) + build de produção
git diff --check     # espaços em branco e marcadores de conflito
```

A V1 legada fica oculta por padrão; para exibi-la localmente, use `VITE_ENABLE_LEGACY_V1=true`.

## Estrutura

O código fica em `src/`, separado em camadas (`domain`, `pricing`, `simulation`, `account`, `options`, `assumptions`, `catalog`, `analysis`, `workers`, `storage`, `guide`, `onboarding`, `ui` e outras). O mapa completo está em [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Testes unitários ficam ao lado do módulo (`*.test.ts[x]`); testes de integração e contrato, em `src/tests/`.

## Regras de domínio

- Preços, cenários, livro de ofertas e cotações de opções são sintéticos. Tickers reais são só rótulos de ativos sintéticos. A interface deve deixar claro que os valores são teóricos.
- Não introduzir corretora, envio de ordens reais, feed ao vivo ou recomendação de investimento.
- Opções usam **Black-Scholes europeu** com tempo = `dias restantes / 365`. Os ativos se correlacionam por um fator comum de `0.65`. Não mudar essas convenções sem decisão documentada.
- **Histórico confirmado e futuro reservado são estados distintos.** O futuro oculto nunca altera conta, ordens ou opções antes de ser revelado.
- **A Timeline é o ledger persistido** dos eventos da conta. Marcadores do gráfico, foco operacional após reload/import e a aba Histórico derivam dela. Mantenha o filtro de marcadores por ticker: um evento nunca aparece no gráfico de outro ativo (opções aparecem no gráfico do ativo-base).
- Revisões de premissas são imutáveis: uma mudança confirmada no dia `D` vale a partir de `D + 1`, e dias confirmados nunca são recalculados. Tudo resolve a revisão pelo dia.
- Reservas de ordens limitadas não financiam compras de opções nem contam como cobertura.
- Venda descoberta de opções é permitida como simulação, mas deve ficar sempre evidenciada; não há margem nem garantia simulada.
- Livro de ofertas, volume e spread são apenas informativos; nenhuma regra financeira pode usá-los.
- **Não alterar o schema do projeto, a versão do IndexedDB, as stores ou as regras financeiras sem uma decisão documentada** (em issue ou PR) e sem migração. Projetos exportados em versões antigas precisam continuar importáveis.
- Toda gravação segue *persist-before-apply*: o estado React só muda depois que o IndexedDB confirma a gravação.

## Regras de código

- Preserve a separação entre domínio, pricing, simulação, storage e UI.
- Regras financeiras e de simulação ficam em módulos TypeScript puros, fora de componentes React, e são testadas isoladamente. Componentes recebem dados prontos de view models (`src/ui/*ViewModel.ts`).
- Valores monetários em replay e agregados são calculados em centavos inteiros sempre que possível.
- Mudanças em regras financeiras ou persistência começam por um teste que falha.
- Evite refatorações amplas fora do escopo da tarefa e não reverta alterações alheias sem pedido explícito.
- Não remova os motores e o schema da V1: a importação e a migração legadas dependem deles.

## Interface

- Tema escuro único. Use os design tokens do `:root` de `src/styles.css` (nada de cores hex soltas no CSS) e a fonte mono (`--font-mono`) para preços, tickers, quantidades e gregas.
- Verde = alta/lucro e vermelho = baixa/prejuízo (convenção B3, nunca invertida); call azul (`--opt-call`), put laranja (`--opt-put`). Cores dos gráficos ECharts vêm de `src/ui/chartTheme.ts`.
- Sem emojis, bibliotecas de ícones ou gradientes decorativos.
- **Linguagem visual dos marcadores do gráfico:** a forma indica a classe do instrumento (triângulo = ação/ETF, losango = opção, círculo vazado = expirou sem valor, bandeira = checkpoint/cenário/retomada); o preenchimento indica o lado (verde = compra, vermelho = venda); o aro indica o tipo da opção (azul = call, laranja = put). Se o contrato não puder ser resolvido, use um marcador neutro sem aro, nunca presuma call ou put.
- Proximidade contextual: o que é necessário para uma tarefa fica junto (gráfico, dia, preços, resultado, controles, carteira, eventos). Prefira painéis fixos (sticky), rolagem interna, abas e seções recolhíveis a páginas longas.
- Componentes com larguras mínimas rígidas devem ser validados no container real onde são montados.
- **Overflow no mobile:** `html` e `body` usam `overflow-x: clip`, então `clientWidth == scrollWidth` na página não prova que nada foi cortado. Meça também os descendentes de painéis largos.

## Verificação

Antes de considerar uma mudança pronta:

1. `npm test -- --run`, `npm run build` e `git diff --check` passam.
2. Mudanças de UI foram conferidas no navegador, em desktop e mobile, sem overflow e com o console limpo.
3. Mudanças de persistência foram validadas em: salvar, recarregar a página, exportar/importar JSON e ausência de registros inesperados no IndexedDB.

## Fluxo de contribuição

1. Crie uma branch a partir da `main` atualizada. Não desenvolva direto na `main`.
2. Em trabalhos longos, traga a `main` para a branch com frequência.
3. Abra um pull request com descrição do que mudou e de como foi verificado.
4. O CI roda testes e build em cada PR e em push na `main`; só faça merge com o CI verde.
5. Quando uma mudança alterar o comportamento ou a arquitetura, atualize `MANUAL.md`, `docs/ARCHITECTURE.md` e `roadmap.md` conforme o caso.
