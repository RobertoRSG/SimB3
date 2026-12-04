import type { SimulatedAccount } from "../account/accountTypes";
import type { Simulation } from "../domain/types";
import type { MarketSegment } from "./marketSegmentTypes";

export type PlaybackCommand = "pause" | "step" | "finish";

export interface PlaybackCommandTarget {
  simulationId: string;
  accountId: string;
  segmentId: string;
  projectGeneration: number;
}

export interface PlaybackCommandIntent extends PlaybackCommandTarget {
  command: PlaybackCommand;
  requestId: number;
}

export interface PlaybackCommandMachineState {
  lastRequestId: number;
  pending: PlaybackCommandIntent | null;
  runningRequestId: number | null;
}

export interface PlaybackCommandProjectSnapshot {
  projectGeneration: number;
  simulations: readonly Pick<Simulation, "id" | "riskFreeRate">[];
  simulatedAccounts: readonly SimulatedAccount[];
  marketSegments: readonly MarketSegment[];
}

export interface ResolvedPlaybackCommandTarget {
  intent: PlaybackCommandIntent;
  simulation: Pick<Simulation, "id" | "riskFreeRate">;
  account: SimulatedAccount;
  segment: MarketSegment;
}

export type PlaybackCommandExecutionTarget = Pick<
  ResolvedPlaybackCommandTarget,
  "simulation" | "account" | "segment"
>;

export interface PlaybackCommandExecutors {
  pause: (target: PlaybackCommandExecutionTarget) => Promise<void> | void;
  step: (target: PlaybackCommandExecutionTarget) => Promise<void> | void;
  finish: (target: PlaybackCommandExecutionTarget) => Promise<void> | void;
}

export type PlaybackCommandCoordinationResult = "idle" | "invalidated" | "executed";

export function createPlaybackCommandMachineState(): PlaybackCommandMachineState {
  return {
    lastRequestId: 0,
    pending: null,
    runningRequestId: null,
  };
}

export function queuePlaybackCommand(
  current: PlaybackCommandMachineState,
  command: PlaybackCommand,
  target: PlaybackCommandTarget,
): PlaybackCommandMachineState {
  const requestId = current.lastRequestId + 1;

  return {
    ...current,
    lastRequestId: requestId,
    pending: {
      command,
      requestId,
      ...target,
    },
  };
}

export function requestPlaybackCommandForSelection({
  current,
  command,
  account,
  segment,
  projectGeneration,
}: {
  current: PlaybackCommandMachineState;
  command: PlaybackCommand;
  account: SimulatedAccount | null;
  segment: MarketSegment | null;
  projectGeneration: number;
}): PlaybackCommandMachineState {
  if (
    !account ||
    !segment ||
    segment.accountId !== account.id ||
    segment.simulationId !== account.simulationId
  ) {
    return current;
  }

  return queuePlaybackCommand(current, command, {
    simulationId: account.simulationId,
    accountId: account.id,
    segmentId: segment.id,
    projectGeneration,
  });
}

export function invalidatePlaybackCommandProject(
  current: PlaybackCommandMachineState,
  projectGeneration: number,
): PlaybackCommandMachineState {
  if (current.pending?.projectGeneration === projectGeneration) {
    return current;
  }

  return current.pending === null ? current : { ...current, pending: null };
}

export function invalidatePlaybackCommandTarget(
  current: PlaybackCommandMachineState,
  target: Partial<Pick<PlaybackCommandTarget, "simulationId" | "accountId" | "segmentId">>,
): PlaybackCommandMachineState {
  if (!current.pending || !matchesTarget(current.pending, target)) {
    return current;
  }

  return { ...current, pending: null };
}

