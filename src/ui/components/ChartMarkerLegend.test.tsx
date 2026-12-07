import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OperationalMarkerViewModel } from "../operationalMarketViewModel";
import { ChartMarkerLegend } from "./ChartMarkerLegend";

function buildMarker(overrides: Partial<OperationalMarkerViewModel> = {}): OperationalMarkerViewModel {
  return {
    id: "marker-1",
    day: 1,
    shape: "triangle",
    fill: "#22c55e",
    ring: null,
    anchor: "low",
    label: "Compra de ação",
    tooltip: "Dia 1 — Compra de 100 PETR4 a R$ 30,00.",
    kind: "order_executed",
    ...overrides,
  };
}

describe("ChartMarkerLegend", () => {
  it("renders one chip per distinct marker label, deduplicating repeats", () => {
    const markers = [
      buildMarker({ id: "buy-1", day: 1, label: "Compra de ação" }),
      buildMarker({ id: "buy-2", day: 2, label: "Compra de ação" }),
      buildMarker({
        id: "sell-call",
        day: 3,
        shape: "diamond",
        fill: "#ef4444",
        ring: "#38bdf8",
        anchor: "high",
        label: "Venda de call",
        tooltip: "Dia 3 — Venda de 1 PETR4-C-33 a R$ 2,00.",
      }),
    ];

    const markup = renderToStaticMarkup(<ChartMarkerLegend markers={markers} />);

    expect(markup).toContain("chart-marker-legend");
    expect(markup).toContain("Compra de ação");
    expect(markup).toContain("Venda de call");
    expect(markup.match(/Compra de ação/g)).toHaveLength(1);
  });

  it("renders nothing when there are no markers", () => {
    const markup = renderToStaticMarkup(<ChartMarkerLegend markers={[]} />);

    expect(markup).toBe("");
  });

  it("renders a diamond glyph with its ring color for option markers", () => {
    const markers = [
      buildMarker({
        id: "exercise",
        day: 4,
        shape: "diamond",
        fill: "rgba(234, 179, 8, 0.24)",
        ring: "#eab308",
        anchor: "high",
        label: "Exercício",
        tooltip: "Dia 4 — Exercício de PETR4-C-33 com entrega do ativo.",
        kind: "option_exercised",
      }),
    ];

    const markup = renderToStaticMarkup(<ChartMarkerLegend markers={markers} />);

    expect(markup).toContain("is-diamond");
    expect(markup).toContain("#eab308");
  });

  it("does not set an inline border-color on triangle glyphs, so the CSS border-trick triangle stays a triangle", () => {
    const markers = [
      buildMarker({
        id: "buy-1",
        day: 1,
        shape: "triangle",
        fill: "#22c55e",
        ring: null,
        anchor: "low",
        label: "Compra de ação",
      }),
    ];

    const markup = renderToStaticMarkup(<ChartMarkerLegend markers={markers} />);
    const span = markup.match(/<span[^>]*>/)?.[0] ?? "";

    expect(span).not.toContain("border-color");
  });

  it("keeps the inline border-color (ring) for non-triangle glyphs like diamonds", () => {
    const markers = [
      buildMarker({
        id: "sell-call",
        day: 3,
        shape: "diamond",
        fill: "#ef4444",
        ring: "#38bdf8",
        anchor: "high",
        label: "Venda de call",
      }),
    ];

    const markup = renderToStaticMarkup(<ChartMarkerLegend markers={markers} />);
    const span = markup.match(/<span[^>]*>/)?.[0] ?? "";

    expect(span).toContain("border-color:#38bdf8");
  });
});
