import type { AssetClass, Leg, Portfolio, PortfolioValuationPoint, Simulation } from "../domain/types";
import {
  calculateOptionExerciseValue,
  compareExerciseAndClose,
} from "../pricing/exerciseComparison";
import { valueLegAtDay } from "../pricing/markToMarket";
import type { PricePoint } from "../simulation/scenarioTypes";

export interface OperationalReplayInput {
  simulation: Simulation;
  portfolio: Portfolio;
  pricePath: PricePoint[];
  portfolioValuations: PortfolioValuationPoint[];
  selectedDay: number;
}

export interface ReplayMarker {
  id: "start" | "worst" | "final";
  label: string;
  day: number;
}

export interface ReplayStrikeSummary {
  strike: number;
  distanceAmount: number;
  distancePercent: number;
  relation: "above" | "below" | "near";
  label: string;
}

export interface ReplayExerciseSummary {
  status: "no-options" | "has-options";
  label: string;
  exerciseValue: number;
  closeValue: number;
  difference: number;
  rows: Array<{
    legId: string;
    label: string;
    exerciseValue: number;
    closeValue: number;
    difference: number;
  }>;
}

export interface ReplayLegRow {
  legId: string;
  assetLabel: string;
  operationLabel: string;
  quantity: number;
  entryValue: number;
  selectedValue: number;
  pnlContribution: number;
  strike: number | null;
  daysRemaining: number | null;
  intrinsicValue: number | null;
}

export interface OperationalReplayViewModel {
  selectedDay: number;
  maxDay: number;
  selectedPrice: number;
  selectedPortfolioValue: number;
  selectedPnl: number;
  selectedReturnPercent: number | null;
  daysElapsed: number;
  nearestExpirationDaysRemaining: number | null;
  relevantStrike: ReplayStrikeSummary | null;
  exerciseSummary: ReplayExerciseSummary;
  markers: ReplayMarker[];
  legRows: ReplayLegRow[];
  reading: string;
}

const NEAR_STRIKE_THRESHOLD = 0.02;

export function buildOperationalReplay(
  input: OperationalReplayInput,
): OperationalReplayViewModel {
  const selectedPoint = selectPricePoint(input.pricePath, input.selectedDay);
  const selectedValuation = selectValuationPoint(input.portfolioValuations, selectedPoint.day);
  const dayZeroPoint = input.pricePath[0] ?? selectedPoint;
  const baselineValue = input.portfolioValuations[0]?.value ?? 0;
  const selectedReturnPercent =
    baselineValue === 0 ? null : roundRatio(selectedValuation.pnl / Math.abs(baselineValue));
  const legRows = buildLegRows(
    input.portfolio.legs,
    dayZeroPoint,
    selectedPoint,
    input.simulation.riskFreeRate,
  );
  const nearestExpirationDaysRemaining = findNearestExpirationDaysRemaining(
    input.portfolio.legs,
    selectedPoint.day,
  );
  const relevantStrike = buildRelevantStrike(input.portfolio.legs, selectedPoint);
  const exerciseSummary = buildExerciseSummary(
    input.portfolio,
    selectedPoint,
    input.simulation.riskFreeRate,
  );

  return {
    selectedDay: selectedPoint.day,
    maxDay: maxPricePathDay(input.pricePath),
    selectedPrice: selectedPoint.underlyingPrice,
    selectedPortfolioValue: selectedValuation.value,
    selectedPnl: selectedValuation.pnl,
    selectedReturnPercent,
    daysElapsed: selectedPoint.day,
    nearestExpirationDaysRemaining,
    relevantStrike,
    exerciseSummary,
    markers: buildMarkers(input.portfolioValuations),
    legRows,
    reading: buildReading({
      selectedDay: selectedPoint.day,
      selectedPnl: selectedValuation.pnl,
      relevantStrike,
      nearestExpirationDaysRemaining,
      legRows,
    }),
  };
}

function selectPricePoint(pricePath: PricePoint[], selectedDay: number): PricePoint {
  if (pricePath.length === 0) {
    return { day: 0, underlyingPrice: 0, volatilityAnnual: 0 };
  }

  const minDay = Math.min(...pricePath.map((point) => point.day));
  const maxDay = Math.max(...pricePath.map((point) => point.day));
  const clampedDay = Math.min(Math.max(selectedDay, minDay), maxDay);

  return pricePath.reduce((nearest, point) =>
    Math.abs(point.day - clampedDay) < Math.abs(nearest.day - clampedDay) ? point : nearest,
  );
}

