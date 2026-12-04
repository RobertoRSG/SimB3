// @vitest-environment happy-dom

import { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { OperationalMonteCarloInput } from "../analysis/operationalMonteCarlo";
import type {
  OperationalMonteCarloWorkerCommand,
  OperationalMonteCarloWorkerEvent,
} from "../analysis/operationalMonteCarloWorkerProtocol";
import { useOperationalMonteCarlo } from "../ui/useOperationalMonteCarlo";

beforeAll(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

class MountedWorker {
  readonly commands: OperationalMonteCarloWorkerCommand[] = [];
  terminated = false;
  private readonly listeners = new Map<string, Set<EventListener>>();

  postMessage(command: OperationalMonteCarloWorkerCommand): void {
    this.commands.push(command);
  }

  addEventListener(type: string, listener: EventListener): void {
    const listeners = this.listeners.get(type) ?? new Set<EventListener>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  terminate(): void {
    this.terminated = true;
  }

  emit(event: OperationalMonteCarloWorkerEvent): void {
    for (const listener of this.listeners.get("message") ?? []) {
      listener({ data: event } as MessageEvent<OperationalMonteCarloWorkerEvent>);
    }
  }

  listenerCount(): number {
    return [...this.listeners.values()].reduce(
      (total, listeners) => total + listeners.size,
      0,
    );
  }
}

describe("useOperationalMonteCarlo mounted StrictMode lifecycle", () => {
  it("defers Worker creation until commit, cleans the replay and supports hide/show/unmount", async () => {
    vi.useFakeTimers();
    const workers: MountedWorker[] = [];
    vi.stubGlobal(
      "Worker",
      class extends MountedWorker {
        constructor() {
          super();
          workers.push(this);
        }
      },
    );
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <StrictMode>
          <Harness enabled={true} />
        </StrictMode>,
      );
    });
    expect(workers).toHaveLength(0);

    await act(async () => vi.advanceTimersByTime(75));
    expect(workers).toHaveLength(1);
    expect(workers[0].commands.filter((command) => command.type === "run")).toHaveLength(1);
    expect(container.textContent).toBe("running");

    await act(async () => {
      root.render(
        <StrictMode>
          <Harness enabled={false} />
        </StrictMode>,
      );
    });
    expect(workers[0].commands[workers[0].commands.length - 1]?.type).toBe("cancel");
    expect(workers[0].terminated).toBe(false);
    expect(container.textContent).toBe("idle");

    await act(async () => {
      root.render(
        <StrictMode>
          <Harness enabled={true} />
        </StrictMode>,
      );
    });
    await act(async () => vi.advanceTimersByTime(75));
    expect(workers).toHaveLength(1);
    expect(workers[0].commands.filter((command) => command.type === "run")).toHaveLength(2);
    expect(container.textContent).toBe("running");

    await act(async () => root.unmount());
    expect(workers[0].commands[workers[0].commands.length - 1]?.type).toBe("cancel");
    expect(workers[0].terminated).toBe(true);
    expect(workers[0].listenerCount()).toBe(0);

    const lastRun = [...workers[0].commands]
      .reverse()
      .find((command) => command.type === "run");
    if (lastRun?.type === "run") {
      workers[0].emit({
        type: "progress",
        requestId: lastRun.requestId,
        completed: 500,
        total: 500,
      });
    }
    expect(container.textContent).toBe("");
  });
});

function Harness({ enabled }: { enabled: boolean }) {
  const result = useOperationalMonteCarlo({
    enabled,
    fingerprint: "strict-mode-input",
    input: buildInput(),
  });
  return <span>{result.state.status}</span>;
}

function buildInput(): OperationalMonteCarloInput {
  const asset = {
    ticker: "PETR4",
    name: "PETR4 sintetica",
    class: "stock" as const,
    sector: "Energia",
    syntheticPrice: 32,
    volatilityAnnual: 0.32,
    driftAnnual: 0.06,
    riskProfile: "aggressive" as const,
  };
  return {
    account: {
      id: "account-1",
      simulationId: "simulation-1",
      name: "Carteira operacional",
      initialCapital: 100_000,
      cashBalance: 96_800,
      currentDay: 5,
      positions: [
        {
          id: "position-PETR4",
          accountId: "account-1",
          ticker: asset.ticker,
          name: asset.name,
          assetClass: asset.class,
          sector: asset.sector,
          quantity: 100,
          averagePrice: 32,
          lastPrice: 32,
          volatilityAnnual: asset.volatilityAnnual,
          driftAnnual: asset.driftAnnual,
          openedAtDay: 0,
          updatedAtDay: 5,
          optionContractId: null,
          underlyingTicker: null,
          strike: null,
          expirationDay: null,
        },
      ],
      createdAt: "2026-07-17T12:00:00.000Z",
      updatedAt: "2026-07-17T12:00:00.000Z",
    },
    contracts: [],
    assets: [asset],
    initialPrices: { PETR4: 32 },
    riskFreeRate: 0.105,
    parameters: { simulationCount: 500, seed: 42, durationDays: 30 },
  };
}
