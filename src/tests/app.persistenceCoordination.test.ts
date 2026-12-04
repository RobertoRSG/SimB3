import { describe, expect, it, vi } from "vitest";
import type { ApplyAssumptionChangeResult } from "../assumptions/applyAssumptionChange";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import { createDefaultSimulation } from "../domain/factories";
import type { ProjectState } from "../domain/types";
import { persistAssumptionChangeTransition } from "../App";

function buildFixture() {
  const simulation = { ...createDefaultSimulation(), id: "sim-1" };
  const initialRevision = ensureInitialAssumptionRevisions([simulation], []).revisions[0]!;
  const previous: ProjectState = {
    simulations: [simulation],
    portfolios: [],
    runs: [],
    journalEntries: [],
    tradeTheses: [],
    simulatedAccounts: [],
    simulatedOrders: [],
    pendingOrders: [],
    timelineEvents: [],
    accountCheckpoints: [],
    marketSegments: [],
    marketCandles: [],
    dailyAccountSnapshots: [],
    optionContracts: [],
    optionQuotes: [],
    assumptionRevisions: [initialRevision],
  };
  const nextSimulation = {
    ...simulation,
    riskFreeRate: simulation.riskFreeRate + 0.01,
    updatedAt: "2026-07-21T13:00:00.000Z",
  };
  const nextRevision = {
    ...initialRevision,
    id: "assumptions:sim-1:1",
    effectiveFromDay: 1,
    previousRevisionId: initialRevision.id,
    riskFreeRate: nextSimulation.riskFreeRate,
    createdAt: nextSimulation.updatedAt,
  };
  const result: ApplyAssumptionChangeResult = {
    simulation: nextSimulation,
    assumptionRevisions: [initialRevision, nextRevision],
    marketSegments: [],
    marketCandles: [],
    pendingOrders: [],
    timelineEvents: [
      {
        id: "event-assumptions-1",
        simulationId: simulation.id,
        accountId: null,
        day: 0,
        kind: "assumptions_changed",
        label: "Premissas alteradas",
        detail: "Taxa livre de risco alterada.",
        cashImpact: 0,
        portfolioValueAfter: null,
        createdAt: nextSimulation.updatedAt,
        metadata: {
          assumptionRevisionId: nextRevision.id,
          effectiveFromDay: 1,
          previousRevisionId: initialRevision.id,
          changedFieldCount: 1,
          discardedReservedFuture: false,
        },
      },
    ],
    optionQuotes: [],
    revision: nextRevision,
    discardedReservedFuture: false,
  };

  return { previous, result };
}

describe("assumption persistence coordination", () => {
  it("persists the complete assumption result before applying it atomically", async () => {
    const { previous, result } = buildFixture();
    const calls: string[] = [];
    const pendingStates: boolean[] = [];
    let releaseUpdate: (() => void) | undefined;
    let persistedPrevious: ProjectState | undefined;
    let persistedNext: ProjectState | undefined;
    const updateStoredProjectState = vi.fn(
      (receivedPrevious: ProjectState, receivedNext: ProjectState) =>
        new Promise<void>((resolve) => {
          persistedPrevious = receivedPrevious;
          persistedNext = receivedNext;
          calls.push("persist");
          releaseUpdate = resolve;
        }),
    );
    const apply = vi.fn(() => calls.push("apply"));

    const transition = persistAssumptionChangeTransition(
      previous,
      result,
      { current: false },
      {
        setV2CommitPending: (pending) => pendingStates.push(pending),
        enqueue: async (write) => write(),
        updateStoredProjectState,
        replaceStoredProjectState: vi.fn(),
      },
      apply,
    );

    await vi.waitFor(() => expect(updateStoredProjectState).toHaveBeenCalledOnce());
    expect(calls).toEqual(["persist"]);
    expect(apply).not.toHaveBeenCalled();
    expect(pendingStates).toEqual([true]);

    releaseUpdate?.();
    await transition;

    expect(persistedPrevious).toBe(previous);
    expect(persistedNext).toMatchObject({
      simulations: [result.simulation],
      assumptionRevisions: result.assumptionRevisions,
      timelineEvents: result.timelineEvents,
      marketSegments: result.marketSegments,
      marketCandles: result.marketCandles,
      pendingOrders: result.pendingOrders,
      optionQuotes: result.optionQuotes,
    });
    expect(calls).toEqual(["persist", "apply"]);
    expect(apply).toHaveBeenCalledWith(persistedNext);
    expect(pendingStates).toEqual([true, false]);
  });

  it("does not apply assumption state when persistence rejects", async () => {
    const { previous, result } = buildFixture();
    const pendingStates: boolean[] = [];
    const apply = vi.fn();

    await expect(
      persistAssumptionChangeTransition(
        previous,
        result,
        { current: false },
        {
          setV2CommitPending: (pending) => pendingStates.push(pending),
          enqueue: async (write) => write(),
          updateStoredProjectState: vi.fn().mockRejectedValue(new Error("write failed")),
          replaceStoredProjectState: vi.fn(),
        },
        apply,
      ),
    ).rejects.toThrow("write failed");

    expect(apply).not.toHaveBeenCalled();
    expect(pendingStates).toEqual([true, false]);
  });

  it("recovers an uncertain baseline with a full replacement before applying", async () => {
    const { previous, result } = buildFixture();
    const baseline = { current: true };
    const updateStoredProjectState = vi.fn();
    const replaceStoredProjectState = vi.fn().mockResolvedValue(undefined);
    const apply = vi.fn();

    await persistAssumptionChangeTransition(
      previous,
      result,
      baseline,
      {
        setV2CommitPending: vi.fn(),
        enqueue: async (write) => write(),
        updateStoredProjectState,
        replaceStoredProjectState,
      },
      apply,
    );

    expect(updateStoredProjectState).not.toHaveBeenCalled();
    expect(replaceStoredProjectState).toHaveBeenCalledWith(
      expect.objectContaining({ assumptionRevisions: result.assumptionRevisions }),
    );
    expect(baseline.current).toBe(false);
    expect(apply).toHaveBeenCalledOnce();
  });
});
