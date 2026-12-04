# Como Contribuir com o SimB3

Obrigado pelo interesse em contribuir com o **SimB3**. Este é um projeto pessoal de aprendizado, gratuito e de código aberto, e contribuições de pessoas iniciantes ou experientes são bem-vindas.

## Expectativa de manutenção

O SimB3 é mantido no tempo livre, sem equipe dedicada e sem prazo de resposta ou garantia de atendimento (SLA). Issues e Pull Requests serão analisados conforme disponibilidade.

## Rodando o projeto localmente

### Pré-requisitos

- **Node.js 22 ou superior**
- **npm** (acompanha o Node.js)

### Passos

1. Faça um fork do repositório e clone o seu fork.
2. Crie uma branch a partir da `main`:

   ```bash
   git checkout main
   git pull origin main
   git checkout -b minha-contribuicao
   ```

3. Instale as dependências:

   ```bash
   npm ci
   ```

4. Inicie o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

5. Execute os testes e o build de produção para validar o ambiente:

   ```bash
   npm test -- --run
   npm run build
   ```

### Stack principal

- React 19, Vite e TypeScript
- Vitest (testes)
- ECharts (gráficos)
- IndexedDB (persistência local no navegador)

## Regras de arquitetura e escopo

Para manter o código organizado, previsível e fiel ao propósito educacional do projeto, siga estas diretrizes:

- **Separação de responsabilidades:** mantenha separadas as camadas de domínio, precificação (`pricing`), simulação, persistência (`storage`) e interface (`UI`).
- **Regras financeiras fora da UI:** cálculos financeiros, precificação (Black-Scholes europeu, convenção de 365 dias) e regras de simulação não devem ficar dentro de componentes React e devem estar cobertos por testes automatizados.
- **Dados sempre sintéticos:** preços, candles, cotações e ordens devem permanecer sintéticos e teóricos.
- **Sem integração com mercado real:** nunca integre corretoras, APIs de envio de ordens reais ou coleta de dados do usuário.
- **Sem recomendação de investimento:** textos, rótulos e funcionalidades não devem sugerir ou recomendar operações reais.

## Antes de abrir um Pull Request

Execute localmente e confirme que tudo passou sem erros:

```bash
npm test -- --run
npm run build
git diff --check
```

Ao abrir o Pull Request:

- Crie a branch a partir da `main`.
- Mantenha o PR pequeno e focado em uma única mudança ou correção.
- Descreva claramente o problema, o que mudou e como você testou.
- Preencha o checklist do template de Pull Request.

Se tiver dúvida antes de começar uma mudança maior, abra uma issue de sugestão para alinharmos a ideia primeiro.
