import type {
  DailyAccountSnapshot,
  SimulatedAccount,
  SimulatedOrder,
  TimelineEvent,
} from "../account/accountTypes";
import { applySimulatedOrder } from "../account/orderSimulator";
import { ASSET_CATALOG, findCatalogAsset } from "../catalog/assetCatalog";
import type { ScenarioKind } from "../domain/types";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import { revealNextMarketDay } from "../simulation/segmentPlayback";
import { buildV2SegmentGenerationState } from "../simulation/v2SegmentGeneration";

export type GuidedOnboardingThesisId = "stability" | "growth" | "recovery";
export type GuidedOnboardingPhase =
  | "ready_for_purchase"
  | "ready_for_30"
  | "exploring_30"
  | "ready_for_150"
  | "exploring_150"
  | "completed";
export type GuidedOnboardingPlaybackChoice = "play" | "step" | "speed";

export interface GuidedOnboardingThesis {
  id: GuidedOnboardingThesisId;
  title: string;
  description: string;
  scenarioKind: ScenarioKind;
  seed: number;
}

export const GUIDED_ONBOARDING_THESES: readonly GuidedOnboardingThesis[] = Object.freeze([
  Object.freeze({
    id: "stability",
    title: "Estabilidade em mercado volátil",
    description: "Observe oscilações sem assumir uma direção constante.",
    scenarioKind: "volatile_sideways",
    seed: 17031,
  }),
  Object.freeze({
    id: "growth",
    title: "Crescimento em alta gradual",
    description: "Acompanhe uma trajetória sintética de alta progressiva.",
    scenarioKind: "gradual_up",
    seed: 17061,
  }),
  Object.freeze({
    id: "recovery",
    title: "Recuperação após uma queda brusca",
    description: "Explore uma crise sintética seguida de recuperação.",
    scenarioKind: "crisis_recovery",
    seed: 17091,
  }),
]);

export interface GuidedOnboardingSession {
  thesis: GuidedOnboardingThesis;
  phase: GuidedOnboardingPhase;
  selectedTicker: string;
  playbackSpeed: 1 | 2 | 5 | 10;
  playbackChoice: GuidedOnboardingPlaybackChoice | null;
  confirmedDaysInStage: number;
  account: SimulatedAccount;
  simulatedOrders: SimulatedOrder[];
  marketSegments: MarketSegment[];
  marketCandles: MarketCandle[];
  dailyAccountSnapshots: DailyAccountSnapshot[];
  timelineEvents: TimelineEvent[];
}

export const GUIDED_ONBOARDING_PURCHASE = Object.freeze({
  ticker: "PETR4",
  quantity: 100,
});

export function createGuidedOnboardingSession(
  thesisId: GuidedOnboardingThesisId,
  createdAt = new Date().toISOString(),
): GuidedOnboardingSession {
  const thesis = findGuidedOnboardingThesis(thesisId);
  const simulationId = `guided-demo-${thesisId}`;
  const accountId = `guided-demo-account-${thesisId}`;

  return {
    thesis,
    phase: "ready_for_purchase",
    selectedTicker: GUIDED_ONBOARDING_PURCHASE.ticker,
    playbackSpeed: 1,
    playbackChoice: null,
    confirmedDaysInStage: 0,
    account: {
      id: accountId,
      simulationId,
      name: "Carteira demonstrativa",
      initialCapital: 100_000,
      cashBalance: 100_000,
      currentDay: 0,
      positions: [],
      createdAt,
      updatedAt: createdAt,
    },
    simulatedOrders: [],
    marketSegments: [],
    marketCandles: [],
    dailyAccountSnapshots: [],
    timelineEvents: [],
  };
}

export function executeGuidedOnboardingPurchase(
  session: GuidedOnboardingSession,
  createdAt = new Date().toISOString(),
): GuidedOnboardingSession {
  if (session.phase !== "ready_for_purchase") {
    throw new Error(
      session.simulatedOrders.length > 0
        ? "A compra demonstrativa já foi concluída."
        : "A etapa atual não permite a compra demonstrativa.",
    );
  }

  const asset = findCatalogAsset(GUIDED_ONBOARDING_PURCHASE.ticker);
  if (!asset) {
    throw new Error(`Ativo demonstrativo ausente no catálogo: ${GUIDED_ONBOARDING_PURCHASE.ticker}.`);
  }

  const result = applySimulatedOrder({
    account: session.account,
    asset,
    side: "buy",
    quantity: GUIDED_ONBOARDING_PURCHASE.quantity,
    price: asset.syntheticPrice,
    createdAt,
  });

  return {
    ...session,
    phase: "ready_for_30",
    account: result.account,
    simulatedOrders: [...session.simulatedOrders, result.order],
    timelineEvents: [...session.timelineEvents, result.event],
  };
}

