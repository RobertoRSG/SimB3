import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { OperationalAccountViewModel } from "../operationalAccountViewModel";
import { AccountSummaryCard } from "./AccountSummaryCard";

const viewModel: OperationalAccountViewModel = {
  title: "Carteira simulada",
  dayLabel: "Dia 3",
  initialCapital: "R$ 50.000,00",
  cashBalance: "R$ 46.800,00",
  equity: "R$ 50.096,00",
  result: { value: "R$ 96,00", percent: "+0,19%", positive: true },
  allocation: [],
  positions: [],
};

describe("AccountSummaryCard", () => {
  it("links the grouped account values to their exact guide topic", () => {
    const markup = renderToStaticMarkup(
      <AccountSummaryCard viewModel={viewModel} onOpenGuideTopic={vi.fn()} />,
    );

    expect(markup).toContain("account-equity-result");
  });

  it("mostra o saldo disponível como numero principal", () => {
    const markup = renderToStaticMarkup(<AccountSummaryCard viewModel={viewModel} />);

    expect(markup).toContain("account-summary-card");
    expect(markup).toContain("Saldo disponível");
    expect(markup).toContain("account-summary-hero");
    expect(markup).toContain("R$ 46.800,00");
  });

  it("mostra capital inicial, patrimônio e resultado com tom", () => {
    const markup = renderToStaticMarkup(<AccountSummaryCard viewModel={viewModel} />);

    expect(markup).toContain("Capital inicial");
    expect(markup).toContain("R$ 50.000,00");
    expect(markup).toContain("Patrimônio");
    expect(markup).toContain("R$ 50.096,00");
    expect(markup).toContain("Resultado");
    expect(markup).toContain("account-summary-result is-positive");
    expect(markup).toContain("+0,19%");
  });

  it("usa tom negativo quando o resultado e negativo", () => {
    const markup = renderToStaticMarkup(
      <AccountSummaryCard
        viewModel={{
          ...viewModel,
          result: { value: "-R$ 200,00", percent: "-0,40%", positive: false },
        }}
      />,
    );

    expect(markup).toContain("account-summary-result is-negative");
  });
});
