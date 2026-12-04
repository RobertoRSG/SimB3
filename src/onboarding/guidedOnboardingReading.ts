import type { GuidedOnboardingSession } from "./guidedOnboardingSession";

export type GuidedOnboardingCheckpoint = 30 | 180;

export interface GuidedOnboardingReading {
  checkpoint: GuidedOnboardingCheckpoint;
  timeline: {
    confirmedDay: number;
    segmentCount: number;
    confirmedEvents: number;
    body: string;
  };
  equity: {
    initial: number;
    day30: number;
    current: number;
    checkpointDay: GuidedOnboardingCheckpoint;
    changeFromInitial: number;
    body: string;
  };
  position: {
    ticker: string;
    quantity: number;
    averagePrice: number;
    currentPrice: number;
    costBasis: number;
    currentValue: number;
    unrealizedResult: number;
    unrealizedResultPercent: number;
    body: string;
  };
  chart: {
    ticker: string;
    firstDay: number | null;
    lastDay: number | null;
    confirmedCandles: number;
    firstClose: number | null;
    lastClose: number | null;
    body: string;
  };
}

export function buildGuidedOnboardingReading(
  session: GuidedOnboardingSession,
  checkpoint: GuidedOnboardingCheckpoint,
): GuidedOnboardingReading {
  const confirmedDay = Math.min(checkpoint, session.account.currentDay);
  const equityAtCheckpoint = findEquity(session, confirmedDay);
  const equityAtDay30 = findEquity(session, Math.min(30, confirmedDay));
  const segmentRevealById = new Map(
    session.marketSegments.map((segment) => [segment.id, segment.revealedThroughDay]),
  );
  const confirmedCandles = session.marketCandles
    .filter((candle) => {
      const revealedThroughDay = segmentRevealById.get(candle.segmentId) ?? -1;
      return (
        candle.ticker === session.selectedTicker &&
        candle.day <= confirmedDay &&
        candle.day <= revealedThroughDay
      );
    })
    .sort((left, right) => left.day - right.day);
  const position = session.account.positions.find(
    (candidate) => candidate.ticker === session.selectedTicker,
  );
  if (!position) {
    throw new Error(`Posição demonstrativa ausente: ${session.selectedTicker}.`);
  }
  const checkpointCandle = [...confirmedCandles]
    .reverse()
    .find((candle) => candle.day <= confirmedDay);
  const currentPrice = checkpointCandle?.close ?? position.lastPrice ?? position.averagePrice;
  const costBasis = roundCurrency(position.quantity * position.averagePrice);
  const currentValue = roundCurrency(position.quantity * currentPrice);
  const unrealizedResult = roundCurrency(currentValue - costBasis);
  const unrealizedResultPercent = position.averagePrice > 0
    ? roundDecimal((currentPrice / position.averagePrice - 1) * 100, 4)
    : 0;
  const segmentCount = session.marketSegments.filter(
    (segment) => segment.startDay < confirmedDay && segment.revealedThroughDay >= segment.endDay,
  ).length;
  const confirmedEvents = session.timelineEvents.filter(
    (event) => event.kind === "time_advanced" && event.day <= confirmedDay,
  ).length;

  return {
    checkpoint,
    timeline: {
      confirmedDay,
      segmentCount,
      confirmedEvents,
      body:
        checkpoint === 30
          ? "A Timeline funciona como ledger da demonstração: ela registra a geração e cada dia confirmado até o dia 30."
          : "A Timeline reúne os dois segmentos no mesmo ledger e mostra o caminho confirmado até o dia 180.",
    },
    equity: {
      initial: session.account.initialCapital,
      day30: equityAtDay30,
      current: equityAtCheckpoint,
      checkpointDay: checkpoint,
      changeFromInitial: equityAtCheckpoint - session.account.initialCapital,
      body:
        checkpoint === 30
          ? "O patrimônio compara o capital inicial com a marcação sintética do dia 30; essa variação não é promessa de retorno."
          : "Compare o dia 0, o dia 30 e o dia 180. O ponto final descreve esta trajetória sintética, não um retorno futuro.",
    },
    position: {
      ticker: position.ticker,
      quantity: position.quantity,
      averagePrice: position.averagePrice,
      currentPrice,
      costBasis,
      currentValue,
      unrealizedResult,
      unrealizedResultPercent,
      body:
        confirmedDay === 0
          ? "A compra apenas trocou caixa pela posição: o resultado não realizado começa em zero."
          : `O resultado não realizado compara o preço médio da compra com o preço sintético confirmado no dia ${confirmedDay}; ele descreve esta trajetória, não uma expectativa futura.`,
    },
    chart: {
      ticker: session.selectedTicker,
      firstDay: confirmedCandles[0]?.day ?? null,
      lastDay: confirmedCandles[confirmedCandles.length - 1]?.day ?? null,
      confirmedCandles: confirmedCandles.length,
      firstClose: confirmedCandles[0]?.close ?? null,
      lastClose: confirmedCandles[confirmedCandles.length - 1]?.close ?? null,
      body:
        checkpoint === 30
          ? `O gráfico de ${session.selectedTicker} exibe OHLC e somente candles confirmados do primeiro horizonte.`
          : `O gráfico de ${session.selectedTicker} contrapõe a janela curta ao horizonte ampliado, sem transformar oscilação em previsão.`,
    },
  };
}

function roundCurrency(value: number): number {
  return roundDecimal(value, 2);
}

function roundDecimal(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function findEquity(session: GuidedOnboardingSession, day: number): number {
  return (
    session.dailyAccountSnapshots.find(
      (snapshot) => snapshot.accountId === session.account.id && snapshot.day === day,
    )?.equity ?? session.account.initialCapital
  );
}
