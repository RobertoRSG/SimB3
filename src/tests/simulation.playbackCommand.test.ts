import { describe, expect, it, vi } from "vitest";
import type { SimulatedAccount } from "../account/accountTypes";
import {
  createSimulationAssumptionRevision,
} from "../assumptions/simulationAssumptions";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { resolveV2PlaybackSegmentAssumptions } from "../App";
import type { Simulation } from "../domain/types";
import type { MarketSegment } from "../simulation/marketSegmentTypes";
import {
  canExecutePlaybackCommand,
  coordinatePlaybackCommand,
  coordinatePlaybackCommandAfterCommit,
  createPlaybackCommandMachineState,
  invalidatePlaybackCommandProject,
  invalidatePlaybackCommandTarget,
  queuePlaybackCommand,
  requestPlaybackCommandForSelection,
  type PlaybackCommand,
  type PlaybackCommandExecutionTarget,
  type PlaybackCommandExecutors,
  type PlaybackCommandMachineState,
  type PlaybackCommandProjectSnapshot,
  type PlaybackCommandTarget,
} from "../simulation/playbackCommand";

const createdAt = "2026-07-20T12:00:00.000Z";

function createAccount(id: string, simulationId: string): SimulatedAccount {
  return {
    id,
    simulationId,
    name: id,
    initialCapital: 50_000,
    cashBalance: 50_000,
    currentDay: 4,
    positions: [],
    createdAt,
    updatedAt: createdAt,
  };
}

