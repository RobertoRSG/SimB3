import { createLocalId } from "../domain/ids";
import type { SimulatedAccount, TimelineEvent } from "./accountTypes";

export function createSimulatedAccount({
  simulationId,
  initialCapital,
  createdAt = new Date().toISOString(),
}: {
  simulationId: string;
  initialCapital: number;
  createdAt?: string;
}): SimulatedAccount {
  const normalizedInitialCapital = normalizeInitialCapital(initialCapital);

  return {
    id: createLocalId("account"),
    simulationId,
    name: "Carteira simulada",
    initialCapital: normalizedInitialCapital,
    cashBalance: normalizedInitialCapital,
    currentDay: 0,
    positions: [],
    createdAt,
    updatedAt: createdAt,
  };
}

export function createInitialAccountEvent({
  simulationId,
  accountId,
  initialCapital,
  createdAt = new Date().toISOString(),
}: {
  simulationId: string;
  accountId: string;
  initialCapital: number;
  createdAt?: string;
}): TimelineEvent {
  const normalizedInitialCapital = normalizeInitialCapital(initialCapital);

  return {
    id: createLocalId("event"),
    simulationId,
    accountId,
    day: 0,
    kind: "account_created",
    label: "Capital inicial definido",
    detail: `Saldo inicial de ${normalizedInitialCapital.toFixed(2)} definido para simulação.`,
    cashImpact: normalizedInitialCapital,
    portfolioValueAfter: normalizedInitialCapital,
    createdAt,
    metadata: { initialCapital: normalizedInitialCapital },
  };
}

function normalizeInitialCapital(initialCapital: number): number {
  if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
    throw new Error("Initial capital must be greater than zero.");
  }

  const normalizedInitialCapital = roundCurrency(initialCapital);

  if (normalizedInitialCapital <= 0) {
    throw new Error("Initial capital must be greater than zero.");
  }

  return normalizedInitialCapital;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
