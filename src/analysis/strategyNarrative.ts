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
    "Analise sintetica: nao considera custos, impostos, liquidez, dividendos ou dados reais de mercado.",
  ];

  if (expirationSummary.soldOptionCount > 0) {
    warnings.push("Venda de opcao detectada: pode haver obrigacao teorica no vencimento.");
  }

  if (soldCalls.length > 0) {
    warnings.push("Ganho pode ficar limitado acima do strike da call vendida.");
  }

  if (hasStockBuy && soldCalls.length > 0) {
    return {
      summary:
        "Esta estrategia combina ativo comprado com opcao vendida: pode reduzir parte da perda pelo premio, mas limita ganhos acima do strike.",
      warnings,
      suggestedAppActions: [
        "Compare esta carteira com uma compra simples de acao.",
        "Teste um cenario de alta forte para observar o limite de ganho.",
        "Salve a execucao no historico se quiser comparar depois.",
      ],
    };
  }

  if (hasStockBuy && boughtPuts.length > 0) {
    return {
      summary:
        "Esta estrategia combina ativo comprado com put comprada: busca manter exposicao de alta com protecao teorica em queda.",
      warnings,
      suggestedAppActions: [
        "Compare esta carteira com uma compra simples de acao.",
        "Teste um cenario de queda brusca.",
        "Observe o custo do premio na aba de payoff.",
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
        "Teste cenarios de alta e queda.",
        "Use uma carteira duplicada para experimentar opcoes.",
      ],
    };
  }

  return {
    summary:
      "Esta carteira usa derivativos ou posicoes vendidas; analise payoff, vencimento e obrigacoes teoricas com atencao.",
    warnings,
    suggestedAppActions: [
      "Revise strikes e vencimentos das opcoes.",
      "Teste cenarios extremos.",
      "Compare com uma carteira mais simples.",
    ],
  };
}
