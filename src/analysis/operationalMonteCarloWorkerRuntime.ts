import {
  buildOperationalMonteCarloResult,
  runOperationalMonteCarloPath,
  type OperationalMonteCarloInput,
} from "./operationalMonteCarlo";
import type { OperationalMonteCarloWorkerEvent } from "./operationalMonteCarloWorkerProtocol";

const DEFAULT_BATCH_SIZE = 100;

export async function runOperationalMonteCarloInBatches(input: {
  requestId: string;
  input: OperationalMonteCarloInput;
  batchSize?: number;
  isCancelled: () => boolean;
  emit: (event: OperationalMonteCarloWorkerEvent) => void;
  yieldControl?: () => Promise<void>;
}): Promise<void> {
  const {
    requestId,
    input: simulationInput,
    isCancelled,
    emit,
    yieldControl = yieldToEventLoop,
  } = input;
  const batchSize = input.batchSize ?? DEFAULT_BATCH_SIZE;
  if (!Number.isSafeInteger(batchSize) || batchSize <= 0) {
    throw new Error("Operational Monte Carlo batch size must be a positive safe integer.");
  }

  const total = simulationInput.parameters.simulationCount;
  const paths = [];
  for (let start = 0; start < total; start += batchSize) {
    if (isCancelled()) return;
    const end = Math.min(total, start + batchSize);
    for (let pathId = start; pathId < end; pathId += 1) {
      paths.push(runOperationalMonteCarloPath(simulationInput, pathId));
    }
    emit({ type: "progress", requestId, completed: end, total });
    await yieldControl();
  }
  if (isCancelled()) return;
  emit({
    type: "success",
    requestId,
    result: buildOperationalMonteCarloResult(simulationInput, paths),
  });
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
