# SimB3

**Aprenda opções na prática, sem arriscar dinheiro.** Um simulador gratuito e de código aberto de estratégias com ações, ETFs, calls e puts do mercado brasileiro, com mercado e preços 100% sintéticos.

[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
[![CI](https://github.com/RobertoRSG/SimB3/actions/workflows/ci.yml/badge.svg)](https://github.com/RobertoRSG/SimB3/actions/workflows/ci.yml)
[![Usar agora](https://img.shields.io/badge/usar%20agora-no%20navegador-8b93f8.svg)](https://robertorsg.github.io/SimB3/)

![SimB3 em uso](docs/images/simb3-hero.png)

![Demonstração: criar a carteira, comprar PETR4, reproduzir 30 dias de mercado sintético e ver o payoff](docs/images/simb3-demo.gif)

## Usar agora

**[Abrir o SimB3 no navegador →](https://robertorsg.github.io/SimB3/)**

Não precisa instalar nada nem criar conta. Se preferir ter um ícone no computador ou no celular, o SimB3 pode ser **instalado como app**: no Chrome ou no Edge, use o botão **Instalar** na barra de endereço; no iPhone, toque em **Compartilhar → Adicionar à Tela de Início**. Depois de aberto uma vez, ele funciona offline.

## O que dá para fazer

- **Montar uma carteira fictícia** com capital inicial à sua escolha e oito ativos sintéticos inspirados em papéis conhecidos (PETR4, VALE3, ITUB4, BBDC4, BOVA11, SMAL11, IVVB11 e HASH11).
- **Avançar o mercado no seu ritmo**: gerar segmentos de dias, reproduzir candle a candle em `1x` a `10x` ou ir direto ao fim, sem conhecer o futuro antes da hora.
- **Operar como num home broker**: boleta de compra e venda, ordens a mercado e limitadas, e uma grade de opções (calls e puts) com strikes, vencimentos, prêmios, delta e theta calculados por Black-Scholes.
- **Ver o payoff da estratégia** das posições abertas, com pontos de equilíbrio e ganho/perda máximos identificáveis.
- **Analisar o risco** com simulações de Monte Carlo sobre a carteira atual.
- **Rever o que aconteceu** na aba Histórico: destaques, resumo por instrumento e a cronologia diária de todas as operações.
- **Ajustar as premissas de cada simulação** (taxa de juros, volatilidade e tendência) sem reescrever o passado: uma mudança vale a partir do dia seguinte.
- **Aprender pelo caminho**: um tour guiado na primeira visita e uma central **Guia e configurações** que explica cada cálculo, com busca.
- **Guardar e compartilhar estudos** exportando e importando a simulação em JSON.

## Para quem é

- Estudantes e iniciantes que querem entender opções sem colocar dinheiro real.
- Quem já opera e quer testar uma ideia de estratégia num ambiente controlado.
- Professores e educadores que precisam de uma ferramenta gratuita para aulas sobre mercado de capitais.
- Curiosos sobre como precificação de opções e simulação de mercado funcionam por dentro.

## Privacidade

O SimB3 roda inteiro no seu navegador. Não há servidor, cadastro, login ou rastreamento: as suas simulações ficam salvas só no seu dispositivo (IndexedDB) e nunca são enviadas para lugar nenhum.

Como os dados vivem no navegador, limpar os dados do site apaga as simulações. **Use a exportação em JSON para guardar backups** dos estudos que quiser manter.

## Aviso importante

O SimB3 é uma ferramenta **educacional**. Preços, candles, ordens e resultados são **sintéticos e teóricos**; os tickers servem apenas de exemplo. Nada aqui é recomendação de investimento, e o projeto não tem vínculo com a B3 S.A. ou com corretoras. Leia o [aviso legal completo](DISCLAIMER.md).

## Rodar localmente

Para quem é técnico ou quer contribuir. Requisitos: [Node.js](https://nodejs.org/) 22 ou superior e [Git](https://git-scm.com/).

```bash
git clone https://github.com/RobertoRSG/SimB3.git
cd SimB3
npm ci
npm run dev
```

Outros comandos úteis:

```bash
npm test -- --run   # suíte de testes (Vitest)
npm run build       # checagem de tipos e build de produção
```

## Como funciona por dentro

O SimB3 é uma aplicação React + TypeScript + Vite, sem backend. O mercado é gerado por um modelo sintético em que os ativos se movem de forma correlacionada; as opções são precificadas por **Black-Scholes europeu**, com a convenção de 365 dias. Todas as operações ficam registradas numa Timeline persistida, da qual derivam o gráfico, o Histórico e a retomada depois de recarregar a página. As simulações de Monte Carlo rodam num Web Worker para não travar a interface, e tudo é salvo localmente em IndexedDB.

Para entender a arquitetura, veja [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Para o comportamento detalhado de cada tela e cálculo, veja o [MANUAL.md](MANUAL.md).

## Contribuindo

Issues e pull requests são bem-vindos. Antes de começar, leia o [guia de contribuição](CONTRIBUTING.md). Para relatar uma falha de segurança, siga a [política de segurança](SECURITY.md) em vez de abrir uma issue pública.

O SimB3 é mantido no tempo livre, então não há prazo de resposta, mas toda contribuição será lida com atenção.

## História do projeto

O SimB3 nasceu como um projeto pessoal de aprendizado: uma forma de estudar opções, precificação e simulação de mercado construindo uma ferramenta de verdade, com apoio intenso de agentes de IA no desenvolvimento. Depois de um bom tempo de evolução, virou um projeto aberto e gratuito para quem quiser aprender do mesmo jeito.

## Licença

Distribuído sob a [licença MIT](LICENSE).

---

## In English

**SimB3** is a free, open-source, browser-based simulator for learning options strategies on the Brazilian stock market (B3). Build a paper portfolio, advance a fully synthetic market day by day, trade stocks, ETFs, calls and puts (priced with European Black-Scholes), and inspect payoff, Monte Carlo risk and a full trade history. Everything runs locally in your browser, with no account and no data collection. The interface is in Brazilian Portuguese. [Try it online](https://robertorsg.github.io/SimB3/) · MIT licensed · Educational use only, not investment advice.
