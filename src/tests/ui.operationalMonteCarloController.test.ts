import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SimulatedAccount, SimulatedPosition } from "../account/accountTypes";
import {
  runOperationalMonteCarlo,
  type OperationalMonteCarloInput,
} from "../analysis/operationalMonteCarlo";
import type {
  OperationalMonteCarloWorkerCommand,
  OperationalMonteCarloWorkerEvent,
} from "../analysis/operationalMonteCarloWorkerProtocol";
import type { CatalogAsset } from "../catalog/assetCatalog";
import {
  createOperationalMonteCarloController,
  type OperationalMonteCarloWorkerPort,
} from "../ui/operationalMonteCarloController";
import {
  synchronizeOperationalMonteCarloController,
  useOperationalMonteCarlo,
} from "../ui/useOperationalMonteCarlo";

afterEach(() => {
  vi.unstubAllGlobals();
});

class FakeWorker implements OperationalMonteCarloWorkerPort {
  readonly commands: OperationalMonteCarloWorkerCommand[] = [];
  terminated = false;
  postMessageFailure: Error | null = null;
  private readonly listeners = new Map<string, Set<EventListener>>();

  postMessage(command: OperationalMonteCarloWorkerCommand): void {
    if (this.postMessageFailure !== null) {
      throw this.postMessageFailure;
    }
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
    const message = { data: event } as MessageEvent<OperationalMonteCarloWorkerEvent>;
    for (const listener of this.listeners.get("message") ?? []) {
      listener(message as Event);
    }
  }

  emitChannelFailure(type: "error" | "messageerror", message?: string): void {
    const event =
      type === "error"
        ? ({ type, message } as ErrorEvent)
        : ({ type, data: null } as MessageEvent<unknown>);
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event as Event);
    }
  }

  listenerCount(type: "message" | "error" | "messageerror"): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

class TestScheduler {
  private nextId = 0;
  private readonly tasks = new Map<number, () => void>();

  schedule = (callback: () => void, _delayMs: number): number => {
    const id = ++this.nextId;
    this.tasks.set(id, callback);
    return id;
  };

  cancel = (id: unknown): void => {
    this.tasks.delete(id as number);
  };

  flush(): void {
    const tasks = [...this.tasks.entries()];
    this.tasks.clear();
    for (const [, callback] of tasks) {
      callback();
    }
  }

  get pendingCount(): number {
    return this.tasks.size;
  }
}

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

function setupController() {
  const worker = new FakeWorker();
  const scheduler = new TestScheduler();
  let nextId = 0;
  const controller = createOperationalMonteCarloController({
    workerFactory: () => worker,
    createRequestId: () => `request-${++nextId}`,
    scheduleTask: scheduler.schedule,
    cancelScheduledTask: scheduler.cancel,
  });
  return { controller, worker, scheduler };
}

