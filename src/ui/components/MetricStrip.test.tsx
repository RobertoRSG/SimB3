import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MetricStrip } from "./MetricStrip";

describe("MetricStrip", () => {
  it("renders only the essential result metrics without recommendation language", () => {
    const markup = renderToStaticMarkup(
      <MetricStrip
        metrics={{
          totalResult: 150,
          returnPercent: 0.046875,
          maxDrawdownAmount: -200,
          maxDrawdownPercent: -0.0625,
          monthlyProjectedReturn: 0.75,
          annualProjectedReturn: 4.2,
          additionalAssets: 4,
        }}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain("Resultado");
    expect(markup).toContain("Rentabilidade");
    expect(markup).toContain("Pior queda");
    expect(markup).toContain("Projeção mensal");
    expect(markup).toContain("Projeção anual");
    expect(markup).toContain("Ativos acumulados");
    expect(markup).toContain("R$ 150,00");
    expect(markup).toContain("4,69%");
    expect(markup).not.toContain("próximas checagens");
    expect(markup).not.toContain("recomendamos");
    expect(markup).not.toContain("deve operar");
    expect(markup).toContain("return-projections-drawdown");
  });

  it("renders N/D for null percentage metrics", () => {
    const markup = renderToStaticMarkup(
      <MetricStrip
        metrics={{
          totalResult: 150,
          returnPercent: null,
          maxDrawdownAmount: -200,
          maxDrawdownPercent: null,
          monthlyProjectedReturn: null,
          annualProjectedReturn: null,
          additionalAssets: 4,
        }}
      />,
    );

    expect(markup.match(/N\/D/g)).toHaveLength(4);
  });

  it("renders accumulated assets only when additional assets are positive", () => {
    const markupWithoutAdditionalAssets = renderToStaticMarkup(
      <MetricStrip
        metrics={{
          totalResult: -50,
          returnPercent: -0.015625,
          maxDrawdownAmount: -200,
          maxDrawdownPercent: -0.0625,
          monthlyProjectedReturn: -0.2,
          annualProjectedReturn: -0.8,
          additionalAssets: 0,
        }}
      />,
    );
    const markupWithAdditionalAssets = renderToStaticMarkup(
      <MetricStrip
        metrics={{
          totalResult: 150,
          returnPercent: 0.046875,
          maxDrawdownAmount: -200,
          maxDrawdownPercent: -0.0625,
          monthlyProjectedReturn: 0.75,
          annualProjectedReturn: 4.2,
          additionalAssets: 4,
        }}
      />,
    );

    expect(markupWithoutAdditionalAssets).toContain("Ativos acumulados");
    expect(markupWithoutAdditionalAssets).toContain("<strong>N/D</strong>");
    expect(markupWithoutAdditionalAssets).not.toContain("<strong>+0</strong>");
    expect(markupWithAdditionalAssets).toContain("<strong>+4,00</strong>");
  });
});
