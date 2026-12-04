# Política de Segurança

## Como reportar uma vulnerabilidade

Se você identificar uma possível vulnerabilidade de segurança no **SimB3**, **não abra uma issue pública**.

Utilize o recurso privado do GitHub no próprio repositório:

1. Acesse a aba **Security** do repositório.
2. Clique em **Report a vulnerability** (GitHub Private Vulnerability Reporting).
3. Descreva o problema com o máximo de detalhes úteis para reprodução (passos, ambiente e impacto observado).

## Escopo

O SimB3 é uma aplicação web estática executada integralmente no navegador:

- Não possui servidor próprio de aplicação nem banco de dados remoto.
- Não possui cadastro, autenticação ou coleta de dados pessoais.
- Todos os dados de simulação permanecem localmente no navegador do usuário (IndexedDB).

Relatos relevantes incluem, por exemplo, vulnerabilidades em código do cliente (como XSS na importação de dados ou renderização), problemas de segurança nas dependências de produção ou falhas na configuração de headers/CSP de publicação.

## Prazo de resposta

Este é um projeto pessoal mantido no tempo livre. Não há promessa de prazo de resposta ou SLA, mas todo relato válido será avaliado assim que possível.
