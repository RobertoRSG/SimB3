import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OperationalPayoffAnalysis } from "../../analysis/operationalPayoff";
import {
  buildOperationalPayoffChartOption,
  OperationalPayoffChart,
} from "./OperationalPayoffChart";
import { OperationalPayoffPanel } from "./OperationalPayoffPanel";

const analysis: OperationalPayoffAnalysis = {
  selectedTicker: "PETR4",
  referencePrice: 44,
  positionCount: 3,
  points: [
    { price: 0, payoff: -4070 },
    { price: 40.7, payoff: 0 },
    { price: 44, payoff: 330 },
    { price: 60, payoff: 430 },
  ],
  payoffAtReference: 330,
  breakevens: [40.7],
  maxGain: { kind: "finite", value: 430 },
  maxLoss: { kind: "finite", value: -4070 },
  expirationDays: [30, 60],
  hasMixedExpirations: true,
};

function series(option: ReturnType<typeof buildOperationalPayoffChartOption>) {
  return Array.isArray(option.series) ? option.series : [option.series];
}

describe("OperationalPayoffChart", () => {
  it("builds a signed payoff curve with zero, current-price and breakeven guides", () => {
    const option = buildOperationalPayoffChartOption(analysis);
    const chartSeries = series(option);

    expect(chartSeries.map((item) => item?.name)).toEqual([
      "Resultado",
      "Lucro",
      "Prejuízo",
    ]);
    expect(chartSeries[0]?.data).toEqual([
      [0, -4070],
      [40.7, 0],
      [44, 330],
      [60, 430],
    ]);
    expect(chartSeries[0]).toEqual(
      expect.objectContaining({
        markLine: expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ yAxis: 0 }),
            expect.objectContaining({ xAxis: 44 }),
            expect.objectContaining({ xAxis: 40.7 }),
          ]),
        }),
      }),
    );
    expect(option.dataZoom).toEqual(
      expect.arrayContaining([expect.objectContaining({ type: "inside" })]),
    );
  });

  it("formats one clear scenario tooltip instead of duplicate área-series values", () => {
    const option = buildOperationalPayoffChartOption(analysis);
    const tooltip = Array.isArray(option.tooltip) ? option.tooltip[0] : option.tooltip;
    const formatter = tooltip?.formatter as (params: unknown) => string;

    const text = formatter([
      { seriesName: "Resultado", value: [44, 330], axisValue: 44 },
      { seriesName: "Lucro", value: [44, 330], axisValue: 44 },
    ]);

    expect(text).toContain("PETR4");
    expect(text).toContain("Preço do cenário");
    expect(text).toContain("R$ 44,00");
    expect(text).toContain("Resultado");
    expect(text).toContain("R$ 330,00");
  });

  it("renders an accessible chart container", () => {
    const markup = renderToStaticMarkup(<OperationalPayoffChart analysis={analysis} />);

    expect(markup).toContain('data-testid="operational-payoff-chart"');
    expect(markup).toContain('role="img"');
    expect(markup).toContain("Gráfico de payoff de PETR4");
  });
});

describe("OperationalPayoffPanel", () => {
  it("explains the curve, metrics and mixed expirations in plain language", () => {
    const markup = renderToStaticMarkup(<OperationalPayoffPanel analysis={analysis} />);

    expect(markup).toContain("Payoff da estratégia");
    expect(markup).toContain("Resultado no preço atual");
    expect(markup).toContain("R$ 330,00");
    expect(markup).toContain("Ponto de equilíbrio");
    expect(markup).toContain("R$ 40,70");
    expect(markup).toContain("Ganho máximo");
    expect(markup).toContain("Perda máxima");
    expect(markup).toContain("3 posições");
    expect(markup).toContain("vencimentos diferentes");
    expect(markup).toContain("não é previsão nem recomendação");
  });

  it("directs the user when the selected underlying has no open position", () => {
    const markup = renderToStaticMarkup(
      <OperationalPayoffPanel
        analysis={{
          ...analysis,
          selectedTicker: "VALE3",
          positionCount: 0,
          points: [],
          payoffAtReference: 0,
          breakevens: [],
          maxGain: { kind: "unknown", value: null },
          maxLoss: { kind: "unknown", value: null },
          expirationDays: [],
          hasMixedExpirations: false,
        }}
      />,
    );

    expect(markup).toContain("Nenhuma posição de VALE3");
    expect(markup).toContain("Monte uma posição");
    expect(markup).not.toContain('data-testid="operational-payoff-chart"');
  });
});
