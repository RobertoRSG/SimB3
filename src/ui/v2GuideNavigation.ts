import { GUIDE_TOPIC_SECTION } from "../guide/guideTopicRoutes";
import type { GuideTopicId } from "../guide/guideTypes";

export type GuideSection = "overview" | "settings" | "understand" | "calculations";

export interface GuideLocation {
  section: GuideSection;
  topicId: GuideTopicId | null;
}

export interface GuideReturnContext {
  simulationId: string;
  isV2WorkspaceEnabled: boolean;
  v2WorkspaceTab: "market" | "options";
  analysisMode: "market" | "payoff" | "risk" | "history";
}

const buildV2MarketContext = (simulationId: string): GuideReturnContext => ({
  simulationId,
  isV2WorkspaceEnabled: true,
  v2WorkspaceTab: "market",
  analysisMode: "market",
});

export function captureGuideReturnContext(
  input: GuideReturnContext,
): GuideReturnContext {
  return { ...input };
}

export function resolveGuideReturnContext(
  origin: GuideReturnContext | null,
  availableSimulationIds: readonly string[],
  hasOperationalAccount: (simulationId: string) => boolean,
): GuideReturnContext | null {
  if (!origin || availableSimulationIds.length === 0) {
    return null;
  }

  if (!availableSimulationIds.includes(origin.simulationId)) {
    return buildV2MarketContext(availableSimulationIds[0]);
  }

  // Payoff, Risco e Historico leem a conta operacional: sem ela, as abas so
  // teriam estado vazio para oferecer, entao o retorno cai no mercado.
  const requiresOperationalAccount =
    origin.isV2WorkspaceEnabled &&
    (origin.v2WorkspaceTab === "options" ||
      origin.analysisMode === "payoff" ||
      origin.analysisMode === "risk" ||
      origin.analysisMode === "history");

  if (requiresOperationalAccount && !hasOperationalAccount(origin.simulationId)) {
    return buildV2MarketContext(origin.simulationId);
  }

  return { ...origin };
}

export function resolveGuideTopicLocation(topicId: GuideTopicId): GuideLocation {
  if (!Object.prototype.hasOwnProperty.call(GUIDE_TOPIC_SECTION, topicId)) {
    return { section: "overview", topicId: null };
  }

  return {
    section: GUIDE_TOPIC_SECTION[topicId],
    topicId,
  };
}

export function shouldConfirmGuideExit(hasDraftChanges: boolean): boolean {
  return hasDraftChanges;
}
