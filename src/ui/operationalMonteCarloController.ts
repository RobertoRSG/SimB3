import type {
  OperationalMonteCarloInput,
  OperationalMonteCarloResult,
} from "../analysis/operationalMonteCarlo";
import type {
  OperationalMonteCarloWorkerCommand,
  OperationalMonteCarloWorkerEvent,
} from "../analysis/operationalMonteCarloWorkerProtocol";

export type OperationalAnalysisState =
  | { status: "idle" }
  | { status: "empty"; message: string }
  | {
      status: "running";
      requestId: string;
      progress: number;
      previous: OperationalMonteCarloResult | null;
    }
  | {
      status: "ready";
      fingerprint: string;
      result: OperationalMonteCarloResult;
    }
  | {
      status: "stale";
      fingerprint: string;
      result: OperationalMonteCarloResult;
    }
  | {
      status: "error";
      message: string;
      previous: OperationalMonteCarloResult | null;
    };

export interface OperationalMonteCarloWorkerPort {
  postMessage(command: OperationalMonteCarloWorkerCommand): void;
  addEventListener(type: string, listener: EventListener): void;
  removeEventListener(type: string, listener: EventListener): void;
  terminate(): void;
}

interface OperationalMonteCarloRequest {
  fingerprint: string;
  input: OperationalMonteCarloInput;
}

export interface OperationalMonteCarloController {
  getState(): OperationalAnalysisState;
  subscribe(listener: (state: OperationalAnalysisState) => void): () => void;
  run(input: OperationalMonteCarloRequest): string;
  schedule(input: OperationalMonteCarloRequest): void;
  updateFingerprint(fingerprint: string): void;
  setEmpty(message: string): void;
  setError(message: string): void;
  cancel(): void;
  dispose(): void;
}

interface CompletedResult {
  fingerprint: string;
  result: OperationalMonteCarloResult;
}

const DEFAULT_DEBOUNCE_MS = 75;
const WORKER_FACTORY_ERROR =
  "Não foi possível iniciar o worker da análise operacional.";
const WORKER_POST_ERROR = "Não foi possível enviar a análise ao worker.";
const WORKER_RUNTIME_ERROR = "Worker interrompido durante a análise operacional.";
const WORKER_MESSAGE_ERROR = "Worker retornou uma mensagem inválida.";

export function createOperationalMonteCarloWorker(): OperationalMonteCarloWorkerPort {
  return new Worker(
    new URL("../workers/operationalMonteCarlo.worker.ts", import.meta.url),
    { type: "module" },
  ) as OperationalMonteCarloWorkerPort;
}

