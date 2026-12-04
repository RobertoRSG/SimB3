import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdvancedDrawer } from "./AdvancedDrawer";

describe("AdvancedDrawer", () => {
  it("keeps advanced simulation content collapsed under demand-driven sections", () => {
    const markup = renderToStaticMarkup(
      <AdvancedDrawer
        strategy={<p>Carteira completa simulada</p>}
        scenario={<p>Parametros completos do cenario sintetico</p>}
        thesis={<p>Tese e validacao tecnica</p>}
        details={<p>Payoff, comparacao, historico e diario</p>}
      />,
    );

    expect(markup).toContain("<details");
    expect(markup).toContain("<summary");
    expect(markup).toContain("Avancado");
    expect(markup).toContain("Posicao completa");
    expect(markup).toContain("Cenario completo");
    expect(markup).toContain("Tese e validacao");
    expect(markup).toContain("Detalhes tecnicos");
    expect(markup).toContain("Carteira completa simulada");
    expect(markup).toContain("Parametros completos do cenario sintetico");
    expect(markup).toContain("Tese e validacao tecnica");
    expect(markup).toContain("Payoff, comparacao, historico e diario");
    expect(markup).not.toContain("<details open");
    expect(markup).not.toContain("Executar");
    expect(markup).not.toContain("Enviar ordem");
    expect(markup).not.toContain("recomendamos");
    expect(markup).not.toContain("deve operar");
  });
});