function createSegment(
  id: string,
  accountId: string,
  simulationId: string,
  overrides: Partial<MarketSegment> = {},
): MarketSegment {
  return {
    id,
    accountId,
    simulationId,
    startDay: 0,
    endDay: 10,
    scenario: {
      id: "calm-sideways",
      name: "Calmo",
      kind: "calm_sideways",
      driftAnnual: 0.04,
      volatilityAnnual: 0.2,
      shockDay: null,
      shockPercent: null,
      volatilityShiftPercent: null,
    },
    seed: 17,
    algorithmVersion: "1",
    tickers: ["PETR4"],
    revealedThroughDay: 4,
    status: "playing",
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

const simulationA = {
  id: "simulation-a",
  riskFreeRate: 0.031,
} satisfies Pick<Simulation, "id" | "riskFreeRate">;
const simulationB = {
  id: "simulation-b",
  riskFreeRate: 0.177,
} satisfies Pick<Simulation, "id" | "riskFreeRate">;
const accountA = createAccount("account-a", simulationA.id);
const accountB = createAccount("account-b", simulationB.id);
const segmentA = createSegment("segment-a", accountA.id, simulationA.id);
const segmentB = createSegment("segment-b", accountB.id, simulationB.id, { seed: 91 });
const initialAssumptionRevisionA = createSimulationAssumptionRevision({
  simulation: { ...simulationA, riskFreeRate: 0.044, createdAt },
  assets: ASSET_CATALOG.map((asset) => asset.ticker === "PETR4"
    ? { ...asset, volatilityAnnual: 0.51, driftAnnual: -0.02 }
    : asset),
  effectiveFromDay: 1,
  id: "revision-a-day-1",
  createdAt,
});
const laterAssumptionRevisionA = createSimulationAssumptionRevision({
  simulation: { ...simulationA, riskFreeRate: 0.188, createdAt },
  assets: ASSET_CATALOG,
  effectiveFromDay: 5,
  previousRevisionId: initialAssumptionRevisionA.id,
  id: "revision-a-day-5",
  createdAt: "2026-07-20T13:00:00.000Z",
});
const targetA: PlaybackCommandTarget = {
  simulationId: simulationA.id,
  accountId: accountA.id,
  segmentId: segmentA.id,
  projectGeneration: 7,
};
const project: PlaybackCommandProjectSnapshot = {
  projectGeneration: 7,
  simulations: [simulationA, simulationB],
  simulatedAccounts: [accountA, accountB],
  marketSegments: [segmentA, segmentB],
};

function createMachineHarness(initial = createPlaybackCommandMachineState()) {
  let state = initial;

  return {
    getState: () => state,
    setState: (next: PlaybackCommandMachineState) => {
      state = next;
    },
  };
}

function createDeferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}

describe("playback command coordinator", () => {
  it("keeps pause -> step -> finish latest-wins with monotonic request identities", () => {
    const initial = createPlaybackCommandMachineState();
    const paused = queuePlaybackCommand(initial, "pause", targetA);
    const stepped = queuePlaybackCommand(paused, "step", targetA);
    const finished = queuePlaybackCommand(stepped, "finish", targetA);

    expect(initial).toEqual({ lastRequestId: 0, pending: null, runningRequestId: null });
    expect(paused.pending).toMatchObject({ command: "pause", requestId: 1, ...targetA });
    expect(stepped.pending).toMatchObject({ command: "step", requestId: 2, ...targetA });
    expect(finished.pending).toMatchObject({ command: "finish", requestId: 3, ...targetA });
    expect(finished.lastRequestId).toBe(3);
  });

  it("does not let an old finally erase a newer identical command for the same target", async () => {
    const deferred = createDeferred();
    const harness = createMachineHarness(
      queuePlaybackCommand(createPlaybackCommandMachineState(), "pause", targetA),
    );
    const execute = vi.fn(() => deferred.promise);

    const firstRun = coordinatePlaybackCommand({ ...harness, project, execute });
    expect(harness.getState().runningRequestId).toBe(1);

    harness.setState(queuePlaybackCommand(harness.getState(), "pause", targetA));
    expect(harness.getState().pending?.requestId).toBe(2);

    deferred.resolve();
    await firstRun;

    expect(harness.getState()).toMatchObject({
      lastRequestId: 2,
      runningRequestId: null,
      pending: { command: "pause", requestId: 2, ...targetA },
    });
    expect(execute).toHaveBeenCalledOnce();
  });

  it.each<PlaybackCommand>(["pause", "step", "finish"])(
    "waits for the deferred commit and executes %s only on captured origin A after selection switches to B",
    async (command) => {
      const deferredCommit = createDeferred();
      const appHarness = {
        selection: { account: accountA, segment: segmentA },
        project,
        machine: createPlaybackCommandMachineState(),
        persistedTargets: [] as string[],
      };
      const machineHarness = {
        getState: () => appHarness.machine,
        setState: (next: PlaybackCommandMachineState) => {
          appHarness.machine = next;
        },
      };
      const persistTarget = vi.fn(async (
        executedCommand: PlaybackCommand,
        target: PlaybackCommandExecutionTarget,
      ) => {
        appHarness.persistedTargets.push(
          `${target.simulation.id}:${target.account.id}:${target.segment.id}`,
        );
      });
      const executors: PlaybackCommandExecutors = {
        pause: (target) => persistTarget("pause", target),
        step: (target) => persistTarget("step", target),
        finish: (target) => persistTarget("finish", target),
      };

      appHarness.machine = requestPlaybackCommandForSelection({
        current: appHarness.machine,
        command,
        account: appHarness.selection.account,
        segment: appHarness.selection.segment,
        projectGeneration: appHarness.project.projectGeneration,
      });
      const orchestration = coordinatePlaybackCommandAfterCommit({
        ...machineHarness,
        waitForCommit: deferredCommit.promise,
        getProject: () => appHarness.project,
        executors,
      });

      await Promise.resolve();
      expect(persistTarget).not.toHaveBeenCalled();
      expect(appHarness.machine).toMatchObject({
        pending: { command, accountId: accountA.id, segmentId: segmentA.id },
        runningRequestId: null,
      });

      appHarness.selection = { account: accountB, segment: segmentB };
      deferredCommit.resolve();
      await orchestration;

      expect(appHarness.selection.account).toBe(accountB);
      expect(appHarness.persistedTargets).toEqual([
        `${simulationA.id}:${accountA.id}:${segmentA.id}`,
      ]);
      expect(persistTarget).toHaveBeenCalledWith(
        command,
        expect.objectContaining({
          simulation: simulationA,
          account: accountA,
          segment: segmentA,
        }),
      );
      expect(persistTarget).not.toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ account: accountB }),
      );

      if (command === "step" || command === "finish") {
        const executionTarget = persistTarget.mock.calls[0]?.[1];
        const originAssumptions = resolveV2PlaybackSegmentAssumptions({
          target: executionTarget!,
          assumptionRevisions: [initialAssumptionRevisionA, laterAssumptionRevisionA],
        });

        expect(originAssumptions.revision.id).toBe(initialAssumptionRevisionA.id);
        expect(originAssumptions.riskFreeRate).toBe(0.044);
        expect(originAssumptions.riskFreeRate).not.toBe(simulationA.riskFreeRate);
        expect(originAssumptions.riskFreeRate).not.toBe(laterAssumptionRevisionA.riskFreeRate);
        expect(originAssumptions.assets.find((asset) => asset.ticker === "PETR4")).toMatchObject({
          volatilityAnnual: 0.51,
          driftAnnual: -0.02,
        });
        expect(originAssumptions.optionSeed).toBe(segmentA.seed);
        expect(originAssumptions.optionSeed).not.toBe(segmentB.seed);
        expect(executionTarget?.segment).toBe(segmentA);
      }
    },
  );

  it("invalidates an imported project generation even when every target ID is reused", async () => {
    const pending = requestPlaybackCommandForSelection({
      current: createPlaybackCommandMachineState(),
      command: "finish",
      account: accountA,
      segment: segmentA,
      projectGeneration: targetA.projectGeneration,
    });
    const importedProject: PlaybackCommandProjectSnapshot = {
      projectGeneration: 8,
      simulations: [{ ...simulationA }],
      simulatedAccounts: [{ ...accountA }],
      marketSegments: [{ ...segmentA }],
    };
    const harness = createMachineHarness(pending);
    const execute = vi.fn();

    const result = await coordinatePlaybackCommandAfterCommit({
      ...harness,
      waitForCommit: Promise.resolve(),
      getProject: () => importedProject,
      executors: {
        pause: execute,
        step: execute,
        finish: execute,
      },
    });

    expect(result).toBe("invalidated");
    expect(execute).not.toHaveBeenCalled();
    expect(harness.getState()).toMatchObject({ pending: null, runningRequestId: null });
    expect(invalidatePlaybackCommandProject(pending, 8).pending).toBeNull();
  });

  it("invalidates a deleted target explicitly without clearing another target", () => {
    const pendingA = queuePlaybackCommand(createPlaybackCommandMachineState(), "pause", targetA);
    const pendingB = queuePlaybackCommand(pendingA, "pause", {
      simulationId: simulationB.id,
      accountId: accountB.id,
      segmentId: segmentB.id,
      projectGeneration: 7,
    });

    expect(invalidatePlaybackCommandTarget(pendingA, {
      simulationId: simulationA.id,
    }).pending).toBeNull();
    expect(invalidatePlaybackCommandTarget(pendingB, {
      simulationId: simulationA.id,
    }).pending).toEqual(pendingB.pending);
  });

  it.each([
    ["missing account", { ...project, simulatedAccounts: [accountB] }],
    ["missing segment", { ...project, marketSegments: [segmentB] }],
    ["completed segment", {
      ...project,
      marketSegments: [{ ...segmentA, status: "completed" as const, revealedThroughDay: 10 }, segmentB],
    }],
  ])("invalidates %s instead of invoking the executor", async (_case, invalidProject) => {
    const harness = createMachineHarness(
      queuePlaybackCommand(createPlaybackCommandMachineState(), "finish", targetA),
    );
    const execute = vi.fn();

    const result = await coordinatePlaybackCommand({
      ...harness,
      project: invalidProject,
      execute,
    });

    expect(result).toBe("invalidated");
    expect(execute).not.toHaveBeenCalled();
    expect(harness.getState()).toMatchObject({ pending: null, runningRequestId: null });
  });

  it("serializes double coordination and releases the runner after rejection", async () => {
    const deferred = createDeferred();
    const harness = createMachineHarness(
      queuePlaybackCommand(createPlaybackCommandMachineState(), "step", targetA),
    );
    const execute = vi.fn(() => deferred.promise);

    const firstRun = coordinatePlaybackCommand({ ...harness, project, execute });
    const duplicateRun = await coordinatePlaybackCommand({ ...harness, project, execute });
    expect(duplicateRun).toBe("idle");
    expect(execute).toHaveBeenCalledOnce();

    deferred.reject(new Error("persist failed"));
    await expect(firstRun).rejects.toThrow("persist failed");
    expect(harness.getState()).toMatchObject({ pending: null, runningRequestId: null });

    harness.setState(queuePlaybackCommand(harness.getState(), "finish", targetA));
    await coordinatePlaybackCommand({ ...harness, project, execute: vi.fn() });
    expect(harness.getState()).toMatchObject({ pending: null, runningRequestId: null });
  });
});

