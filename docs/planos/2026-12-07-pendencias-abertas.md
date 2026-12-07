# Plano: pendências abertas de dezembro de 2026

Mudança direta de manutenção, sem spec: o SimB3 não segue o padrão de specs. As tarefas correspondem às issues e PRs abertos no GitHub, que são o acompanhamento público do projeto. Divulgação (Fase 7 do plano de abertura) e landing page (Fase 6) ficam fora: não são correções, e a landing consome créditos do Lovable com decisões de conteúdo do mantenedor.

Agentes consultados: 2026-12-07 11:44 via `orchestrator_capabilities`. Catálogo de recursos: ausente, evidência desconhecida. Evidência local (plano de abertura de 2026-12-03): Claude e Antigravity `claude-sonnet-5-5` executaram bem mudanças de UI; OpenCode Go executou bem configuração de build. Cota: desconhecida.

## Abordagem

Duas fases curtas. A Fase 1 limpa as atualizações automáticas de dependências e corrige o gráfico, em paralelo, porque não compartilham arquivos. A Fase 2 faz a troca de versão do Vitest, que mexe no `package.json` e no lockfile e por isso só começa depois que as atualizações da Fase 1 entrarem na `main`, e grava o GIF de demonstração já com o gráfico corrigido.

## Decisões técnicas