function selectValuationPoint(
  valuations: PortfolioValuationPoint[],
  selectedDay: number,
): PortfolioValuationPoint {
  if (valuations.length === 0) {
    return { day: selectedDay, portfolioId: "", value: 0, pnl: 0 };
  }

  return valuations.reduce((nearest, point) =>
    Math.abs(point.day - selectedDay) < Math.abs(nearest.day - selectedDay) ? point : nearest,
  );
}

function maxPricePathDay(pricePath: PricePoint[]): number {
  return pricePath.length === 0 ? 0 : Math.max(...pricePath.map((point) => point.day));
}

function buildMarkers(valuations: PortfolioValuationPoint[]): ReplayMarker[] {
  const startDay = valuations[0]?.day ?? 0;
  const finalDay = valuations[valuations.length - 1]?.day ?? startDay;
  const worst = valuations.reduce<PortfolioValuationPoint | null>(
    (current, point) => (!current || point.pnl < current.pnl ? point : current),
    null,
  );

  return [
    { id: "start", label: "Inicio", day: startDay },
    { id: "worst", label: "Pior ponto", day: worst?.day ?? startDay },
    { id: "final", label: "Final", day: finalDay },
  ];
}

function buildLegRows(
  legs: Leg[],
  dayZeroPoint: PricePoint,
  selectedPoint: PricePoint,
  riskFreeRate: number,
): ReplayLegRow[] {
  return legs.map((leg) => {
    const entryValue = valueLegForReplay(leg, dayZeroPoint, riskFreeRate);
    const selectedValue = valueLegForReplay(leg, selectedPoint, riskFreeRate);
    const intrinsicValue = canCalculateOptionIntrinsic(leg, selectedPoint)
      ? calculateOptionExerciseValue(leg, selectedPoint)
      : null;

    return {
      legId: leg.id,
      assetLabel: labelAsset(leg.assetClass),
      operationLabel: leg.side === "buy" ? "Compra" : "Venda",
      quantity: leg.quantity,
      entryValue,
      selectedValue,
      pnlContribution: roundCurrency(selectedValue - entryValue),
      strike: leg.strike,
      daysRemaining:
        typeof leg.expirationDays === "number"
          ? Math.max(leg.expirationDays - selectedPoint.day, 0)
          : null,
      intrinsicValue,
    };
  });
}

function valueLegForReplay(leg: Leg, point: PricePoint, riskFreeRate: number): number {
  if (!hasPositiveFiniteUnderlyingPrice(point)) {
    return 0;
  }

  if (isIncompleteOptionLeg(leg)) {
    return 0;
  }

  return valueLegAtDay(leg, point, riskFreeRate);
}

function buildRelevantStrike(legs: Leg[], point: PricePoint): ReplayStrikeSummary | null {
  const strikes = legs.filter(isOptionLegWithStrike).map((leg) => leg.strike);

  if (strikes.length === 0 || !hasPositiveFiniteUnderlyingPrice(point)) {
    return null;
  }

  const strike = strikes.reduce((nearest, candidate) =>
    Math.abs(candidate - point.underlyingPrice) < Math.abs(nearest - point.underlyingPrice)
      ? candidate
      : nearest,
  );
  const distanceAmount = roundCurrency(point.underlyingPrice - strike);
  const distancePercent = roundRatio(distanceAmount / strike);
  const relation =
    Math.abs(distancePercent) <= NEAR_STRIKE_THRESHOLD
      ? "near"
      : point.underlyingPrice > strike
        ? "above"
        : "below";

  return {
    strike,
    distanceAmount,
    distancePercent,
    relation,
    label:
      relation === "near"
        ? "Perto do strike"
        : relation === "above"
          ? "Acima do strike"
          : "Abaixo do strike",
  };
}

function buildExerciseSummary(
  portfolio: Portfolio,
  point: PricePoint,
  riskFreeRate: number,
): ReplayExerciseSummary {
  if (!hasPositiveFiniteUnderlyingPrice(point) || !portfolio.legs.some(isOptionLegWithModelInputs)) {
    return noOptionsExerciseSummary();
  }

  const comparison = compareExerciseAndClose(portfolio, point, riskFreeRate);

  if (comparison.rows.length === 0) {
    return noOptionsExerciseSummary();
  }

  return {
    status: "has-options",
    label:
      Math.abs(comparison.totals.difference) < 0.01
        ? "Encerramento teorico proximo do exercicio"
        : comparison.totals.difference > 0
          ? "Encerramento teorico acima do exercicio"
          : "Exercicio teorico acima do encerramento",
    exerciseValue: comparison.totals.exerciseValue,
    closeValue: comparison.totals.closeValue,
    difference: comparison.totals.difference,
    rows: comparison.rows.map((row) => ({
      legId: row.legId,
      label: `${labelAsset(row.assetClass)} ${row.side === "buy" ? "Compra" : "Venda"}`,
      exerciseValue: row.exerciseValue,
      closeValue: row.closeValue,
      difference: row.difference,
    })),
  };
}

