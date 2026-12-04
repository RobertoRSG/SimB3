import type { GuidedOnboardingSession } from "./guidedOnboardingSession";

export type GuidedTutorialStepId =
  | "buy-first-asset"
  | "generate-30"
  | "reveal-first-day"
  | "complete-30"
  | "read-30"
  | "extend-180"
  | "read-180"
  | "finish";

export type GuidedTutorialReadingTarget = "timeline" | "position" | "equity" | "chart";
export type GuidedTutorialTargetId =
  | "order-ticket"
  | "position-result"
  | "market-generate"
  | "market-playback"
  | "timeline"
  | "equity"
  | "chart"
  | "finish";
export type GuidedTutorialAction =
  | "submit-purchase"
  | "generate"
  | "play"
  | "pause"
  | "step"
  | "finish"
  | "speed"
  | "select-ticker"
  | "explore-another"
  | "complete";

export interface GuidedTutorialState {
  stepId: GuidedTutorialStepId;
  readingTarget: GuidedTutorialReadingTarget | null;
}

export interface GuidedTutorialPresentation {
  stepNumber: number;
  totalSteps: 8;
  title: string;
  body: string;
  targetId: GuidedTutorialTargetId;
  canAdvance: boolean;
  blockedReason: string | null;
  allowedActions: GuidedTutorialAction[];
  readingPosition: number | null;
  readingTotal: 4 | null;
  interactiveTargetIds?: GuidedTutorialTargetId[];
}

const READING_TARGETS: readonly GuidedTutorialReadingTarget[] = [
  "timeline",
  "position",
  "equity",
  "chart",
];
const PLAYBACK_ACTIONS: readonly GuidedTutorialAction[] = ["play", "pause", "step", "speed"];

export function createGuidedTutorialState(): GuidedTutorialState {
  return { stepId: "buy-first-asset", readingTarget: null };
}

export function advanceGuidedTutorial(
  state: Readonly<GuidedTutorialState>,
  session: GuidedOnboardingSession,
): GuidedTutorialState {
  if (!resolveGuidedTutorialPresentation(state, session).canAdvance) return { ...state };

  if (state.stepId === "buy-first-asset") return { stepId: "generate-30", readingTarget: null };
  if (state.stepId === "generate-30") return { stepId: "reveal-first-day", readingTarget: null };
  if (state.stepId === "reveal-first-day") return { stepId: "complete-30", readingTarget: null };
  if (state.stepId === "complete-30") return { stepId: "read-30", readingTarget: "timeline" };
  if (state.stepId === "read-30") return advanceReading(state, "extend-180");
  if (state.stepId === "extend-180") return { stepId: "read-180", readingTarget: "timeline" };
  if (state.stepId === "read-180") return advanceReading(state, "finish");
  return { ...state };
}

export function retreatGuidedTutorial(
  state: Readonly<GuidedTutorialState>,
): GuidedTutorialState {
  if (state.stepId === "buy-first-asset") return { ...state };
  if (state.stepId === "generate-30") {
    return { stepId: "buy-first-asset", readingTarget: null };
  }
  if (state.stepId === "reveal-first-day") {
    return state.readingTarget === "chart"
      ? { stepId: "reveal-first-day", readingTarget: null }
      : { stepId: "generate-30", readingTarget: null };
  }
  if (state.stepId === "complete-30") return { stepId: "reveal-first-day", readingTarget: null };
  if (state.stepId === "read-30") return retreatReading(state, "complete-30");
  if (state.stepId === "extend-180") {
    return state.readingTarget === "chart"
      ? { stepId: "extend-180", readingTarget: null }
      : { stepId: "read-30", readingTarget: "chart" };
  }
  if (state.stepId === "read-180") return retreatReading(state, "extend-180");
  return { stepId: "read-180", readingTarget: "chart" };
}

export function isGuidedTutorialActionAllowed(
  state: Readonly<GuidedTutorialState>,
  session: GuidedOnboardingSession,
  action: GuidedTutorialAction,
): boolean {
  return resolveGuidedTutorialPresentation(state, session).allowedActions.includes(action);
}

