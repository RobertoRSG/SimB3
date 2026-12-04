import type { Portfolio, Simulation, SimulationRun } from "../domain/types";
import type { TemporalRunViewModel } from "./runViewModel";

export interface CreateTemporalSimulationRunInput {
  simulation: Simulation;
  portfolio: Portfolio;
  temporalRun: TemporalRunViewModel;
  now: Date;
  id: string;
}

export interface RunHistorySummary {
  finalPnl: number;
  minPnl: number;
  maxPnl: number;
}

export interface RunHistoryItem {
  id: string;
  createdAt: string;
  title: string;
  subtitle: string;
  summary: RunHistorySummary | null;
}

export interface RunPreview {
  simulationName: string;
  scenarioName: string;
  portfolioNames: string[];
  baseAsset: string;
  initialPrice: number | null;
  riskFreeRate: number | null;
  summary: RunHistorySummary | null;
  pointCount: number;
}

export function createTemporalSimulationRun({
  simulation,
  portfolio,
  temporalRun,
  now,
  id,
}: CreateTemporalSimulationRunInput): SimulationRun {
  return {
    id,
    simulationId: simulation.id,
    portfolioIds: [portfolio.id],
    type: "temporal",
    createdAt: now.toISOString(),
    parameters: {
      scenarioId: simulation.scenarioId,
      scenarioName: temporalRun.scenarioName,
      simulationName: simulation.name,
      portfolioNames: [portfolio.name],
      baseTicker: simulation.baseAsset.ticker,
      baseName: simulation.baseAsset.name,
      initialPrice: simulation.baseAsset.initialPrice,
      riskFreeRate: temporalRun.riskFreeRate,
      assumptionRevisionId: temporalRun.assumptionRevisionId,
    },
    results: {
      temporal: {
        pricePath: temporalRun.pricePath,
        portfolioValuations: temporalRun.portfolioValuations,
        legValuations: [],
      },
      summary: temporalRun.summary,
    },
  };
}

export function buildRunHistoryItems(
  runs: SimulationRun[],
  simulationId: string,
): RunHistoryItem[] {
  return [...runs]
    .filter((run) => run.simulationId === simulationId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map((run) => ({
      id: run.id,
      createdAt: run.createdAt,
      title: getStringParameter(run, "scenarioName") ?? "Execucao temporal",
      subtitle: getPortfolioNames(run).join(", ") || "Carteira sem nome",
      summary: getRunSummary(run),
    }));
}

export function getRunPreview(run: SimulationRun | null): RunPreview | null {
  if (!run) {
    return null;
  }

  const baseTicker = getStringParameter(run, "baseTicker");
  const baseName = getStringParameter(run, "baseName");
  const temporal = run.results.temporal;

  return {
    simulationName: getStringParameter(run, "simulationName") ?? "Simulacao sem nome",
    scenarioName: getStringParameter(run, "scenarioName") ?? "Cenario nao informado",
    portfolioNames: getPortfolioNames(run),
    baseAsset: [baseTicker, baseName].filter(Boolean).join(" - "),
    initialPrice: getNumberParameter(run, "initialPrice"),
    riskFreeRate: getNumberParameter(run, "riskFreeRate"),
    summary: getRunSummary(run),
    pointCount: temporal?.pricePath.length ?? 0,
  };
}

export function findRunById(runs: SimulationRun[], runId: string | null): SimulationRun | null {
  if (!runId) {
    return null;
  }

  return runs.find((run) => run.id === runId) ?? null;
}

export function findSelectedRunForSimulation(
  runs: SimulationRun[],
  simulationId: string,
  selectedRunId: string | null,
): SimulationRun | null {
  const simulationRuns = buildRunHistoryItems(runs, simulationId);
  const selectedRun = runs.find(
    (run) => run.id === selectedRunId && run.simulationId === simulationId,
  );

  return selectedRun ?? findRunById(runs, simulationRuns[0]?.id ?? null);
}

function getStringParameter(run: SimulationRun, key: string): string | null {
  const value = run.parameters[key];
  return typeof value === "string" ? value : null;
}

function getNumberParameter(run: SimulationRun, key: string): number | null {
  const value = run.parameters[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function getPortfolioNames(run: SimulationRun): string[] {
  const value = run.parameters.portfolioNames;

  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((name): name is string => typeof name === "string" && name.length > 0);
}

function getRunSummary(run: SimulationRun): RunHistorySummary | null {
  const summary = run.results.summary;

  if (!isRecord(summary)) {
    return null;
  }

  const { finalPnl, minPnl, maxPnl } = summary;

  if (
    typeof finalPnl !== "number" ||
    typeof minPnl !== "number" ||
    typeof maxPnl !== "number"
  ) {
    return null;
  }

  return { finalPnl, minPnl, maxPnl };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
