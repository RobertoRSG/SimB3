import { describe, expect, it } from "vitest";
import { createPendingLimitOrder } from "../account/pendingOrderTypes";
import type { ProjectState } from "../domain/types";
import { exportProject, importProject } from "../storage/projectExport";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";

const simulation: ProjectState["simulations"][number] = {
  id: "sim-1",
  name: "Mercado continuo PETR4",
  createdAt: "2026-06-23T12:00:00.000Z",
  updatedAt: "2026-06-23T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  initialAssetPrices: { ...buildCatalogInitialAssetPrices(), PETR4: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: null,
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

const assumptionRevisions = ensureInitialAssumptionRevisions([simulation], []).revisions;

const pendingOrder = createPendingLimitOrder({
  id: "pending-1",
  simulationId: "sim-1",
  accountId: "account-1",
  side: "buy",
  ticker: "PETR4",
  assetClass: "stock",
  quantity: 100,
  limitPrice: 31.25,
  currentDay: 2,
  createdAt: "2026-06-23T12:00:00.000Z",
});

const filledOrder = {
  ...pendingOrder,
  id: "pending-filled-1",
  status: "filled" as const,
  updatedAt: "2026-06-23T12:10:00.000Z",
  filledDay: 3,
  filledPrice: 31,
  filledOrderId: "order-1",
  filledSegmentId: "segment-1",
  filledCandleId: "segment-1:PETR4:3",
};

const state: ProjectState = {
  simulations: [simulation],
  assumptionRevisions,
  portfolios: [],
  runs: [],
  journalEntries: [],
  tradeTheses: [
    {
      id: "thesis-1",
      simulationId: "sim-1",
      direction: "bullish",
      intensity: "moderate",
      horizonDays: 30,
      targetPrice: 34,
      invalidationPrice: 30,
      availableCapital: 5000,
      maxAcceptableLoss: 1000,
      notes: "Validar ordem limitada.",
      createdAt: "2026-06-23T12:00:00.000Z",
      updatedAt: "2026-06-23T12:00:00.000Z",
    },
  ],
  simulatedAccounts: [],
  simulatedOrders: [],
  pendingOrders: [pendingOrder],
  timelineEvents: [
    {
      id: "event-1",
      simulationId: "sim-1",
      accountId: "account-1",
      day: 2,
      kind: "limit_order_created",
      label: "Ordem limitada criada",
      detail: "Compra limitada de PETR4.",
      cashImpact: 0,
      portfolioValueAfter: null,
      createdAt: "2026-06-23T12:00:00.000Z",
      metadata: { pendingOrderId: "pending-1" },
    },
  ],
  accountCheckpoints: [],
  marketSegments: [],
  marketCandles: [],
  dailyAccountSnapshots: [],
  optionContracts: [],
  optionQuotes: [],
};

describe("pending orders project schema", () => {
  it("exports schema 1.8.0 and round-trips pending orders", () => {
    const json = exportProject(state, "2026-06-23T12:03:00.000Z");
    const parsed = JSON.parse(json);

    expect(parsed.schemaVersion).toBe("1.8.0");
    expect(parsed.pendingOrders).toEqual([pendingOrder]);
    expect(importProject(json)).toEqual(state);
  });

  it("imports schema 1.4.0 without pending orders as an empty collection", () => {
    const { pendingOrders: _pendingOrders, ...legacyState } = state;
    const json = JSON.stringify({
      ...legacyState,
      schemaVersion: "1.4.0",
      exportedAt: "2026-06-23T12:03:00.000Z",
    });

    expect(importProject(json)).toEqual({ ...state, pendingOrders: [] });
  });

  it("rejects invalid pending orders", () => {
    const json = JSON.stringify({
      ...state,
      schemaVersion: "1.5.0",
      exportedAt: "2026-06-23T12:03:00.000Z",
      pendingOrders: [{ ...pendingOrder, limitPrice: 0 }],
    });

    expect(() => importProject(json)).toThrow("Invalid pending order at index 0.");
  });

  it("imports valid pending and filled orders", () => {
    const json = JSON.stringify({
      ...state,
      schemaVersion: "1.5.0",
      exportedAt: "2026-06-23T12:03:00.000Z",
      pendingOrders: [pendingOrder, filledOrder],
    });

    expect(importProject(json).pendingOrders).toEqual([pendingOrder, filledOrder]);
  });

  it.each([
    ["filled order without fill fields", { ...filledOrder, filledOrderId: null }],
    ["cancelled order without timestamp", { ...pendingOrder, status: "cancelled", cancelledAt: null }],
    ["discarded order without timestamp", { ...pendingOrder, status: "discarded", discardedAt: null }],
    ["pending order with filled fields", { ...pendingOrder, filledDay: 3, filledPrice: 31 }],
    ["buy order without reserved cash", { ...pendingOrder, reservedCash: 0 }],
    [
      "sell order without blocked quantity",
      {
        ...pendingOrder,
        id: "pending-sell-1",
        side: "sell",
        reservedCash: 0,
        blockedQuantity: 0,
      },
    ],
  ])("rejects semantic invalid pending order state: %s", (_label, invalidOrder) => {
    const json = JSON.stringify({
      ...state,
      schemaVersion: "1.5.0",
      exportedAt: "2026-06-23T12:03:00.000Z",
      pendingOrders: [invalidOrder],
    });

    expect(() => importProject(json)).toThrow("Invalid pending order at index 0.");
  });
});