export function focusGuidedTutorialOnPlayingChart(
  state: Readonly<GuidedTutorialState>,
  session: GuidedOnboardingSession,
): GuidedTutorialState {
  if (
    (state.stepId !== "reveal-first-day" && state.stepId !== "extend-180") ||
    state.readingTarget === "chart" ||
    !isGuidedTutorialActionAllowed(state, session, "play")
  ) {
    return { ...state };
  }
  return { stepId: state.stepId, readingTarget: "chart" };
}

export function resolveGuidedTutorialPresentation(
  state: Readonly<GuidedTutorialState>,
  session: GuidedOnboardingSession,
): GuidedTutorialPresentation {
  const readingTarget = state.readingTarget ?? "timeline";
  const readingPosition = isReadingStep(state.stepId)
    ? READING_TARGETS.indexOf(readingTarget) + 1
    : null;

  if (state.stepId === "buy-first-asset") {
    const purchasePending = session.phase === "ready_for_purchase";
    return presentation(
      1,
      purchasePending ? "Faça sua primeira compra simulada" : "Compra simulada concluída",
      purchasePending
        ? "A boleta já está preenchida com 100 PETR4 a mercado. Envie a ordem para transformar parte do caixa em uma posição temporária."
        : "A compra trocou R$ 3.200,00 do caixa por 100 PETR4. O patrimônio continua em R$ 100.000,00 e o resultado começa em zero.",
      purchasePending ? "order-ticket" : "position-result",
      !purchasePending,
      purchasePending ? "Envie a ordem simulada para continuar." : null,
      purchasePending ? ["submit-purchase"] : [],
    );
  }
  if (state.stepId === "generate-30") {
    const canAdvance = session.phase !== "ready_for_30";
    return presentation(2, "Gere os primeiros 30 dias", "Use o cenário e a seed já preenchidos para reservar o primeiro horizonte sintético.", "market-generate", canAdvance, canAdvance ? null : "Gere o segmento de 30 dias para continuar.", session.phase === "ready_for_30" ? ["generate"] : []);
  }
  if (state.stepId === "reveal-first-day") {
    const canAdvance = session.account.currentDay >= 1;
    if (state.readingTarget === "chart") {
      return {
        ...presentation(3, "Observe o gráfico sendo preenchido", "O playback continua disponível enquanto os candles e dias confirmados aparecem no gráfico em tempo real.", "chart", canAdvance, canAdvance ? null : "Observe pelo menos um dia ser confirmado para continuar.", session.phase === "exploring_30" ? [...PLAYBACK_ACTIONS] : []),
        interactiveTargetIds: ["market-playback"],
      };
    }
    return presentation(3, "Revele o primeiro dia", "Escolha Play, uma velocidade ou o avanço manual. A leitura começa somente depois de um dia confirmado.", "market-playback", canAdvance, canAdvance ? null : "Confirme pelo menos um dia para continuar.", session.phase === "exploring_30" ? [...PLAYBACK_ACTIONS] : []);
  }
  if (state.stepId === "complete-30") {
    const canAdvance = session.account.currentDay >= 30;
    return presentation(4, "Complete a janela de 30 dias", "Continue no seu ritmo ou use Final. O tutorial espera o dia 30 antes da primeira interpretação.", "market-playback", canAdvance, canAdvance ? null : "Conclua o segmento até o dia 30.", session.phase === "exploring_30" ? [...PLAYBACK_ACTIONS, "finish"] : []);
  }
  if (state.stepId === "read-30") {
    return readingPresentation(5, 30, readingTarget, readingPosition ?? 1, session);
  }
  if (state.stepId === "extend-180") {
    const canAdvance = session.account.currentDay >= 180;
    if (state.readingTarget === "chart") {
      return {
        ...presentation(6, "Observe o horizonte se ampliar", "O playback continua disponível enquanto os candles dos 150 dias adicionais aparecem no gráfico; experimente uma velocidade ou use Ir direto ao dia 180 para avançar sem esperar.", "chart", canAdvance, canAdvance ? null : "Acompanhe o horizonte sintético até o dia 180.", resolveExtensionActions(session)),
        interactiveTargetIds: ["market-playback"],
      };
    }
    return presentation(6, "Amplie o mesmo cenário até 180 dias", "Gere mais 150 dias. Depois, experimente uma velocidade ou use Ir direto ao dia 180 para concluir sem esperar.", session.phase === "ready_for_150" ? "market-generate" : "market-playback", canAdvance, canAdvance ? null : "Gere e conclua o segmento até o dia 180.", resolveExtensionActions(session));
  }
  if (state.stepId === "read-180") {
    return readingPresentation(7, 180, readingTarget, readingPosition ?? 1, session);
  }

  return presentation(8, "Agora explore com liberdade", "A demonstração terminou sem criar ou alterar dados pessoais.", "finish", false, null, ["explore-another", "complete"]);
}

