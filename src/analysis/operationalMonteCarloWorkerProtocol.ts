import type {
  OperationalMonteCarloInput,
  OperationalMonteCarloResult,
} from "./operationalMonteCarlo";

export type OperationalMonteCarloWorkerCommand =
  | { type: "run"; requestId: string; input: OperationalMonteCarloInput }
  | { type: "cancel"; requestId: string };

export type OperationalMonteCarloWorkerEvent =
  | { type: "progress"; requestId: string; completed: number; total: number }
  | {
      type: "success";
      requestId: string;
      result: OperationalMonteCarloResult;
    }
  | { type: "failure"; requestId: string; message: string };
