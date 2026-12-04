import { describe, expect, it } from "vitest";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import { buildPendingOrdersViewModel } from "../ui/pendingOrdersViewModel";

describe("pending orders view model", () => {
  it("sorts pending orders first and formats reservation values", () => {
    const createdAt = "2026-06-23T12:00:00.000Z";
    const buy = createPendingLimitOrder({
      id: "buy",
      simulationId: "sim-1",
      accountId: "account-1",
      side: "buy",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 100,
      limitPrice: 31,
      currentDay: 0,
      createdAt,
    });
    const cancelled = { ...buy, id: "cancelled", status: "cancelled" as const };

    const viewModel = buildPendingOrdersViewModel({
      accountId: "account-1",
      simulationId: "sim-1",
      pendingOrders: [cancelled, buy],
    });

    expect(viewModel.orders.map((order) => order.id)).toEqual(["buy", "cancelled"]);
    expect(viewModel.orders[0]).toMatchObject({
      statusLabel: "Pendente",
      sideLabel: "Compra",
      reservationLabel: "Reservado R$ 3.100,00",
      canCancel: true,
    });
    expect(viewModel.orders[1]).toMatchObject({
      statusLabel: "Cancelada",
      canCancel: false,
    });
  });

  it("filters orders from other accounts and simulations", () => {
    const createdAt = "2026-06-23T12:00:00.000Z";
    const own = createPendingLimitOrder({
      id: "own",
      simulationId: "sim-1",
      accountId: "account-1",
      side: "sell",
      ticker: "PETR4",
      assetClass: "stock",
      quantity: 100,
      limitPrice: 35,
      currentDay: 0,
      createdAt,
    });
    const otherAccount = { ...own, id: "other-account", accountId: "account-2" };
    const otherSimulation = { ...own, id: "other-simulation", simulationId: "sim-2" };

    const viewModel = buildPendingOrdersViewModel({
      accountId: "account-1",
      simulationId: "sim-1",
      pendingOrders: [otherAccount, own, otherSimulation],
    });

    expect(viewModel.orders.map((order) => order.id)).toEqual(["own"]);
    expect(viewModel.orders[0]).toMatchObject({
      sideLabel: "Venda",
      reservationLabel: "Bloqueado 100",
    });
  });
});
