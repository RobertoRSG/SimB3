import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OperationalAccountViewModel } from "../operationalAccountViewModel";
import { AccountPositionsPanel } from "./AccountPositionsPanel";

const viewModel: OperationalAccountViewModel = {
  title: "Carteira simulada",
  dayLabel: "Dia 0",
  initialCapital: "R$ 50.000,00",
  cashBalance: "R$ 12.000,00",
  equity: "R$ 29.000,00",
  result: { value: "R$ 0,00", percent: "+0,00%", positive: true },
  allocation: [],
  positions: [
    {
      id: "pos-1",
      ticker: "PETR4",
      name: "PETR4 sintetica",
      sector: "Energia",
      quantity: "500,00",
      averagePrice: "R$ 32,00",
      lastPrice: "R$ 34,00",
      value: "R$ 17.000,00",
      allocation: "58,62%",
    },
  ],
};

describe("AccountPositionsPanel", () => {
  it("renders the panel header with the day label and title", () => {
    const markup = renderToStaticMarkup(<AccountPositionsPanel viewModel={viewModel} />);

    expect(markup).toContain("Dia 0");
    expect(markup).toContain("Carteira simulada");
  });

  it("renders each position as a card with ticker, value, quantity x average price and allocation", () => {
    const markup = renderToStaticMarkup(<AccountPositionsPanel viewModel={viewModel} />);

    expect(markup).toContain("account-position-card");
    expect(markup).toContain("PETR4");
    expect(markup).toContain("R$ 17.000,00");
    expect(markup).toContain("500,00 × R$ 32,00");
    expect(markup).toContain("58,62% da carteira");
  });

  it("does not render the metric grid or the legacy table markup", () => {
    const markup = renderToStaticMarkup(<AccountPositionsPanel viewModel={viewModel} />);

    expect(markup).not.toContain("account-metric-grid");
    expect(markup).not.toContain('role="table"');
  });

  it("shows an empty state message when there are no open positions", () => {
    const emptyViewModel: OperationalAccountViewModel = { ...viewModel, positions: [] };
    const markup = renderToStaticMarkup(<AccountPositionsPanel viewModel={emptyViewModel} />);

    expect(markup).toContain("Nenhuma posicao aberta.");
  });
});
