import { useCallback, useEffect, useRef, useState } from "react";
import type { OperationalMonteCarloInput } from "../analysis/operationalMonteCarlo";
import {
  createOperationalMonteCarloController,
  type OperationalAnalysisState,
  type OperationalMonteCarloController,
} from "./operationalMonteCarloController";

export interface UseOperationalMonteCarloInput {
  enabled: boolean;
  fingerprint: string;
  input: OperationalMonteCarloInput | null;
  emptyMessage?: string;
  preparationError?: string | null;
}

export interface UseOperationalMonteCarloResult {
  state: OperationalAnalysisState;
  recalculate: () => void;
}

export interface OperationalMonteCarloControllerSnapshot {
  enabled: boolean;
  fingerprint: string;
  input: OperationalMonteCarloInput | null;
  emptyMessage: string;
  preparationError: string | null;
}

export function synchronizeOperationalMonteCarloController(
  controller: OperationalMonteCarloController,
  snapshot: OperationalMonteCarloControllerSnapshot,
): void {
  if (!snapshot.enabled) {
    controller.cancel();
    return;
  }
  controller.updateFingerprint(snapshot.fingerprint);
  if (snapshot.preparationError !== null) {
    controller.setError(snapshot.preparationError);
    return;
  }
  if (snapshot.input === null) {
    controller.setEmpty(snapshot.emptyMessage);
    return;
  }
  controller.schedule({
    fingerprint: snapshot.fingerprint,
    input: snapshot.input,
  });
}

export function useOperationalMonteCarlo({
  enabled,
  fingerprint,
  input,
  emptyMessage = "Monte uma posicao para executar a analise Monte Carlo operacional.",
  preparationError = null,
}: UseOperationalMonteCarloInput): UseOperationalMonteCarloResult {
  const controllerRef = useRef<OperationalMonteCarloController | null>(null);
  const latestRef = useRef({
    enabled,
    fingerprint,
    input,
    emptyMessage,
    preparationError,
  });
  latestRef.current = {
    enabled,
    fingerprint,
    input,
    emptyMessage,
    preparationError,
  };
  const [state, setState] = useState<OperationalAnalysisState>({ status: "idle" });
  const isEmpty = input === null;

  useEffect(() => {
    const controller = createOperationalMonteCarloController();
    controllerRef.current = controller;
    setState(controller.getState());
    const unsubscribe = controller.subscribe(setState);
    return () => {
      unsubscribe();
      controller.dispose();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const controller = controllerRef.current;
    if (controller === null) return;
    synchronizeOperationalMonteCarloController(controller, latestRef.current);
  }, [enabled, fingerprint, isEmpty, preparationError]);

  useEffect(() => {
    const controller = controllerRef.current;
    const latest = latestRef.current;
    if (
      controller !== null &&
      latest.enabled &&
      latest.preparationError === null &&
      latest.input === null
    ) {
      controller.setEmpty(latest.emptyMessage);
    }
  }, [emptyMessage, enabled, isEmpty, preparationError]);

  const recalculate = useCallback(() => {
    const controller = controllerRef.current;
    if (controller === null) return;
    const latest = latestRef.current;
    if (!latest.enabled) return;
    if (latest.preparationError !== null) {
      controller.setError(latest.preparationError);
      return;
    }
    if (latest.input === null) {
      controller.setEmpty(latest.emptyMessage);
      return;
    }
    controller.run({
      fingerprint: latest.fingerprint,
      input: latest.input,
    });
  }, []);

  return { state, recalculate };
}
