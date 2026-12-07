import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdvancedDrawer } from "./AdvancedDrawer";

describe("AdvancedDrawer", () => {
  it("keeps advanced simulation content collapsed under demand-driven sections", () => {
    const markup = renderToStaticMarkup(
      <AdvancedDrawer
        strategy={<p>Carteira completa simulada</p>}
        scenario={<p>Parametros completos do cenário sintético</p>}
        thesis={<p>Tese e validação técnica</p>}
        details={<p>Payoff, comparação, histórico e diário</p>}
      />,
    );

    expect(markup).toContain("<details");
    expect(markup).toContain("<summary");
    expect(markup).toContain("Avançado");
    expect(markup).toContain("Posição completa");
    expect(markup).toContain("Cenário completo");
    expect(markup).toContain("Tese e validação");
    expect(markup).toContain("Detalhes técnicos");
    expect(markup).toContain("Carteira completa simulada");
    expect(markup).toContain("Parametros completos do cenário sintético");
    expect(markup).toContain("Tese e validação técnica");
    expect(markup).toContain("Payoff, comparação, histórico e diário");
    expect(markup).not.toContain("<details open");
    expect(markup).not.toContain("Executar");
    expect(markup).not.toContain("Enviar ordem");
    expect(markup).not.toContain("recomendamos");
    expect(markup).not.toContain("deve operar");
  });
});
