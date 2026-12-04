# Roadmap

O SimB3 é mantido no tempo livre, sem prazos nem compromisso de datas. Prioridades podem mudar conforme o uso e o retorno da comunidade.

## O que o app já faz

- **Conta simulada:** capital fictício, caixa, posições, patrimônio, resultado e alocação, com preços iniciais editáveis por simulação.
- **Mercado sintético contínuo:** oito ativos sintéticos correlacionados, candles OHLC diários, futuro reservado oculto, reprodução em 1x/2x/5x/10x, avanço dia a dia, ir ao final e retomar a partir de qualquer dia confirmado.
- **Ordens:** compra e venda a mercado; ordens limitadas com reserva de caixa ou quantidade, execução por candle (toque e gap), cancelamento e pausa automática no preenchimento.
- **Opções:** cadeia automática de calls e puts com preço de mercado sintético, preço teórico (Black-Scholes europeu), Delta e Theta; posições compradas e vendidas, cobertura informativa, reprecificação diária e exercício/expiração automáticos com entrega física.
- **Gráficos:** candles com marcadores de operações filtrados por ativo, linhas de strike e vencimento, patrimônio, resultado e payoff da estratégia.
- **Timeline e Histórico:** registro de todos os eventos da conta, com destaques, resumo por instrumento e cronologia diária derivados do ledger.
- **Risco:** Monte Carlo da carteira completa em Web Worker, com faixas de perda de 5%/10%/20%, percentis, *expected shortfall* e corredor de sobrevivência.
- **Guia e configurações:** base de conhecimento pesquisável com fórmulas e edição de taxa de juros, volatilidade e tendência por simulação, com vigência a partir do dia seguinte.
- **Onboarding guiado:** demonstração interativa e temporária na primeira visita.
- **Dados locais:** persistência em IndexedDB, exportação/importação de projetos em JSON versionado e reset completo.
- **V1 legada (opcional):** workbench de estratégias por pernas, cenários, simulação temporal, diário e Monte Carlo simples, habilitada no build por flag.

## Próximos passos do open source

- [ ] Publicar o app no **GitHub Pages**, usável direto no navegador.
- [ ] Tornar o app instalável como **PWA**, funcionando offline, com armazenamento persistente.
- [ ] Abrir o **repositório público** com licença MIT, README, aviso legal e guias de contribuição e segurança.
- [ ] Testar a experiência completa em desktop e celular e produzir capturas de tela e um GIF curto.
- [ ] Criar uma **landing page** do projeto.
- [ ] Divulgar o projeto em comunidades de desenvolvimento e de mercado financeiro.

## Ideias futuras

Sem escopo nem data definidos; cada uma só ganha escopo quando fizer sentido para o estado real do app.

- **Histórico de prêmios de opções:** acompanhar a evolução do preço das opções ao longo da simulação.

Sugestões são bem-vindas em issues. Funcionalidades que dependam de dados reais de mercado, de corretoras ou que recomendem investimentos estão fora do escopo do projeto.
