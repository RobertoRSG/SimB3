import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PendingOrdersPanel } from "./PendingOrdersPanel";

describe("PendingOrdersPanel", () => {
  it("renders pending orders and cancellation only for cancellable rows", () => {
    const markup = renderToStaticMarkup(
      <PendingOrdersPanel
        viewModel={{
          orders: [
            {
              id: "pending",
              ticker: "PETR4",
              sideLabel: "Compra",
              quantityLabel: "100",
              limitLabel: "R$ 31,00",
              statusLabel: "Pendente",
              reservationLabel: "Reservado R$ 3.100,00",
              createdDayLabel: "Dia 0",
              filledLabel: "-",
              canCancel: true,
            },
            {
              id: "filled",
              ticker: "VALE3",
              sideLabel: "Venda",
              quantityLabel: "50",
              limitLabel: "R$ 70,00",
              statusLabel: "Executada",
              reservationLabel: "Bloqueado 50",
              createdDayLabel: "Dia 1",
              filledLabel: "Dia 2 a R$ 71,00",
              canCancel: false,
            },
          ],
        }}
        onCancel={vi.fn()}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain("Ordens");
    expect(markup).toContain("PETR4");
    expect(markup).toContain("Reservado R$ 3.100,00");
    expect(markup).toContain("Dia 2 a R$ 71,00");
    expect(markup).toContain("Cancelar");
    expect(markup.match(/Cancelar/g)).toHaveLength(1);
    expect(markup).toContain("order-reservations");
    expect(markup).toContain("limit-order-execution");
  });
});
