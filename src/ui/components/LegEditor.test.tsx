import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createOptionLeg, createPortfolio, createStockLeg } from "../../domain/factories";
import { LegEditor } from "./LegEditor";

describe("LegEditor", () => {
  it("uses clear portfolio column labels for prices and option model values", () => {
    const call = {
      ...createOptionLeg("call"),
      side: "sell" as const,
      entryPrice: 0.43,
      manualPriceOverride: 0.43,
      theoreticalPrice: 0.41,
    };
    const portfolio = createPortfolio("sim-1", "Carteira teste", [createStockLeg(), call]);

    const markup = renderToStaticMarkup(
      <LegEditor portfolio={portfolio} onChange={() => undefined} />,
    );

    expect(markup).toContain("Operação");
    expect(markup).toContain("Quantidade");
    expect(markup).toContain("Preço utilizado / Prêmio");
    expect(markup).toContain("Strike");
    expect(markup).toContain("Dias até venc.");
    expect(markup).toContain("Volatilidade");
    expect(markup).toContain("Preço teórico");
    expect(markup).toContain("Preço teórico não se aplica a ações ou ETFs.");
    expect(markup).toContain("Preço teórico recalculado para esta opção.");
  });
});
