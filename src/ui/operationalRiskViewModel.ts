import type {
  EquityPercentilePoint,
  PortfolioRiskSummary,
  RiskBandId,
} from "../analysis/portfolioRiskSummary";
import type { OperationalMonteCarloResult } from "../analysis/operationalMonteCarlo";
import type { OperationalAnalysisState } from "./operationalMonteCarloController";
import { formatCurrency, formatPercent } from "./formatters";

export interface OperationalRiskViewModel {
  status: OperationalAnalysisState["status"];
  statusLabel: string;
  baseDayLabel: string;
  initialCapital: number;
  progress: { value: number; label: string } | null;
  bands: Array<{
    id: RiskBandId;
    label: string;
    lossLabel: string;
    touch: string;
    endBelow: string;
    recovery: string;
    firstTouch: string;
    tone: "attention" | "severe" | "critical";
  }>;
  tailCards: Array<{ label: string; value: string; detail: string }>;
  chartPoints: EquityPercentilePoint[];
  thresholds: Array<{ id: RiskBandId; label: string; value: number }>;
  histogramBins: PortfolioRiskSummary["histogramBins"];
  pendingOrdersNotice: string | null;
  message: string | null;
}

interface OperationalRiskViewModelOptions {
  initialCapital: number;
  hasPendingOrders: boolean;
}

const BAND_PRESENTATION: Record<
  RiskBandId,
  { label: string; lossPercent: number; tone: "attention" | "severe" | "critical" }
> = {
  loss5: { label: "Perda de 5%", lossPercent: 0.05, tone: "attention" },
  loss10: { label: "Perda de 10%", lossPercent: 0.1, tone: "severe" },
  loss20: { label: "Perda de 20%", lossPercent: 0.2, tone: "critical" },
};

const PENDING_ORDERS_NOTICE =
  "As ordens pendentes nao entram nesta projecao; somente saldos e posicoes confirmados sao considerados.";

export function buildOperationalRiskViewModel(
  state: OperationalAnalysisState,
  options: OperationalRiskViewModelOptions,
): OperationalRiskViewModel {
  const result = resultForState(state);
  const summary = result?.summary ?? null;
  const initialCapital = summary?.initialCapital ?? options.initialCapital;

  return {
    status: state.status,
    statusLabel: statusLabel(state.status),
    baseDayLabel: result === null ? "Dia-base --" : `Dia-base ${result.baseDay}`,
    initialCapital,
    progress:
      state.status === "running"
        ? { value: state.progress, label: formatPercent(state.progress) }
        : null,
    bands:
      summary?.bands.map((band) => {
        const presentation = BAND_PRESENTATION[band.id];
        return {
          id: band.id,
          label: presentation.label,
          lossLabel: formatCurrency(band.thresholdEquity),
          touch: formatPercent(band.touchProbability),
          endBelow: formatPercent(band.endBelowProbability),
          recovery:
            band.recoveryRate === null
              ? "Nao observado"
              : formatPercent(band.recoveryRate),
          firstTouch:
            band.medianFirstTouchDay === null
              ? "Nao observado"
              : `Dia ${formatDay(band.medianFirstTouchDay)}`,
          tone: presentation.tone,
        };
      }) ?? [],
    tailCards: summary === null ? [] : buildTailCards(summary),
    chartPoints: summary?.equityPercentiles ?? [],
    thresholds:
      summary?.bands.map((band) => ({
        id: band.id,
        label: BAND_PRESENTATION[band.id].label,
        value: band.thresholdEquity,
      })) ??
      (Object.keys(BAND_PRESENTATION) as RiskBandId[]).map((id) => {
        const presentation = BAND_PRESENTATION[id];
        return {
          id,
          label: presentation.label,
          value: initialCapital * (1 - presentation.lossPercent),
        };
      }),
    histogramBins: summary?.histogramBins ?? [],
    pendingOrdersNotice: options.hasPendingOrders
      ? PENDING_ORDERS_NOTICE
      : null,
    message: messageForState(state),
  };
}

function resultForState(
  state: OperationalAnalysisState,
): OperationalMonteCarloResult | null {
  if (state.status === "ready" || state.status === "stale") {
    return state.result;
  }
  if (state.status === "running" || state.status === "error") {
    return state.previous;
  }
  return null;
}

function statusLabel(status: OperationalAnalysisState["status"]): string {
  switch (status) {
    case "idle":
      return "Aguardando";
    case "empty":
      return "Sem dados";
    case "running":
      return "Calculando";
    case "ready":
      return "Pronto";
    case "stale":
      return "Desatualizado";
    case "error":
      return "Falha";
  }
}

function messageForState(state: OperationalAnalysisState): string | null {
  switch (state.status) {
    case "idle":
      return "Inicie a analise para projetar o risco da carteira.";
    case "empty":
      return state.message;
    case "running":
      return state.previous === null
        ? "Calculando trajetorias da carteira."
        : "Atualizando a projecao; o resultado anterior permanece visivel.";
    case "ready":
      return null;
    case "stale":
      return "A carteira mudou. Recalcule para atualizar a leitura.";
    case "error":
      return state.message;
  }
}

function buildTailCards(
  summary: PortfolioRiskSummary,
): OperationalRiskViewModel["tailCards"] {
  return [
    {
      label: "P5 terminal",
      value: formatCurrency(summary.terminal.p5),
      detail: "Patrimonio final no percentil 5.",
    },
    {
      label: "Expected shortfall 5%",
      value: formatCurrency(summary.expectedShortfall5),
      detail: "Resultado medio das 5% piores trajetorias.",
    },
    {
      label: "Patrimonio minimo mediano",
      value: formatCurrency(summary.medianMinimumEquity),
      detail: `Perda mediana no ponto minimo: ${formatCurrency(summary.medianMinimumLoss)}.`,
    },
    {
      label: "Patrimonio final mediano",
      value: formatCurrency(summary.medianFinalEquity),
      detail: `Resultado final mediano: ${formatCurrency(summary.medianFinalResult)}.`,
    },
  ];
}

function formatDay(value: number): string {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}
