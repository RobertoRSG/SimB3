import type { PayoffPoint } from "../pricing/portfolio";
import type {
  AnalysisBound,
  StrategyAnalysisZones,
  StrategyRiskProfile,
} from "./analysisTypes";
import { formatCurrency } from "../ui/formatters";

export interface PayoffDiagnostics {
  maxGain: AnalysisBound;
  maxLoss: AnalysisBound;
  breakevens: number[];
  riskProfile: StrategyRiskProfile;
  zones: StrategyAnalysisZones;
}

export function buildPayoffDiagnostics(
  payoffSeries: PayoffPoint[],
  currentPrice: number,
): PayoffDiagnostics {
  if (payoffSeries.length === 0) {
    return {
      maxGain: { kind: "unknown", value: null },
      maxLoss: { kind: "unknown", value: null },
      breakevens: [],
      riskProfile: "undefined",
      zones: {
        profit: ["Não há pontos de payoff suficientes para mapear lucro."],
        loss: ["Não há pontos de payoff suficientes para mapear prejuízo."],
        neutral: [],
      },
    };
  }

  const sorted = [...payoffSeries].sort((a, b) => a.price - b.price);
  const payoffs = sorted.map((point) => point.payoff);
  const finiteMaxGain = Math.max(...payoffs);
  const finiteMaxLoss = Math.min(...payoffs);
  const breakevens = findBreakevens(sorted);
  const upperSlope = slopeAtUpperEdge(sorted);
  const maxGain: AnalysisBound =
    upperSlope > 0 ? { kind: "unlimited", value: null } : { kind: "finite", value: finiteMaxGain };
  const maxLoss: AnalysisBound =
    upperSlope < 0 ? { kind: "unlimited", value: null } : { kind: "finite", value: finiteMaxLoss };
  const riskProfile = buildRiskProfile(maxGain, maxLoss);

  return {
    maxGain,
    maxLoss,
    breakevens,
    riskProfile,
    zones: buildZones(sorted, breakevens, currentPrice),
  };
}

function findBreakevens(points: PayoffPoint[]): number[] {
  const breakevens = new Set<number>();

  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[index + 1];

    if (current.payoff === 0) {
      breakevens.add(roundPrice(current.price));
    }

    if (next && current.payoff * next.payoff < 0) {
      const distance = next.price - current.price;
      const payoffDistance = next.payoff - current.payoff;
      const interpolated = current.price - (current.payoff * distance) / payoffDistance;

      breakevens.add(roundPrice(interpolated));
    }
  }

  return [...breakevens].sort((a, b) => a - b);
}

function buildRiskProfile(maxGain: AnalysisBound, maxLoss: AnalysisBound): StrategyRiskProfile {
  if (maxGain.kind === "unknown" || maxLoss.kind === "unknown") {
    return "undefined";
  }

  if (maxGain.kind === "unlimited" || maxLoss.kind === "unlimited") {
    return "unlimited";
  }

  return "range-bound";
}

function buildZones(
  points: PayoffPoint[],
  breakevens: number[],
  currentPrice: number,
): StrategyAnalysisZones {
  if (breakevens.length === 0) {
    const hasProfit = points.some((point) => point.payoff > 0);
    const hasLoss = points.some((point) => point.payoff < 0);

    return {
      profit: [
        hasProfit
          ? `Há lucro em parte do intervalo analisado ao redor de ${formatCurrency(currentPrice)}.`
          : "Não há zona de lucro no intervalo analisado.",
      ],
      loss: [
        hasLoss
          ? `Há prejuízo em parte do intervalo analisado ao redor de ${formatCurrency(currentPrice)}.`
          : "Não há zona de prejuízo no intervalo analisado.",
      ],
      neutral: [],
    };
  }

  const profit: string[] = [];
  const loss: string[] = [];
  const first = breakevens[0];
  const last = breakevens[breakevens.length - 1];

  addZoneDescription({
    payoffSign: segmentPayoffSign(points, (point) => point.price < first),
    profit,
    loss,
    profitText: `Lucro estimado abaixo de ${formatCurrency(first)} no intervalo analisado.`,
    lossText: `Prejuízo estimado abaixo de ${formatCurrency(first)} no intervalo analisado.`,
  });

  for (let index = 0; index < breakevens.length - 1; index += 1) {
    const start = breakevens[index];
    const end = breakevens[index + 1];

    addZoneDescription({
      payoffSign: segmentPayoffSign(
        points,
        (point) => point.price > start && point.price < end,
      ),
      profit,
      loss,
      profitText: `Lucro estimado entre ${formatCurrency(start)} e ${formatCurrency(end)} no intervalo analisado.`,
      lossText: `Prejuízo estimado entre ${formatCurrency(start)} e ${formatCurrency(end)} no intervalo analisado.`,
    });
  }

  addZoneDescription({
    payoffSign: segmentPayoffSign(points, (point) => point.price > last),
    profit,
    loss,
    profitText: `Lucro estimado acima de ${formatCurrency(last)} no intervalo analisado.`,
    lossText: `Prejuízo estimado acima de ${formatCurrency(last)} no intervalo analisado.`,
  });

  return {
    profit,
    loss,
    neutral: breakevens.map((price) => `Equilíbrio próximo de ${formatCurrency(price)}.`),
  };
}

function slopeAtUpperEdge(points: PayoffPoint[]): number {
  if (points.length < 2) {
    return 0;
  }

  const previous = points[points.length - 2];
  const last = points[points.length - 1];

  return last.payoff - previous.payoff;
}

function segmentPayoffSign(
  points: PayoffPoint[],
  predicate: (point: PayoffPoint) => boolean,
): number {
  const segmentPoint = points.find((point) => predicate(point) && point.payoff !== 0);

  if (!segmentPoint) {
    return 0;
  }

  return Math.sign(segmentPoint.payoff);
}

function addZoneDescription({
  payoffSign,
  profit,
  loss,
  profitText,
  lossText,
}: {
  payoffSign: number;
  profit: string[];
  loss: string[];
  profitText: string;
  lossText: string;
}): void {
  if (payoffSign > 0) {
    profit.push(profitText);
  }

  if (payoffSign < 0) {
    loss.push(lossText);
  }
}

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100;
}
