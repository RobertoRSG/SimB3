import type { Portfolio } from "../domain/types";
import type { StrategyExpirationSummary } from "./analysisTypes";

export interface StrategyNarrativeInput {
  portfolio: Portfolio;
  expirationSummary: StrategyExpirationSummary;
}

export interface StrategyNarrative {
  summary: string;
  warnings: string[];
  suggestedAppActions: string[];
}

export function buildStrategyNarrative({
  portfolio,
  expirationSummary,
}: StrategyNarrativeInput): StrategyNarrative {
  const hasStockBuy = portfolio.legs.some(
    (leg) => (leg.assetClass === "stock" || leg.assetClass === "etf") && leg.side === "buy",
  );
  const soldCalls = portfolio.legs.filter(
    (leg) => leg.assetClass === "call" && leg.side === "sell",
  );
  const boughtPuts = portfolio.legs.filter(
    (leg) => leg.assetClass === "put" && leg.side === "buy",
  );
  const warnings = [
    "Análise sintética: não considera custos, impostos, liquidez, dividendos ou dados reais de mercado.",
  ];

  if (expirationSummary.soldOptionCount > 0) {
    warnings.push("Venda de opção detectada: pode haver obrigação teórica no vencimento.");
  }

  if (soldCalls.length > 0) {
    warnings.push("Ganho pode ficar limitado acima do strike da call vendida.");
  }

  if (hasStockBuy && soldCalls.length > 0) {
    return {
      summary:
        "Esta estratégia combina ativo comprado com opção vendida: pode reduzir parte da perda pelo prêmio, mas limita ganhos acima do strike.",
      warnings,
      suggestedAppActions: [
        "Compare esta carteira com uma compra simples de ação.",
        "Teste um cenário de alta forte para observar o limite de ganho.",
        "Salve a execução no histórico se quiser comparar depois.",
      ],
    };
  }

  if (hasStockBuy && boughtPuts.length > 0) {
    return {
      summary:
        "Esta estratégia combina ativo comprado com put comprada: busca manter exposição de alta com proteção teórica em queda.",
      warnings,
      suggestedAppActions: [
        "Compare esta carteira com uma compra simples de ação.",
        "Teste um cenário de queda brusca.",
        "Observe o custo do prêmio na aba de payoff.",
      ],
    };
  }

  if (hasStockBuy) {
    return {
      summary:
        "Esta carteira acompanha diretamente o movimento do ativo: tende a ganhar com alta e perder com queda.",
      warnings,
      suggestedAppActions: [
        "Compare esta carteira com uma estrutura protegida.",
        "Teste cenários de alta e queda.",
        "Use uma carteira duplicada para experimentar opções.",
      ],
    };
  }

  return {
    summary:
      "Esta carteira usa derivativos ou posições vendidas; analise payoff, vencimento e obrigações teóricas com atenção.",
    warnings,
    suggestedAppActions: [
      "Revise strikes e vencimentos das opções.",
      "Teste cenários extremos.",
      "Compare com uma carteira mais simples.",
    ],
  };
}