describe("playback command executability", () => {
  it.each<PlaybackCommand>(["pause", "step", "finish"])(
    "does not execute %s after the segment completes",
    (command) => {
      expect(canExecutePlaybackCommand(command, {
        status: "completed",
        revealedThroughDay: 30,
        endDay: 30,
      })).toBe(false);
      expect(canExecutePlaybackCommand(command, {
        status: "playing",
        revealedThroughDay: 30,
        endDay: 30,
      })).toBe(false);
    },
  );

  it.each<PlaybackCommand>(["pause", "step", "finish"])(
    "allows %s while the segment still has reserved days",
    (command) => {
      expect(canExecutePlaybackCommand(command, {
        status: command === "pause" ? "playing" : "paused",
        revealedThroughDay: 29,
        endDay: 30,
      })).toBe(true);
    },
  );

  it.each(["reserved", "paused"] as const)(
    "does not execute pause after the segment becomes %s",
    (status) => {
      expect(canExecutePlaybackCommand("pause", {
        status,
        revealedThroughDay: 29,
        endDay: 30,
      })).toBe(false);
    },
  );

  it.each<PlaybackCommand>(["step", "finish"])(
    "keeps %s executable after an automatic pause",
    (command) => {
      expect(canExecutePlaybackCommand(command, {
        status: "paused",
        revealedThroughDay: 29,
        endDay: 30,
      })).toBe(true);
    },
  );
});