describe("operational Monte Carlo controller", () => {
  it("keeps progress monotonic and ignores events from an inactive request", () => {
    const { controller, worker } = setupController();
    const input = buildInput();
    const firstRequestId = controller.run({ fingerprint: "fingerprint-1", input });

    worker.emit({
      type: "progress",
      requestId: firstRequestId,
      completed: 200,
      total: 500,
    });
    worker.emit({
      type: "progress",
      requestId: firstRequestId,
      completed: 100,
      total: 500,
    });
    expect(controller.getState()).toMatchObject({
      status: "running",
      requestId: firstRequestId,
      progress: 0.4,
    });

    const secondRequestId = controller.run({ fingerprint: "fingerprint-2", input });
    worker.emit({
      type: "success",
      requestId: firstRequestId,
      result: runOperationalMonteCarlo(input),
    });

    expect(secondRequestId).not.toBe(firstRequestId);
    expect(controller.getState()).toMatchObject({
      status: "running",
      requestId: secondRequestId,
      progress: 0,
    });
    expect(worker.commands).toContainEqual({
      type: "cancel",
      requestId: firstRequestId,
    });
  });

  it("marks a completed result stale when its fingerprint changes", () => {
    const { controller, worker } = setupController();
    const input = buildInput();
    const result = runOperationalMonteCarlo(input);
    const requestId = controller.run({ fingerprint: "fingerprint-1", input });

    worker.emit({ type: "success", requestId, result });
    expect(controller.getState()).toEqual({
      status: "ready",
      fingerprint: "fingerprint-1",
      result,
    });

    controller.updateFingerprint("fingerprint-2");
    expect(controller.getState()).toEqual({
      status: "stale",
      fingerprint: "fingerprint-1",
      result,
    });
  });

  it("moves a ready revision through stale and recalculation when assumptions change", () => {
    const { controller, worker, scheduler } = setupController();
    const initialInput = buildInput();
    const customizedInput = {
      ...initialInput,
      assets: initialInput.assets.map((asset) => ({
        ...asset,
        volatilityAnnual: 0.58,
        driftAnnual: -0.04,
      })),
      riskFreeRate: 0.037,
    };
    const initialResult = runOperationalMonteCarlo(initialInput);
    const initialRequestId = controller.run({
      fingerprint: "revision-initial:fingerprint",
      input: initialInput,
    });
    worker.emit({ type: "success", requestId: initialRequestId, result: initialResult });

    controller.updateFingerprint("revision-customized:fingerprint");
    controller.schedule({
      fingerprint: "revision-customized:fingerprint",
      input: customizedInput,
    });
    expect(controller.getState()).toMatchObject({
      status: "stale",
      fingerprint: "revision-initial:fingerprint",
      result: initialResult,
    });

    scheduler.flush();
    expect(controller.getState()).toMatchObject({ status: "running" });
    const recalculationRequestId = (
      [...worker.commands].reverse().find((command) => command.type === "run") as Extract<
        OperationalMonteCarloWorkerCommand,
        { type: "run" }
      >
    ).requestId;
    const customizedResult = runOperationalMonteCarlo(customizedInput);
    worker.emit({
      type: "success",
      requestId: recalculationRequestId,
      result: customizedResult,
    });

    expect(controller.getState()).toEqual({
      status: "ready",
      fingerprint: "revision-customized:fingerprint",
      result: customizedResult,
    });
  });

  it("creates a new request on retry and preserves the previous result on failure", () => {
    const { controller, worker } = setupController();
    const input = buildInput();
    const previous = runOperationalMonteCarlo(input);
    const firstRequestId = controller.run({ fingerprint: "fingerprint-1", input });
    worker.emit({ type: "success", requestId: firstRequestId, result: previous });

    const failedRequestId = controller.run({ fingerprint: "fingerprint-2", input });
    worker.emit({
      type: "failure",
      requestId: failedRequestId,
      message: "Falha controlada",
    });
    expect(controller.getState()).toEqual({
      status: "error",
      message: "Falha controlada",
      previous,
    });

    const retryRequestId = controller.run({ fingerprint: "fingerprint-2", input });
    expect(retryRequestId).not.toBe(failedRequestId);
    expect(controller.getState()).toEqual({
      status: "running",
      requestId: retryRequestId,
      progress: 0,
      previous,
    });
  });

  it("cancels an active request and terminates the worker on dispose", () => {
    const { controller, worker } = setupController();
    const requestId = controller.run({
      fingerprint: "fingerprint-1",
      input: buildInput(),
    });

    controller.dispose();

    expect(worker.commands[worker.commands.length - 1]).toEqual({
      type: "cancel",
      requestId,
    });
    expect(worker.terminated).toBe(true);
    expect(worker.listenerCount("message")).toBe(0);
    expect(worker.listenerCount("error")).toBe(0);
    expect(worker.listenerCount("messageerror")).toBe(0);
  });

  it("keeps a valid previous result ready when cancelling a recalculation of the same fingerprint", () => {
    const { controller, worker } = setupController();
    const input = buildInput();
    const result = runOperationalMonteCarlo(input);
    const firstRequestId = controller.run({ fingerprint: "fingerprint-1", input });
    worker.emit({ type: "success", requestId: firstRequestId, result });
    controller.run({ fingerprint: "fingerprint-1", input });

    controller.cancel();

    expect(controller.getState()).toEqual({
      status: "ready",
      fingerprint: "fingerprint-1",
      result,
    });
  });

  it("cancels active work when the analysis becomes hidden", () => {
    const { controller, worker } = setupController();
    const input = buildInput();
    const requestId = controller.run({ fingerprint: "fingerprint-1", input });

    synchronizeOperationalMonteCarloController(controller, {
      enabled: false,
      fingerprint: "fingerprint-1",
      input,
      emptyMessage: "Sem posicoes.",
      preparationError: null,
    });

    expect(worker.commands[worker.commands.length - 1]).toEqual({
      type: "cancel",
      requestId,
    });
    expect(controller.getState()).toEqual({ status: "idle" });
  });

  it("publishes a safe preparation error without starting new worker work", () => {
    const { controller, worker } = setupController();
    const input = buildInput();
    const previous = runOperationalMonteCarlo(input);
    const requestId = controller.run({ fingerprint: "fingerprint-1", input });
    worker.emit({ type: "success", requestId, result: previous });
    const commandCount = worker.commands.length;

    synchronizeOperationalMonteCarloController(controller, {
      enabled: true,
      fingerprint: "operational-risk-invalid",
      input: null,
      emptyMessage: "Sem posicoes.",
      preparationError: "Não foi possível preparar a analise.",
    });

    expect(worker.commands).toHaveLength(commandCount);
    expect(controller.getState()).toEqual({
      status: "error",
      message: "Não foi possível preparar a analise.",
      previous,
    });
  });

  it("does not create a worker for a preparation error", () => {
    let workerCreations = 0;
    const controller = createOperationalMonteCarloController({
      workerFactory: () => {
        workerCreations += 1;
        return new FakeWorker();
      },
    });

    synchronizeOperationalMonteCarloController(controller, {
      enabled: true,
      fingerprint: "operational-risk-invalid",
      input: null,
      emptyMessage: "Sem posicoes.",
      preparationError:
        "Contrato contract-held nao foi encontrado. Revise ou remova a posicao de opcao e recalcule.",
    });

    expect(workerCreations).toBe(0);
    expect(controller.getState()).toMatchObject({ status: "error" });
  });

  it("does not create a worker during render before effects commit", () => {
    let workerCreations = 0;
    vi.stubGlobal(
      "Worker",
      class {
        constructor() {
          workerCreations += 1;
        }

        postMessage(): void {}
        addEventListener(): void {}
        removeEventListener(): void {}
        terminate(): void {}
      },
    );

    function HookHarness() {
      useOperationalMonteCarlo({
        enabled: false,
        fingerprint: "fingerprint-1",
        input: buildInput(),
      });
      return createElement("div");
    }

    renderToString(createElement(HookHarness));

    expect(workerCreations).toBe(0);
  });

  it("does not rerun a ready result when the fingerprint remains valid", () => {
    const { controller, worker, scheduler } = setupController();
    const input = buildInput();
    const result = runOperationalMonteCarlo(input);
    const requestId = controller.run({ fingerprint: "fingerprint-1", input });
    worker.emit({ type: "success", requestId, result });
    const commandCount = worker.commands.length;

    controller.updateFingerprint("fingerprint-1");
    controller.schedule({ fingerprint: "fingerprint-1", input });
    scheduler.flush();

    expect(worker.commands).toHaveLength(commandCount);
    expect(controller.getState()).toEqual({
      status: "ready",
      fingerprint: "fingerprint-1",
      result,
    });
  });

  it("coalesces an equivalent scheduled or running request", () => {
    const { controller, worker, scheduler } = setupController();
    const input = buildInput();

    controller.schedule({ fingerprint: "fingerprint-1", input });
    controller.schedule({ fingerprint: "fingerprint-1", input });
    expect(scheduler.pendingCount).toBe(1);
    expect(worker.commands).toHaveLength(0);

    scheduler.flush();
    const running = controller.getState();
    expect(running).toMatchObject({ status: "running", requestId: "request-1" });
    expect(worker.commands).toHaveLength(1);

    controller.updateFingerprint("fingerprint-1");
    controller.schedule({ fingerprint: "fingerprint-1", input });
    scheduler.flush();

    expect(controller.getState()).toEqual(running);
    expect(worker.commands).toHaveLength(1);
  });

  it("debounces a changed fingerprint, cancels superseded work, and keeps explicit runs immediate", () => {
    const { controller, worker, scheduler } = setupController();
    const input = buildInput();
    const previous = runOperationalMonteCarlo(input);
    const initialRequestId = controller.run({ fingerprint: "fingerprint-1", input });
    worker.emit({ type: "success", requestId: initialRequestId, result: previous });

    controller.updateFingerprint("fingerprint-2");
    controller.schedule({ fingerprint: "fingerprint-2", input });
    expect(controller.getState()).toEqual({
      status: "stale",
      fingerprint: "fingerprint-1",
      result: previous,
    });
    expect(scheduler.pendingCount).toBe(1);

    controller.updateFingerprint("fingerprint-3");
    controller.schedule({ fingerprint: "fingerprint-3", input });
    expect(scheduler.pendingCount).toBe(1);
    scheduler.flush();
    expect(worker.commands[worker.commands.length - 1]).toMatchObject({
      type: "run",
      requestId: "request-2",
    });

    controller.cancel();
    controller.schedule({ fingerprint: "fingerprint-3", input });
    const commandCount = worker.commands.length;
    const explicitRequestId = controller.run({ fingerprint: "fingerprint-3", input });

    expect(scheduler.pendingCount).toBe(0);
    expect(explicitRequestId).toBe("request-3");
    expect(worker.commands).toHaveLength(commandCount + 1);
  });

  it("turns a worker factory failure into a recoverable error", () => {
    const worker = new FakeWorker();
    let attempts = 0;
    const controller = createOperationalMonteCarloController({
      workerFactory: () => {
        attempts += 1;
        if (attempts === 1) throw new Error("factory detail");
        return worker;
      },
      createRequestId: () => `request-${attempts}`,
    });

    controller.run({ fingerprint: "fingerprint-1", input: buildInput() });
    expect(controller.getState()).toEqual({
      status: "error",
      message: "Não foi possível iniciar o worker da análise operacional.",
      previous: null,
    });

    controller.run({ fingerprint: "fingerprint-1", input: buildInput() });
    expect(attempts).toBe(2);
    expect(worker.commands).toHaveLength(1);
    expect(controller.getState()).toMatchObject({ status: "running" });
  });

  it("discards a worker after postMessage throws and recreates it on retry", () => {
    const brokenWorker = new FakeWorker();
    brokenWorker.postMessageFailure = new Error("clone failed");
    const replacementWorker = new FakeWorker();
    const workers = [brokenWorker, replacementWorker];
    const controller = createOperationalMonteCarloController({
      workerFactory: () => workers.shift() as FakeWorker,
      createRequestId: (() => {
        let id = 0;
        return () => `request-${++id}`;
      })(),
    });

    controller.run({ fingerprint: "fingerprint-1", input: buildInput() });
    expect(controller.getState()).toEqual({
      status: "error",
      message: "Não foi possível enviar a análise ao worker.",
      previous: null,
    });
    expect(brokenWorker.terminated).toBe(true);
    expect(brokenWorker.listenerCount("message")).toBe(0);

    controller.run({ fingerprint: "fingerprint-1", input: buildInput() });
    expect(replacementWorker.commands).toHaveLength(1);
    expect(controller.getState()).toMatchObject({ status: "running" });
  });

  it("reports a postMessage failure while cancelling and preserves the previous result", () => {
    const { controller, worker } = setupController();
    const input = buildInput();
    const previous = runOperationalMonteCarlo(input);
    const firstRequestId = controller.run({ fingerprint: "fingerprint-1", input });
    worker.emit({ type: "success", requestId: firstRequestId, result: previous });
    controller.run({ fingerprint: "fingerprint-2", input });
    worker.postMessageFailure = new Error("cancel failed");

    controller.cancel();

    expect(controller.getState()).toEqual({
      status: "error",
      message: "Não foi possível enviar a análise ao worker.",
      previous,
    });
    expect(worker.terminated).toBe(true);
  });

  it.each([
    ["error" as const, "Worker interrompido durante a analise operacional."],
    ["messageerror" as const, "Worker retornou uma mensagem invalida."],
  ])("recovers from worker %s by recreating the channel and preserving the last result", (type, message) => {
    const firstWorker = new FakeWorker();
    const replacementWorker = new FakeWorker();
    const workers = [firstWorker, replacementWorker];
    let nextId = 0;
    const controller = createOperationalMonteCarloController({
      workerFactory: () => workers.shift() as FakeWorker,
      createRequestId: () => `request-${++nextId}`,
    });
    const input = buildInput();
    const previous = runOperationalMonteCarlo(input);
    const firstRequestId = controller.run({ fingerprint: "fingerprint-1", input });
    firstWorker.emit({ type: "success", requestId: firstRequestId, result: previous });
    controller.run({ fingerprint: "fingerprint-2", input });

    firstWorker.emitChannelFailure(type, "sensitive transport detail");

    expect(controller.getState()).toEqual({
      status: "error",
      message,
      previous,
    });
    expect(firstWorker.terminated).toBe(true);
    expect(firstWorker.listenerCount("message")).toBe(0);
    expect(firstWorker.listenerCount("error")).toBe(0);
    expect(firstWorker.listenerCount("messageerror")).toBe(0);

    controller.run({ fingerprint: "fingerprint-2", input });
    expect(replacementWorker.commands).toHaveLength(1);
    expect(controller.getState()).toMatchObject({
      status: "running",
      previous,
    });
  });

  it("cancels a pending debounced run on dispose without creating a worker", () => {
    const scheduler = new TestScheduler();
    let factoryCalls = 0;
    const controller = createOperationalMonteCarloController({
      workerFactory: () => {
        factoryCalls += 1;
        return new FakeWorker();
      },
      scheduleTask: scheduler.schedule,
      cancelScheduledTask: scheduler.cancel,
    });
    controller.schedule({ fingerprint: "fingerprint-1", input: buildInput() });

    controller.dispose();
    scheduler.flush();

    expect(scheduler.pendingCount).toBe(0);
    expect(factoryCalls).toBe(0);
  });
});
