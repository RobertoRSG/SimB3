import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AccountOnboarding } from "./AccountOnboarding";
import { ASSET_CATALOG } from "../../catalog/assetCatalog";
import { buildCatalogInitialAssetPrices } from "../../catalog/initialAssetPrices";

describe("AccountOnboarding", () => {
  it("renders capital input and start action", () => {
    const markup = renderToStaticMarkup(
      <AccountOnboarding
        initialCapital="50000"
        assets={ASSET_CATALOG}
        selectedTicker="PETR4"
        initialAssetPriceInputs={Object.fromEntries(
          Object.entries(buildCatalogInitialAssetPrices()).map(([ticker, price]) => [
            ticker,
            String(price),
          ]),
        )}
        onInitialCapitalChange={() => {}}
        onTickerChange={() => {}}
        onInitialAssetPriceChange={() => {}}
        onRestoreReferencePrice={() => {}}
        onStart={() => {}}
        onOpenGuideTopic={() => {}}
      />,
    );

    expect(markup).toContain("Quanto voce quer simular?");
    expect(markup).toContain("Capital inicial");
    expect(markup).toContain("Preço inicial de cada ativo");
    expect(markup).toContain('aria-label="Ativo para configurar"');
    expect(markup).toContain('<option value="PETR4" selected="">PETR4</option>');
    expect(markup).toContain('aria-label="Preço inicial de PETR4"');
    expect(markup).toContain('value="42.7"');
    expect(markup).toContain("Referência de fechamento: 27/08/2026");
    expect(markup).toContain("Restaurar referência de PETR4");
    expect(markup).toContain("VALE3");
    expect(markup).toContain("R$ 79,11");
    expect(markup).toContain("Iniciar carteira simulada");
    expect(markup).toContain(">Guia e configuracoes<");
    expect(markup).toContain("synthetic-market");
  });
});
