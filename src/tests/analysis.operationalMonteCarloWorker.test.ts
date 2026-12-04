import { afterEach, describe, expect, it, vi } from "vitest";
import type { OperationalMonteCarloInput } from "../analysis/operationalMonteCarlo";
import type { OperationalMonteCarloWorkerCommand } from "../analysis/operationalMonteCarloWorkerProtocol";

const runtime = vi.hoisted(() => ({
  runInBatches: vi.fn(async () => undefined),
}));

vi.mock("../analysis/operationalMonteCarloWorkerRuntime", () => ({
  runOperationalMonteCarloInBatches: runtime.runInBatches,
}));

afterEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("operational Monte Carlo worker request cleanup", () => {
  it("ignores a late cancel after completion without retaining the request id", async () => {
    const nativeSet = globalThis.Set;
    const trackedSets: Array<Set<unknown>> = [];
    class TrackingSet<T> extends nativeSet<T> {
      constructor(values?: readonly T[] | null) {
        super(values);
        trackedSets.push(this as Set<unknown>);
      }
    }
    const captured: {
      messageListener?: (
        event: MessageEvent<OperationalMonteCarloWorkerCommand>,
      ) => void;
    } = {};
    vi.stubGlobal("Set", TrackingSet);
    vi.stubGlobal("self", {
      addEventListener: (
        type: string,
        listener: (event: MessageEvent<OperationalMonteCarloWorkerCommand>) => void,
      ) => {
        if (type === "message") captured.messageListener = listener;
      },
      postMessage: vi.fn(),
    });

    await import("../workers/operationalMonteCarlo.worker");
    vi.stubGlobal("Set", nativeSet);
    const messageListener = captured.messageListener;
    expect(messageListener).toBeDefined();
    if (messageListener === undefined) return;

    const requestId = "completed-before-late-cancel";
    messageListener({
      data: {
        type: "run",
        requestId,
        input: {} as OperationalMonteCarloInput,
      },
    } as MessageEvent<OperationalMonteCarloWorkerCommand>);
    await vi.waitFor(() => expect(runtime.runInBatches).toHaveBeenCalledTimes(1));
    await Promise.resolve();

    messageListener({
      data: { type: "cancel", requestId },
    } as MessageEvent<OperationalMonteCarloWorkerCommand>);

    expect(trackedSets.some((set) => set.has(requestId))).toBe(false);
  });
});
