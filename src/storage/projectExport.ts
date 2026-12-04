import type { ProjectState } from "../domain/types";
import { createDefaultTradeThesis } from "../domain/factories";
import { normalizeAssumptionRevisions, normalizeSimulation } from "./normalization";
import { assertProjectExport, PROJECT_SCHEMA_VERSION } from "./schema";

export const MAX_PROJECT_IMPORT_BYTES = 50 * 1024 * 1024;

export function assertProjectImportSize(size: number): void {
  if (!Number.isSafeInteger(size) || size < 0 || size > MAX_PROJECT_IMPORT_BYTES) {
    throw new Error("O arquivo de projeto excede o limite de 50 MB.");
  }
}

export function exportProject(
  state: ProjectState,
  exportedAt = new Date().toISOString(),
): string {
  return JSON.stringify(
    {
      schemaVersion: PROJECT_SCHEMA_VERSION,
      exportedAt,
      simulations: state.simulations.map(normalizeSimulation),
      portfolios: state.portfolios,
      runs: state.runs,
      journalEntries: state.journalEntries,
      tradeTheses: state.tradeTheses,
      assumptionRevisions: state.assumptionRevisions,
      simulatedAccounts: state.simulatedAccounts,
      simulatedOrders: state.simulatedOrders,
      pendingOrders: state.pendingOrders,
      timelineEvents: state.timelineEvents,
      accountCheckpoints: state.accountCheckpoints,
      marketSegments: state.marketSegments,
      marketCandles: state.marketCandles,
      dailyAccountSnapshots: state.dailyAccountSnapshots,
      optionContracts: state.optionContracts,
      optionQuotes: state.optionQuotes,
    },
    null,
    2,
  );
}

export function importProject(json: string): ProjectState {
  let parsed: unknown;

  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("Project file must be valid JSON.");
  }

  assertProjectExport(parsed);

  const simulations = parsed.simulations.map(normalizeSimulation);
  const tradeTheses = ensureTradeThesisPerSimulation(simulations, parsed.tradeTheses ?? []);
  const assumptionRevisions = normalizeAssumptionRevisions(
    simulations,
    parsed.assumptionRevisions,
  );

  return {
    simulations,
    portfolios: parsed.portfolios,
    runs: parsed.runs,
    journalEntries: parsed.journalEntries,
    tradeTheses,
    assumptionRevisions,
    simulatedAccounts: (parsed.simulatedAccounts ?? []).map((account) => ({
      ...account,
      positions: account.positions.map(normalizeImportedPosition),
    })),
    simulatedOrders: (parsed.simulatedOrders ?? []).map((order) => ({
      ...order,
      optionContractId: order.optionContractId ?? null,
    })),
    pendingOrders: parsed.pendingOrders ?? [],
    timelineEvents: parsed.timelineEvents ?? [],
    accountCheckpoints: parsed.accountCheckpoints ?? [],
    marketSegments: parsed.marketSegments ?? [],
    marketCandles: parsed.marketCandles ?? [],
    dailyAccountSnapshots: (parsed.dailyAccountSnapshots ?? []).map((snapshot) => ({
      ...snapshot,
      positions: snapshot.positions.map(normalizeImportedPosition),
    })),
    optionContracts: parsed.optionContracts ?? [],
    optionQuotes: parsed.optionQuotes ?? [],
  };
}

function normalizeImportedPosition(
  position: ProjectState["simulatedAccounts"][number]["positions"][number],
): ProjectState["simulatedAccounts"][number]["positions"][number] {
  return {
    ...position,
    optionContractId: position.optionContractId ?? null,
    underlyingTicker: position.underlyingTicker ?? null,
    strike: position.strike ?? null,
    expirationDay: position.expirationDay ?? null,
  };
}

function ensureTradeThesisPerSimulation(
  simulations: ProjectState["simulations"],
  tradeTheses: ProjectState["tradeTheses"],
): ProjectState["tradeTheses"] {
  const thesisSimulationIds = new Set(tradeTheses.map((thesis) => thesis.simulationId));
  const missingDefaultTheses = simulations
    .filter((simulation) => !thesisSimulationIds.has(simulation.id))
    .map(createDefaultTradeThesis);

  return [...tradeTheses, ...missingDefaultTheses];
}
