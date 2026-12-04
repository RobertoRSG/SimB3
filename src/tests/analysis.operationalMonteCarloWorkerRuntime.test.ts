import { describe, expect, it } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import type { OperationalMonteCarloWorkerEvent } from "../analysis/operationalMonteCarloWorkerProtocol";
import { runOperationalMonteCarloInBatches } from "../analysis/operationalMonteCarloWorkerRuntime";
import type { OperationalMonteCarloInput } from "../analysis/operationalMonteCarlo";
import type { CatalogAsset } from "../catalog/assetCatalog";

const PETR4: CatalogAsset = {
  ticker: "PETR4",
  name: "PETR4 sintetica",
  class: "stock",
  sector: "Energia",
  syntheticPrice: 32,
  volatilityAnnual: 0.32,
  driftAnnual: 0.06,
  riskProfile: "aggressive",
};

function buildInput(): OperationalMonteCarloInput {
  const position: SimulatedPosition = {
    id: "position-PETR4",
    accountId: "account-1",
    ticker: PETR4.ticker,
    name: PETR4.name,
    assetClass: PETR4.class,
    sector: PETR4.sector,
    quantity: 100,
    averagePrice: 32,
    lastPrice: 32,
    volatilityAnnual: PETR4.volatilityAnnual,
    driftAnnual: PETR4.driftAnnual,
    openedAtDay: 0,
    updatedAtDay: 5,
    optionContractId: null,
    underlyingTicker: null,
    strike: null,
    expirationDay: null,
  };
  const account: SimulatedAccount = {
    id: "account-1",
    simulationId: "simulation-1",
    name: "Carteira operacional",
    initialCapital: 100_000,
    cashBalance: 96_800,
    currentDay: 5,
    positions: [position],
    createdAt: "2026-07-17T12:00:00.000Z",
    updatedAt: "2026-07-17T12:00:00.000Z",
  };

  return {
    account,
    contracts: [],
    assets: [PETR4],
    initialPrices: { PETR4: 32 },
    riskFreeRate: 0.105,
    parameters: { simulationCount: 500, seed: 77, durationDays: 30 },
  };
}

describe("operational Monte Carlo worker runtime", () => {
  it("emits batch progress and one aggregated success", async () => {
    const events: OperationalMonteCarloWorkerEvent[] = [];

    await runOperationalMonteCarloInBatches({
      requestId: "request-1",
      input: buildInput(),
      batchSize: 25,
      isCancelled: () => false,
      emit: (event) => events.push(event),
      yieldControl: async () => undefined,
    });

    const progressEvents = events.filter((event) => event.type === "progress");
    expect(progressEvents).toHaveLength(20);
    expect(progressEvents[progressEvents.length - 1]).toMatchObject({
      requestId: "request-1",
      completed: 500,
      total: 500,
    });
    const finalEvent = events[events.length - 1];
    expect(finalEvent?.type).toBe("success");
    if (finalEvent?.type === "success") {
      expect(finalEvent.result.summary.simulationCount).toBe(500);
    }
  });

  it("stops after cancellation without emitting success or failure", async () => {
    const events: OperationalMonteCarloWorkerEvent[] = [];
    let cancelled = false;

    await runOperationalMonteCarloInBatches({
      requestId: "request-2",
      input: buildInput(),
      batchSize: 25,
      isCancelled: () => cancelled,
      emit: (event) => {
        events.push(event);
        if (event.type === "progress") {
          cancelled = true;
        }
      },
      yieldControl: async () => undefined,
    });

    expect(events).toEqual([
      { type: "progress", requestId: "request-2", completed: 25, total: 500 },
    ]);
    expect(events.some((event) => event.type === "success")).toBe(false);
    expect(events.some((event) => event.type === "failure")).toBe(false);
  });
});