export function generateNextGuidedOnboardingSegment(
  session: GuidedOnboardingSession,
  createdAt = new Date().toISOString(),
): GuidedOnboardingSession {
  if (session.phase === "ready_for_purchase") {
    throw new Error("Faça a compra demonstrativa antes de gerar o mercado.");
  }
  const isInitial = session.phase === "ready_for_30";
  const isExtension = session.phase === "ready_for_150";
  if (!isInitial && !isExtension) {
    throw new Error("A etapa atual não está pronta para gerar um novo segmento.");
  }

  const durationDays = isInitial ? 30 : 150;
  const seed = isInitial ? session.thesis.seed : session.thesis.seed + 150;
  const generated = buildV2SegmentGenerationState({
    account: session.account,
    scenarioKind: session.thesis.scenarioKind,
    durationDaysInput: String(durationDays),
    seedInput: String(seed),
    assets: ASSET_CATALOG,
    riskFreeRate: 0.105,
    simulatedAccounts: [session.account],
    marketSegments: session.marketSegments,
    marketCandles: session.marketCandles,
    dailyAccountSnapshots: session.dailyAccountSnapshots,
    timelineEvents: session.timelineEvents,
    createdAt,
  });
  const account = generated.simulatedAccounts.find((item) => item.id === session.account.id);
  if (!account) throw new Error("A conta demonstrativa desapareceu durante a geração.");

  return {
    ...session,
    phase: isInitial ? "exploring_30" : "exploring_150",
    playbackChoice: null,
    confirmedDaysInStage: 0,
    account,
    marketSegments: generated.marketSegments,
    marketCandles: generated.marketCandles,
    dailyAccountSnapshots: generated.dailyAccountSnapshots,
    timelineEvents: generated.timelineEvents,
  };
}

export function revealGuidedOnboardingDays(
  session: GuidedOnboardingSession,
  {
    choice,
    maxDays,
    updatedAt = new Date().toISOString(),
  }: {
    choice: GuidedOnboardingPlaybackChoice;
    maxDays: number;
    updatedAt?: string;
  },
): GuidedOnboardingSession {
  if (session.phase !== "exploring_30" && session.phase !== "exploring_150") {
    throw new Error("Gere o segmento demonstrativo antes de revelar os dias.");
  }
  if (!Number.isSafeInteger(maxDays) || maxDays <= 0) {
    throw new Error("A quantidade de dias revelados deve ser um inteiro positivo.");
  }

  let account = session.account;
  let snapshots = session.dailyAccountSnapshots;
  let timelineEvents = [...session.timelineEvents];
  const marketSegments = session.marketSegments.map((segment) => ({ ...segment }));
  let segment = findCurrentGuidedSegment(account, marketSegments);
  let revealedDays = 0;

  while (revealedDays < maxDays && segment.revealedThroughDay < segment.endDay) {
    const result = revealNextMarketDay({
      account,
      segment,
      candles: session.marketCandles,
      snapshots,
      updatedAt,
      playing: choice !== "step",
    });
    account = result.account;
    segment = result.segment;
    snapshots = result.snapshots;
    revealedDays += 1;

    const segmentIndex = marketSegments.findIndex((candidate) => candidate.id === segment.id);
    marketSegments[segmentIndex] = segment;
    const snapshot = snapshots.find(
      (candidate) => candidate.accountId === account.id && candidate.day === account.currentDay,
    );
    timelineEvents.push({
      id: `guided-demo-time-${account.currentDay}`,
      simulationId: account.simulationId,
      accountId: account.id,
      day: account.currentDay,
      kind: "time_advanced",
      label: `Dia ${account.currentDay} confirmado`,
      detail: "O mercado sintético revelou mais um dia da demonstração.",
      cashImpact: 0,
      portfolioValueAfter: snapshot?.equity ?? null,
      createdAt: updatedAt,
      metadata: { segmentId: segment.id, playbackChoice: choice },
    });
  }

  const completedSegment = segment.revealedThroughDay >= segment.endDay;
  const phase: GuidedOnboardingPhase = completedSegment
    ? segment.endDay === 30
      ? "ready_for_150"
      : "completed"
    : session.phase;

  return {
    ...session,
    phase,
    playbackChoice: choice,
    confirmedDaysInStage: session.confirmedDaysInStage + revealedDays,
    account,
    marketSegments,
    dailyAccountSnapshots: snapshots,
    timelineEvents,
  };
}

export function findGuidedOnboardingThesis(
  thesisId: GuidedOnboardingThesisId,
): GuidedOnboardingThesis {
  const thesis = GUIDED_ONBOARDING_THESES.find((candidate) => candidate.id === thesisId);
  if (!thesis) throw new Error(`Tese guiada desconhecida: ${thesisId}.`);
  return { ...thesis };
}

function findCurrentGuidedSegment(
  account: SimulatedAccount,
  segments: readonly MarketSegment[],
): MarketSegment {
  const segment = [...segments]
    .filter(
      (candidate) =>
        candidate.accountId === account.id &&
        candidate.simulationId === account.simulationId &&
        candidate.revealedThroughDay < candidate.endDay,
    )
    .sort((left, right) => right.startDay - left.startDay)[0];
  if (!segment) throw new Error("Não existe segmento demonstrativo ativo.");
  return segment;
}
