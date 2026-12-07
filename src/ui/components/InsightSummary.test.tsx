import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InsightSummary } from "./InsightSummary";

describe("InsightSummary", () => {
  it("renders a short study reading without recommendation language", () => {
    const markup = renderToStaticMarkup(
      <InsightSummary
        status="promising"
        title="Promissora com atenção"
        interpretation="Gerou lucro, mas sofreu perda no caminho."
      />,
    );

    expect(markup).toContain("Leitura da simulação");
    expect(markup).toContain("Promissora com atenção");
    expect(markup).toContain("Gerou lucro, mas sofreu perda no caminho.");
    expect(markup).not.toContain("Comprar agora");
    expect(markup).not.toContain("Vender agora");
    expect(markup).not.toContain("recomendamos");
    expect(markup).not.toContain("deve operar");
  });
});