- Cada tarefa vira um PR próprio na `main`, com CI verde (Node 22 e 24) antes do merge.
- Agentes delegados trabalham na pasta do SimB3, cada um num branch próprio (o T3 Code não permite worktree de outro projeto a partir desta conversa); a sessão principal usa uma worktree separada para não disputar a pasta. A sessão principal revisa o diff, roda testes e build e faz o merge.
- Dependabot: aceitar os PRs pequenos (#1, #2, #9). Quando um merge deixar outro desatualizado, pedir rebase ao Dependabot em vez de editar o branch dele.
- Vitest 5: manter o teste de contrato de dependências, atualizado para a nova versão. Se a migração exigir mudanças amplas na suíte, fechar o #3 com explicação em vez de forçar.
- GIF: gravado com Playwright sobre o build local, até ~30 s e abaixo de 5 MB.

## Riscos

| Risco | Impacto | Como mitigar |
|---|---|---|
| Vitest 5 muda comportamento de mocks, ambiente ou config | Médio | Rodar a suíte inteira duas vezes; ler as notas de migração; reverter se exigir reescrita ampla |
| Correção do gráfico desalinha outros painéis (Ativo, Patrimônio) | Baixo | Teste do builder de opções do ECharts e conferência no navegador em desktop e celular |
| Merge de um PR do Dependabot deixa o outro em conflito | Baixo | Rebase pelo Dependabot e novo CI antes do merge |

## Convenções afetadas

- Testes: versão do Vitest passa a ser 5.x (contrato em `src/tests/dependencies.security-contract.test.ts`).

## Dúvidas em aberto

Nenhuma.

## Tarefas

### Fase 1: dependências e gráfico

- [x] **1. Aceitar as atualizações pequenas do Dependabot** · PRs #1, #2, #9
  - Agente: Claude (sessão principal) · reserva: nenhuma razoável — é operação de merge no repositório, não implementação
  - Motivo: só revisão, CI e merge · evidência: testada em implementação (PRs #28–#30, #7 e #10)
  - Pronto quando: #1, #2 e #9 integrados com CI verde; `main` com testes e build passando
  - Verificar: `gh pr checks <n>`; `npm test -- --run`; `npm run build`
  - Arquivos: `package.json`, `package-lock.json`, `.github/workflows/ci.yml`
- [x] **2. Corrigir a sobreposição do rótulo "Conta" no gráfico** · issue #4
  - Agente: Claude `claude-sonnet-5-5` (effort high), worktree · reserva: Codex `gpt-6.2-sol` (reasoningEffort high)
  - Executado por: Claude `claude-sonnet-5-5`, na pasta do SimB3 em branch próprio (worktree indisponível entre projetos) · PR #11
  - Motivo: correção de UI com ECharts e teste de builder · evidência: testada em implementação (renomeação de UI, 2026-12-03, Antigravity)
  - Pronto quando: teste que falha antes e passa depois cobre a posição do nome do eixo do painel "Conta"; nenhum rótulo se sobrepõe em 1440 px e 390 px; console limpo
  - Verificar: `npx vitest --run src/ui/components/OperationalMarketChart.test.tsx`
  - Arquivos: `src/ui/components/OperationalMarketChart.tsx`, `src/ui/components/OperationalMarketChart.test.tsx`

**Verificação da Fase 1:** `npm test -- --run` passa, `npm run build` limpo, `git diff --check` limpo, revisão de código feita, gráfico conferido no navegador (desktop e celular).

### Fase 2: Vitest 5 e demonstração

- [x] **3. Atualizar o Vitest para a versão 5** · PR #3
  - Agente: Codex `gpt-6.2-sol` (reasoningEffort high), worktree · reserva: Claude `claude-sonnet-5-5`
  - Executado por: Codex `gpt-6.2-sol`, na pasta do SimB3 em branch próprio · PR #12 (substituiu o #3)
  - Motivo: migração de ferramenta com leitura de changelog e ajustes de config · evidência: não testada
  - Pronto quando: `vitest` 5.x no `package.json` e no lockfile; contrato de dependências atualizado; suíte inteira passa duas vezes seguidas; `npm audit` sem vulnerabilidades moderadas ou maiores
  - Verificar: `npm test -- --run`; `npm audit --audit-level=moderate`
  - Arquivos: `package.json`, `package-lock.json`, `vitest.config.ts`, `src/tests/dependencies.security-contract.test.ts`
- [x] **4. Gravar o GIF de demonstração** · issue #6
  - Agente: Claude (sessão principal) · reserva: Claude `claude-sonnet-5-5`
  - Motivo: os scripts Playwright de captura já existem nesta sessão · evidência: testada (captura da imagem principal do README)
  - Pronto quando: `docs/images/simb3-demo.gif` com até ~30 s e menos de 5 MB mostrando criar carteira, comprar, avançar dias e ver o payoff; README usa o GIF no lugar do TODO
  - Verificar: abrir o GIF; `git diff --check`
  - Arquivos: `docs/images/simb3-demo.gif`, `README.md`, este plano

**Verificação da Fase 2:** `npm test -- --run` passa duas vezes, `npm run build` limpo, `npm audit --audit-level=moderate` zero, revisão de código feita.

## Entrega para teste humano

1. Abrir https://robertorsg.github.io/SimB3/, criar a carteira, clicar em **Gerar segmento** e depois em **Final** → no gráfico, os rótulos "Ativo", "Conta" e "Dia" ficam legíveis, sem texto encavalado nos números do eixo (issue #4).
2. Repetir no celular → mesmo resultado, sem nada cortado.
3. Abrir o README no GitHub → o GIF de demonstração aparece logo abaixo da imagem principal e mostra o fluxo completo (issue #6).
4. Abrir a lista de PRs do repositório → nenhum PR do Dependabot pendente (#1, #2, #3 e #9 resolvidos).

## Registro

- 2026-12-07: plano criado.
- 2026-12-07: Fase 1 concluída. Dependabot #9, #1 e #2 integrados (o #2 foi refeito pelo Dependabot depois de conflito no lockfile com o #1). Issue #4 corrigida no PR #11: "Ativo" e "Conta" passam a ficar acima dos eixos, e os dias aparecem só sob o painel inferior. Verificação: 1.597 testes, build limpo, `npm audit` zero, capturas antes/depois em 1440 e 390 px.
- 2026-12-07: Fase 2 concluída. Vitest 5.1.2 no PR #12 (só versão e contrato; sem mudança de config). #3 fechado como substituído. GIF de 26 s e 4,1 MB gravado com Playwright e convertido com ffmpeg (640 px, 6 fps, 64 cores). Verificação: duas rodadas com 1.597 testes, build limpo, `npm audit` zero.
- 2026-12-07: PR #8 (NginxL), também para a issue #4, fechado com agradecimento: o #11 já tinha resolvido. Eixos numéricos dos gráficos passam a usar o formato pt-BR ("60.000" em vez de "60,000") via `CHART_VALUE_AXIS_DEFAULTS`, no PR seguinte. Verificação: 1.599 testes, build limpo, gráfico conferido em 1440 e 390 px sem erros no console.
