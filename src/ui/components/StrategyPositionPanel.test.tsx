import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createOptionLeg, createPortfolio, createStockLeg } from "../../domain/factories";
import type { PositionExposureViewModel } from "../positionExposureViewModel";
import type { SimplifiedWorkspaceViewModel } from "../simplifiedWorkspaceViewModel";
import { StrategyPositionPanel } from "./StrategyPositionPanel";

describe("StrategyPositionPanel", () => {
  it("frames the user-defined strategy as a simulated position with a visible operational editor", () => {
    const markup = renderStrategyPositionPanel();

    expect(markup).toContain("Posição simulada");
    expect(markup).toContain("Boleta-carteira simulada");
    expect(markup).toContain("Não envia ordens reais");
    expect(markup).toContain("Ação + call vendida");
    expect(markup).toContain('class="position-exposure-strip"');
    expect(markup).toContain('aria-label="Resumo operacional da posição"');
    expect(markup).toContain("Exposição em ativo");
    expect(markup).toContain("R$ 3.200,00");
    expect(markup).toContain("Prêmios recebidos");
    expect(markup).toContain("R$ 43,00");
    expect(markup).toContain("Impacto inicial");
    expect(markup).toContain("R$ 3.157,00");
    expect(markup).toContain("Vencimento mais próximo");
    expect(markup).toContain("Vencimento mais próximo</span><strong>30 dias");
    expect(markup).toContain("Ativo");
    expect(markup).toContain("Operação");
    expect(markup).toContain("Quantidade");
    expect(markup).toContain('<span role="columnheader">Preço usado</span>');
    expect(markup).toContain("Strike");
    expect(markup).toContain("Vencimento");
    expect(markup).toContain("Vol.");
    expect(markup).toContain('<span role="columnheader">Preço teórico</span>');
    expect(markup).not.toContain("Preço/Prêmio");
    expect(markup).not.toContain(">Teórico<");
    expect(markup).toContain("Ação");
    expect(markup).toContain("Call");
    expect(markup).toContain("Compra");
    expect(markup).toContain("Venda");
    expect(markup).toContain("R$ 32,00");
    expect(markup).toContain("R$ 0,43");
    expect(markup).toContain("34,00");
    expect(markup).toContain("30 dias");
    expect(markup).toContain("28,00%");
    expect(markup).toContain("R$ 0,41");
    expect(markup).toContain('class="position-editor-main"');
    expect(markup).toContain('aria-label="Editor operacional da posição"');
    expect(markup).not.toContain("<details");
    expect(markup).not.toContain("position-editor-details");
    expect(markup).not.toContain("Editar estratégia");
    expect(markup).toMatch(/Adicionar a..o/);
    expect(markup).toContain("Adicionar call");
    expect(markup).toContain("Adicionar put");
    expect(markup).not.toContain("Executar");
    expect(markup).not.toContain("Enviar ordem");
    expect(markup).not.toContain("Comprar agora");
    expect(markup).not.toContain("Vender agora");
    expect(markup).toContain("Boleta-carteira simulada");
    expect(markup).toContain("Não envia ordens reais");
    expect(markup).toContain("Preço usado");
    expect(markup).toContain("Preço teórico");
    expectNoRecommendationLanguage(markup);
  });
});

function renderStrategyPositionPanel() {
  const stock = {
    ...createStockLeg(),
    id: "leg-stock",
    quantity: 100,
    entryPrice: 32,
  };
  const call = {
    ...createOptionLeg("call"),
    id: "leg-call",
    side: "sell" as const,
    quantity: 100,
    entryPrice: 0.43,
    manualPriceOverride: 0.43,
    theoreticalPrice: 0.41,
    strike: 34,
    expirationDays: 30,
    volatility: 0.28,
  };
  const portfolio = createPortfolio("sim-1", "Ação + call vendida", [stock, call]);
  const positions: SimplifiedWorkspaceViewModel["positions"] = [
    {
      id: "leg-stock",
      assetLabel: "Ação",
      operationLabel: "Compra",
      quantity: 100,
      usedPrice: 32,
      usedPriceLabel: "Preço usado",
      strike: null,
      expirationDays: null,
      volatility: null,
      theoreticalPrice: null,
    },
    {
      id: "leg-call",
      assetLabel: "Call",
      operationLabel: "Venda",
      quantity: 100,
      usedPrice: 0.43,
      usedPriceLabel: "Prêmio recebido",
      strike: 34,
      expirationDays: 30,
      volatility: 0.28,
      theoreticalPrice: 0.41,
    },
  ];
  const positionExposure: PositionExposureViewModel = {
    stockExposure: 3200,
    premiumsPaid: 0,
    premiumsReceived: 43,
    netPremium: 43,
    netInitialCashImpact: 3157,
    nearestExpirationDays: 30,
    optionLegCount: 1,
  };

  return renderToStaticMarkup(
    <StrategyPositionPanel
      portfolio={portfolio}
      positions={positions}
      positionExposure={positionExposure}
      onPortfolioChange={() => undefined}
    />,
  );
}

function expectNoRecommendationLanguage(markup: string): void {
  const forbidden = [
    "compre agora",
    "venda agora",
    "recomendamos",
    "garantido",
    "sem risco",
    "lucro certo",
    "vale a pena operar",
    "enviar ordem",
    "executar ordem",
  ];

  for (const term of forbidden) {
    expect(markup.toLowerCase()).not.toContain(term);
  }
}
