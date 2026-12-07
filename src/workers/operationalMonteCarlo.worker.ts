/// <reference lib="webworker" />

import { runOperationalMonteCarloInBatches } from "../analysis/operationalMonteCarloWorkerRuntime";
import type {
  OperationalMonteCarloWorkerCommand,
  OperationalMonteCarloWorkerEvent,
} from "../analysis/operationalMonteCarloWorkerProtocol";

const workerScope = self as DedicatedWorkerGlobalScope;
const activeRequestIds = new Set<string>();
const cancelledRequestIds = new Set<string>();

workerScope.addEventListener(
  "message",
  (event: MessageEvent<OperationalMonteCarloWorkerCommand>) => {
    const command = event.data;
    if (command.type === "cancel") {
      if (activeRequestIds.has(command.requestId)) {
        cancelledRequestIds.add(command.requestId);
      }
      return;
    }

    cancelledRequestIds.delete(command.requestId);
    activeRequestIds.add(command.requestId);
    void runCommand(command);
  },
);

async function runCommand(
  command: Extract<OperationalMonteCarloWorkerCommand, { type: "run" }>,
): Promise<void> {
  try {
    await runOperationalMonteCarloInBatches({
      requestId: command.requestId,
      input: command.input,
      isCancelled: () => cancelledRequestIds.has(command.requestId),
      emit: (event) => workerScope.postMessage(event),
    });
  } catch (error) {
    if (!cancelledRequestIds.has(command.requestId)) {
      const event: OperationalMonteCarloWorkerEvent = {
        type: "failure",
        requestId: command.requestId,
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível concluir a análise Monte Carlo operacional.",
      };
      workerScope.postMessage(event);
    }
  } finally {
    activeRequestIds.delete(command.requestId);
    cancelledRequestIds.delete(command.requestId);
  }
}

export {};