export function resolvePlaybackCommandTarget(
  intent: PlaybackCommandIntent,
  project: PlaybackCommandProjectSnapshot,
): ResolvedPlaybackCommandTarget | null {
  if (intent.projectGeneration !== project.projectGeneration) {
    return null;
  }

  const simulation = project.simulations.find((item) => item.id === intent.simulationId);
  const account = project.simulatedAccounts.find(
    (item) => item.id === intent.accountId && item.simulationId === intent.simulationId,
  );
  const segment = project.marketSegments.find(
    (item) =>
      item.id === intent.segmentId &&
      item.accountId === intent.accountId &&
      item.simulationId === intent.simulationId,
  );

  if (!simulation || !account || !segment || !canExecutePlaybackCommand(intent.command, segment)) {
    return null;
  }

  return { intent, simulation, account, segment };
}

export async function coordinatePlaybackCommand({
  getState,
  setState,
  project,
  execute,
}: {
  getState: () => PlaybackCommandMachineState;
  setState: (state: PlaybackCommandMachineState) => void;
  project: PlaybackCommandProjectSnapshot;
  execute: (target: ResolvedPlaybackCommandTarget) => Promise<void> | void;
}): Promise<PlaybackCommandCoordinationResult> {
  const started = beginPlaybackCommand(getState());
  if (!started.intent) {
    return "idle";
  }

  setState(started.state);

  try {
    const resolved = resolvePlaybackCommandTarget(started.intent, project);
    if (!resolved) {
      return "invalidated";
    }

    await execute(resolved);
    return "executed";
  } finally {
    setState(settlePlaybackCommand(getState(), started.intent.requestId));
  }
}

export async function coordinatePlaybackCommandAfterCommit({
  waitForCommit,
  getState,
  setState,
  getProject,
  executors,
}: {
  waitForCommit: Promise<void>;
  getState: () => PlaybackCommandMachineState;
  setState: (state: PlaybackCommandMachineState) => void;
  getProject: () => PlaybackCommandProjectSnapshot;
  executors: PlaybackCommandExecutors;
}): Promise<PlaybackCommandCoordinationResult> {
  await waitForCommit;

  return coordinatePlaybackCommand({
    getState,
    setState,
    project: getProject(),
    execute: (target) => executeResolvedPlaybackCommand(target, executors),
  });
}

export function canExecutePlaybackCommand(
  command: PlaybackCommand,
  segment: Pick<MarketSegment, "status" | "revealedThroughDay" | "endDay"> | null,
): boolean {
  if (
    segment === null ||
    segment.status === "completed" ||
    segment.revealedThroughDay >= segment.endDay
  ) {
    return false;
  }

  return command !== "pause" || segment.status === "playing";
}

function beginPlaybackCommand(current: PlaybackCommandMachineState): {
  state: PlaybackCommandMachineState;
  intent: PlaybackCommandIntent | null;
} {
  if (current.runningRequestId !== null || current.pending === null) {
    return { state: current, intent: null };
  }

  return {
    state: { ...current, runningRequestId: current.pending.requestId },
    intent: current.pending,
  };
}

async function executeResolvedPlaybackCommand(
  resolved: ResolvedPlaybackCommandTarget,
  executors: PlaybackCommandExecutors,
): Promise<void> {
  const target: PlaybackCommandExecutionTarget = {
    simulation: resolved.simulation,
    account: resolved.account,
    segment: resolved.segment,
  };

  await executors[resolved.intent.command](target);
}

function settlePlaybackCommand(
  current: PlaybackCommandMachineState,
  requestId: number,
): PlaybackCommandMachineState {
  if (current.runningRequestId !== requestId) {
    return current;
  }

  return {
    ...current,
    pending: current.pending?.requestId === requestId ? null : current.pending,
    runningRequestId: null,
  };
}

function matchesTarget(
  intent: PlaybackCommandIntent,
  target: Partial<Pick<PlaybackCommandTarget, "simulationId" | "accountId" | "segmentId">>,
): boolean {
  return (
    (target.simulationId === undefined || intent.simulationId === target.simulationId) &&
    (target.accountId === undefined || intent.accountId === target.accountId) &&
    (target.segmentId === undefined || intent.segmentId === target.segmentId)
  );
}