export function createOperationalMonteCarloController(options: {
  workerFactory?: () => OperationalMonteCarloWorkerPort;
  createRequestId?: () => string;
  debounceMs?: number;
  scheduleTask?: (callback: () => void, delayMs: number) => unknown;
  cancelScheduledTask?: (handle: unknown) => void;
} = {}): OperationalMonteCarloController {
  const workerFactory = options.workerFactory ?? createOperationalMonteCarloWorker;
  const createRequestId = options.createRequestId ?? defaultRequestId;
  const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const scheduleTask = options.scheduleTask ?? defaultScheduleTask;
  const cancelScheduledTask =
    options.cancelScheduledTask ?? defaultCancelScheduledTask;
  const listeners = new Set<(state: OperationalAnalysisState) => void>();
  let state: OperationalAnalysisState = { status: "idle" };
  let worker: OperationalMonteCarloWorkerPort | null = null;
  let activeRequestId: string | null = null;
  let activeFingerprint: string | null = null;
  let lastCompleted: CompletedResult | null = null;
  let scheduledHandle: unknown | null = null;
  let scheduledFingerprint: string | null = null;
  let disposed = false;

  const publish = (nextState: OperationalAnalysisState) => {
    state = nextState;
    for (const listener of listeners) {
      listener(state);
    }
  };

  const publishError = (message: string) => {
    activeRequestId = null;
    activeFingerprint = null;
    publish({
      status: "error",
      message,
      previous: lastCompleted?.result ?? null,
    });
  };

  const handleMessage: EventListener = (rawEvent) => {
    const workerEvent = (
      rawEvent as MessageEvent<OperationalMonteCarloWorkerEvent>
    ).data;
    if (workerEvent.requestId !== activeRequestId) {
      return;
    }

    if (workerEvent.type === "progress") {
      if (state.status !== "running") {
        return;
      }
      const progress =
        workerEvent.total <= 0
          ? state.progress
          : Math.min(
              1,
              Math.max(
                state.progress,
                workerEvent.completed / workerEvent.total,
              ),
            );
      publish({ ...state, progress });
      return;
    }

    const completedFingerprint = activeFingerprint;
    activeRequestId = null;
    activeFingerprint = null;
    if (workerEvent.type === "success") {
      if (completedFingerprint === null) {
        return;
      }
      lastCompleted = {
        fingerprint: completedFingerprint,
        result: workerEvent.result,
      };
      publish({
        status: "ready",
        fingerprint: completedFingerprint,
        result: workerEvent.result,
      });
      return;
    }

    publish({
      status: "error",
      message: workerEvent.message,
      previous: lastCompleted?.result ?? null,
    });
  };

  const handleWorkerError: EventListener = () => {
    releaseWorker();
    publishError(WORKER_RUNTIME_ERROR);
  };

  const handleWorkerMessageError: EventListener = () => {
    releaseWorker();
    publishError(WORKER_MESSAGE_ERROR);
  };

  const attachWorker = (candidate: OperationalMonteCarloWorkerPort) => {
    candidate.addEventListener("message", handleMessage);
    candidate.addEventListener("error", handleWorkerError);
    candidate.addEventListener("messageerror", handleWorkerMessageError);
  };

  const detachWorker = (candidate: OperationalMonteCarloWorkerPort) => {
    candidate.removeEventListener("message", handleMessage);
    candidate.removeEventListener("error", handleWorkerError);
    candidate.removeEventListener("messageerror", handleWorkerMessageError);
  };

  function releaseWorker(): void {
    if (worker === null) return;
    const currentWorker = worker;
    worker = null;
    detachWorker(currentWorker);
    currentWorker.terminate();
  }

  const requireWorker = (): OperationalMonteCarloWorkerPort | null => {
    if (worker !== null) return worker;
    let candidate: OperationalMonteCarloWorkerPort | null = null;
    try {
      candidate = workerFactory();
      attachWorker(candidate);
      worker = candidate;
      return worker;
    } catch {
      if (candidate !== null) {
        try {
          detachWorker(candidate);
          candidate.terminate();
        } catch {
          // A factory/port is already unusable; the controller remains retryable.
        }
      }
      worker = null;
      publishError(WORKER_FACTORY_ERROR);
      return null;
    }
  };

  const cancelScheduled = () => {
    if (scheduledHandle !== null) {
      cancelScheduledTask(scheduledHandle);
      scheduledHandle = null;
      scheduledFingerprint = null;
    }
  };

  const cancelActive = (reportFailure = true): boolean => {
    if (activeRequestId === null) return true;
    const requestId = activeRequestId;
    activeRequestId = null;
    activeFingerprint = null;
    if (worker === null) return true;
    try {
      worker.postMessage({ type: "cancel", requestId });
    } catch {
      releaseWorker();
      if (reportFailure) {
        publishError(WORKER_POST_ERROR);
      }
      return false;
    }
    return true;
  };

  const startRequest = (
    request: OperationalMonteCarloRequest,
    force: boolean,
  ): string | null => {
    if (disposed) {
      throw new Error("Operational Monte Carlo controller has been disposed.");
    }
    cancelScheduled();
    if (!force) {
      if (activeFingerprint === request.fingerprint) {
        return activeRequestId;
      }
      if (
        lastCompleted?.fingerprint === request.fingerprint &&
        state.status === "ready"
      ) {
        return null;
      }
    }

    cancelActive(false);
    const requestId = createRequestId();
    activeRequestId = requestId;
    activeFingerprint = request.fingerprint;
    publish({
      status: "running",
      requestId,
      progress: 0,
      previous: lastCompleted?.result ?? null,
    });

    const currentWorker = requireWorker();
    if (currentWorker === null) {
      return requestId;
    }
    try {
      currentWorker.postMessage({ type: "run", requestId, input: request.input });
    } catch {
      releaseWorker();
      publishError(WORKER_POST_ERROR);
    }
    return requestId;
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    run: (request) => startRequest(request, true) as string,
    schedule: (request) => {
      if (disposed) {
        throw new Error("Operational Monte Carlo controller has been disposed.");
      }
      if (
        activeFingerprint === request.fingerprint ||
        (lastCompleted?.fingerprint === request.fingerprint &&
          state.status === "ready")
      ) {
        cancelScheduled();
        return;
      }
      if (scheduledFingerprint === request.fingerprint) {
        return;
      }
      cancelScheduled();
      scheduledFingerprint = request.fingerprint;
      scheduledHandle = scheduleTask(() => {
        scheduledHandle = null;
        scheduledFingerprint = null;
        startRequest(request, false);
      }, debounceMs);
    },
    updateFingerprint: (fingerprint) => {
      if (activeFingerprint === fingerprint) {
        return;
      }
      if (
        lastCompleted?.fingerprint === fingerprint &&
        state.status === "ready"
      ) {
        cancelScheduled();
        return;
      }
      if (activeFingerprint !== null) {
        if (!cancelActive()) return;
      }
      if (
        scheduledFingerprint !== null &&
        scheduledFingerprint !== fingerprint
      ) {
        cancelScheduled();
      }
      if (lastCompleted !== null) {
        const status =
          lastCompleted.fingerprint === fingerprint ? "ready" : "stale";
        if (
          state.status === status &&
          state.fingerprint === lastCompleted.fingerprint &&
          state.result === lastCompleted.result
        ) {
          return;
        }
        publish({
          status,
          fingerprint: lastCompleted.fingerprint,
          result: lastCompleted.result,
        });
      } else if (state.status === "running") {
        publish({ status: "idle" });
      }
    },
    setEmpty: (message) => {
      cancelScheduled();
      cancelActive(false);
      if (state.status !== "empty" || state.message !== message) {
        publish({ status: "empty", message });
      }
    },
    setError: (message) => {
      cancelScheduled();
      cancelActive(false);
      const previous = lastCompleted?.result ?? null;
      if (
        state.status !== "error" ||
        state.message !== message ||
        state.previous !== previous
      ) {
        publish({ status: "error", message, previous });
      }
    },
    cancel: () => {
      cancelScheduled();
      const wasRunning = activeRequestId !== null;
      const cancelledFingerprint = activeFingerprint;
      if (!cancelActive()) return;
      if (wasRunning) {
        publish(
          lastCompleted === null
            ? { status: "idle" }
            : {
                status:
                  lastCompleted.fingerprint === cancelledFingerprint
                    ? "ready"
                    : "stale",
                fingerprint: lastCompleted.fingerprint,
                result: lastCompleted.result,
              },
        );
      }
    },
    dispose: () => {
      if (disposed) return;
      cancelScheduled();
      cancelActive(false);
      releaseWorker();
      listeners.clear();
      disposed = true;
    },
  };
}

function defaultRequestId(): string {
  return `operational-monte-carlo-${crypto.randomUUID()}`;
}

function defaultScheduleTask(
  callback: () => void,
  delayMs: number,
): ReturnType<typeof setTimeout> {
  return setTimeout(callback, delayMs);
}

function defaultCancelScheduledTask(handle: unknown): void {
  clearTimeout(handle as ReturnType<typeof setTimeout>);
}
