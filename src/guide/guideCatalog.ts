import { LEGACY_CALCULATION_TOPICS } from "./topics/legacyCalculationTopics";
import { LIMITATION_TOPICS } from "./topics/limitationTopics";
import { MARKET_ORDER_TOPICS } from "./topics/marketOrderTopics";
import { OPTIONS_RISK_TOPICS } from "./topics/optionsRiskTopics";
import { SETTINGS_TOPICS } from "./topics/settingsTopics";
import { SIMULATOR_TOPICS } from "./topics/simulatorTopics";
import type { GuideTopic, GuideTopicId } from "./guideTypes";

export const GUIDE_TOPICS = [
  ...SETTINGS_TOPICS,
  ...SIMULATOR_TOPICS,
  ...MARKET_ORDER_TOPICS,
  ...OPTIONS_RISK_TOPICS,
  ...LEGACY_CALCULATION_TOPICS,
  ...LIMITATION_TOPICS,
] satisfies readonly GuideTopic[];

export const GUIDE_TOPIC_BY_ID: ReadonlyMap<GuideTopicId, GuideTopic> = new Map(
  GUIDE_TOPICS.map((topic) => [topic.id, topic]),
);

export function findGuideTopic(id: GuideTopicId | string): GuideTopic | null {
  return GUIDE_TOPIC_BY_ID.get(id as GuideTopicId) ?? null;
}

export function getGuideTopicsForProduct(
  legacyV1Enabled: boolean,
): readonly GuideTopic[] {
  if (legacyV1Enabled) {
    return GUIDE_TOPICS;
  }

  return GUIDE_TOPICS.filter((topic) =>
    topic.surfaces.some((surface) => surface !== "v1-legacy"),
  );
}

export function findGuideTopicForProduct(
  id: GuideTopicId | string,
  legacyV1Enabled: boolean,
): GuideTopic | null {
  const topic = findGuideTopic(id);
  if (!topic || legacyV1Enabled) {
    return topic;
  }

  return topic.surfaces.some((surface) => surface !== "v1-legacy") ? topic : null;
}