function presentation(
  stepNumber: number,
  title: string,
  body: string,
  targetId: GuidedTutorialTargetId,
  canAdvance: boolean,
  blockedReason: string | null,
  allowedActions: GuidedTutorialAction[],
): GuidedTutorialPresentation {
  return {
    stepNumber,
    totalSteps: 8,
    title,
    body,
    targetId,
    canAdvance,
    blockedReason,
    allowedActions,
    readingPosition: null,
    readingTotal: null,
  };
}

function readingPresentation(
  stepNumber: 5 | 7,
  day: 30 | 180,
  target: GuidedTutorialReadingTarget,
  readingPosition: number,
  session: GuidedOnboardingSession,
): GuidedTutorialPresentation {
  const labels = {
    timeline: ["Leia a Timeline", `Ela registra o que foi confirmado até o dia ${day}, em ordem, sem inventar operações.`],
    position: ["Leia o resultado de PETR4", `Compare preço médio e preço atual para entender o resultado não realizado da posição no dia ${day}.`],
    equity: ["Compare o patrimônio", `Observe o valor da carteira demonstrativa no dia ${day}; um resultado sintético não é promessa de retorno.`],
    chart: ["Observe o gráfico", `O gráfico do ${session.selectedTicker} mostra somente candles confirmados deste cenário sintético.`],
  } as const;
  const [title, body] = labels[target];
  const targetId: GuidedTutorialTargetId = target === "position" ? "position-result" : target;
  return {
    ...presentation(stepNumber, title, body, targetId, true, null, target === "chart" ? ["select-ticker"] : []),
    readingPosition,
    readingTotal: 4,
  };
}

function resolveExtensionActions(session: GuidedOnboardingSession): GuidedTutorialAction[] {
  if (session.phase === "ready_for_150") return ["generate"];
  if (session.phase !== "exploring_150") return [];
  return [...PLAYBACK_ACTIONS, "finish"];
}

function isReadingStep(stepId: GuidedTutorialStepId): boolean {
  return stepId === "read-30" || stepId === "read-180";
}

function advanceReading(
  state: Readonly<GuidedTutorialState>,
  nextStep: "extend-180" | "finish",
): GuidedTutorialState {
  const currentIndex = READING_TARGETS.indexOf(state.readingTarget ?? "timeline");
  const nextTarget = READING_TARGETS[currentIndex + 1];
  return nextTarget
    ? { stepId: state.stepId, readingTarget: nextTarget }
    : { stepId: nextStep, readingTarget: null };
}

function retreatReading(
  state: Readonly<GuidedTutorialState>,
  previousStep: "complete-30" | "extend-180",
): GuidedTutorialState {
  const currentIndex = READING_TARGETS.indexOf(state.readingTarget ?? "timeline");
  const previousTarget = READING_TARGETS[currentIndex - 1];
  return previousTarget
    ? { stepId: state.stepId, readingTarget: previousTarget }
    : { stepId: previousStep, readingTarget: null };
}