function noOptionsExerciseSummary(): ReplayExerciseSummary {
  return {
    status: "no-options",
    label: "Não há opcoes validas nesta carteira",
    exerciseValue: 0,
    closeValue: 0,
    difference: 0,
    rows: [],
  };
}

function findNearestExpirationDaysRemaining(legs: Leg[], selectedDay: number): number | null {
  const expirations = legs
    .filter((leg) => leg.assetClass === "call" || leg.assetClass === "put")
    .map((leg) => leg.expirationDays)
    .filter((expirationDays): expirationDays is number =>
      typeof expirationDays === "number" && Number.isFinite(expirationDays),
    )
    .map((expirationDays) => Math.max(expirationDays - selectedDay, 0));

  return expirations.length === 0 ? null : Math.min(...expirations);
}

function buildReading({
  selectedDay,
  selectedPnl,
  relevantStrike,
  nearestExpirationDaysRemaining,
  legRows,
}: {
  selectedDay: number;
  selectedPnl: number;
  relevantStrike: ReplayStrikeSummary | null;
  nearestExpirationDaysRemaining: number | null;
  legRows: ReplayLegRow[];
}): string {
  const resultLabel =
    selectedPnl > 0
      ? "resultado positivo"
      : selectedPnl < 0
        ? "resultado negativo"
        : "resultado neutro";
  const strikeLabel = relevantStrike ? `, com o ativo ${relevantStrike.label.toLowerCase()}` : "";
  const expirationLabel =
    nearestExpirationDaysRemaining === null
      ? ""
      : ` e ${nearestExpirationDaysRemaining} dias ate o vencimento mais proximo`;
  const mainLeg = legRows.reduce<ReplayLegRow | null>(
    (selected, row) =>
      !selected || Math.abs(row.pnlContribution) > Math.abs(selected.pnlContribution)
        ? row
        : selected,
    null,
  );
  const impactLabel = mainLeg
    ? ` Maior impacto observado: ${mainLeg.assetLabel.toLowerCase()} ${mainLeg.operationLabel.toLowerCase()}.`
    : "";

  return `Dia ${selectedDay}: a estrategia mostra ${resultLabel} no cenario${strikeLabel}${expirationLabel}.${impactLabel}`;
}

function isOptionLegWithStrike(
  leg: Leg,
): leg is Leg & { assetClass: "call" | "put"; strike: number } {
  return (
    (leg.assetClass === "call" || leg.assetClass === "put") &&
    typeof leg.strike === "number" &&
    Number.isFinite(leg.strike) &&
    leg.strike > 0
  );
}

function isOptionLegWithModelInputs(
  leg: Leg,
): leg is Leg & {
  assetClass: "call" | "put";
  strike: number;
  expirationDays: number;
} {
  return (
    isOptionLegWithStrike(leg) &&
    typeof leg.expirationDays === "number" &&
    Number.isFinite(leg.expirationDays) &&
    leg.expirationDays >= 0
  );
}

function canCalculateOptionIntrinsic(
  leg: Leg,
  point: PricePoint,
): leg is Leg & { assetClass: "call" | "put"; strike: number } {
  return isOptionLegWithModelInputs(leg) && hasPositiveFiniteUnderlyingPrice(point);
}

function hasPositiveFiniteUnderlyingPrice(point: PricePoint): boolean {
  return Number.isFinite(point.underlyingPrice) && point.underlyingPrice > 0;
}

function isIncompleteOptionLeg(leg: Leg): boolean {
  if (leg.assetClass !== "call" && leg.assetClass !== "put") {
    return false;
  }

  return !isOptionLegWithModelInputs(leg);
}

function labelAsset(assetClass: AssetClass): string {
  const labels: Record<AssetClass, string> = {
    stock: "Acao",
    etf: "ETF",
    call: "Call",
    put: "Put",
  };

  return labels[assetClass];
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundRatio(value: number): number {
  return Math.round(value * 10000) / 10000;
}
