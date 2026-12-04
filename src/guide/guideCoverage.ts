import { normalizeGuideSearchTerm } from "./guideSearch";
import { GUIDE_TOPIC_IDS } from "./guideTypes";
import type {
  GuideMetricId,
  GuideMetricInventoryItem,
  GuideTopic,
  GuideTopicId,
  GuideTopicRouteMap,
} from "./guideTypes";

function compareCodeUnits(left: string, right: string): number {
  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

function sortStable<T extends string>(values: Iterable<T>): T[] {
  return [...values].sort(compareCodeUnits);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function nonEmptyStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(nonEmptyString);
}

function isCompleteEditorialTopic(topic: GuideTopic): boolean {
  const blocks = topic.blocks;
  const example = blocks?.example;
  const calculation = blocks?.calculation;

  return nonEmptyString(topic.id)
    && nonEmptyString(topic.title)
    && nonEmptyString(topic.summary)
    && nonEmptyStrings(topic.searchTerms)
    && nonEmptyStrings(topic.surfaces)
    && nonEmptyString(blocks?.inPlainWords)
    && nonEmptyString(blocks?.whyItAppears)
    && nonEmptyString(blocks?.whatChanges)
    && nonEmptyString(example?.title)
    && nonEmptyStrings(example?.steps)
    && nonEmptyString(example?.conclusion)
    && nonEmptyString(calculation?.formula)
    && Array.isArray(calculation?.variables)
    && calculation.variables.length > 0
    && calculation.variables.every((variable) => nonEmptyString(variable?.symbol)
      && nonEmptyString(variable?.meaning)
      && nonEmptyString(variable?.unit))
    && nonEmptyStrings(calculation?.notes)
    && nonEmptyStrings(blocks?.limitations);
}

function hasDuplicateSearchTerms(topic: GuideTopic): boolean {
  if (!Array.isArray(topic.searchTerms)) {
    return false;
  }

  const normalizedTerms = topic.searchTerms
    .filter(nonEmptyString)
    .map(normalizeGuideSearchTerm);
  return new Set(normalizedTerms).size !== normalizedTerms.length;
}

export function getDuplicateGuideTopicIds(topics: readonly GuideTopic[]): GuideTopicId[] {
  const seen = new Set<GuideTopicId>();
  const duplicates = new Set<GuideTopicId>();

  for (const topic of Array.isArray(topics) ? topics : []) {
    if (!nonEmptyString(topic?.id)) {
      continue;
    }

    if (seen.has(topic.id)) {
      duplicates.add(topic.id);
    }
    seen.add(topic.id);
  }

  return sortStable(duplicates);
}

export function getDuplicateGuideMetricIds(
  metrics: readonly GuideMetricInventoryItem[],
): GuideMetricId[] {
  const seen = new Set<GuideMetricId>();
  const duplicates = new Set<GuideMetricId>();

  for (const metric of Array.isArray(metrics) ? metrics : []) {
    if (!nonEmptyString(metric?.id)) {
      continue;
    }

    if (seen.has(metric.id)) {
      duplicates.add(metric.id);
    }
    seen.add(metric.id);
  }

  return sortStable(duplicates);
}

export function getBrokenGuideReferences(topics: readonly GuideTopic[]): string[] {
  const safeTopics = Array.isArray(topics) ? topics : [];
  const knownIds = new Set(safeTopics.filter((topic) => nonEmptyString(topic?.id)).map((topic) => topic.id));
  const brokenReferences = new Set<string>();

  for (const topic of safeTopics) {
    if (!nonEmptyString(topic?.id) || !Array.isArray(topic.relatedTopicIds)) {
      continue;
    }

    for (const relatedTopicId of topic.relatedTopicIds) {
      if (!nonEmptyString(relatedTopicId) || !knownIds.has(relatedTopicId)) {
        brokenReferences.add(`${topic.id} -> ${String(relatedTopicId)}`);
      }
    }
  }

  return sortStable(brokenReferences);
}

export function getMissingMetricTopics(
  topics: readonly GuideTopic[],
  metrics: readonly GuideMetricInventoryItem[],
): GuideMetricId[] {
  const safeTopics = Array.isArray(topics) ? topics : [];
  const invalidMetricIds = new Set<GuideMetricId>();

  for (const metric of Array.isArray(metrics) ? metrics : []) {
    if (!nonEmptyString(metric?.id)) {
      continue;
    }

    const topic = safeTopics.find((candidate) => candidate?.id === metric.topicId);
    if (!topic || !Array.isArray(topic.metrics) || !topic.metrics.includes(metric.id)) {
      invalidMetricIds.add(metric.id);
    }
  }

  return sortStable(invalidMetricIds);
}

export function getUninventoriedTopicMetrics(
  topics: readonly GuideTopic[],
  metrics: readonly GuideMetricInventoryItem[],
): GuideMetricId[] {
  const safeMetrics = Array.isArray(metrics) ? metrics : [];
  const uninventoriedIds = new Set<GuideMetricId>();

  for (const topic of Array.isArray(topics) ? topics : []) {
    if (!nonEmptyString(topic?.id) || !Array.isArray(topic.metrics)) {
      continue;
    }

    for (const metricId of topic.metrics) {
      if (!nonEmptyString(metricId)
        || !safeMetrics.some((metric) => metric?.id === metricId && metric.topicId === topic.id)) {
        uninventoriedIds.add(metricId);
      }
    }
  }

  return sortStable(uninventoriedIds);
}

export function getIncompatibleGuideMetricSurfaces(
  topics: readonly GuideTopic[],
  metrics: readonly GuideMetricInventoryItem[],
): GuideMetricId[] {
  const safeTopics = Array.isArray(topics) ? topics : [];
  const incompatibleIds = new Set<GuideMetricId>();

  for (const metric of Array.isArray(metrics) ? metrics : []) {
    if (!nonEmptyString(metric?.id)) {
      continue;
    }

    const topic = safeTopics.find((candidate) => candidate?.id === metric.topicId);
    if (topic && Array.isArray(topic.metrics) && topic.metrics.includes(metric.id)
      && (!Array.isArray(topic.surfaces) || !topic.surfaces.includes(metric.surface))) {
      incompatibleIds.add(metric.id);
    }
  }

  return sortStable(incompatibleIds);
}

export function getIncompleteEditorialTopics(topics: readonly GuideTopic[]): GuideTopicId[] {
  const incompleteIds = new Set<GuideTopicId>();

  for (const topic of Array.isArray(topics) ? topics : []) {
    if (!nonEmptyString(topic?.id)) {
      continue;
    }

    if (!isCompleteEditorialTopic(topic) || hasDuplicateSearchTerms(topic)) {
      incompleteIds.add(topic.id);
    }
  }

  return sortStable(incompleteIds);
}

export function getMissingGuideTopicRoutes(
  topics: readonly GuideTopic[],
  routes: GuideTopicRouteMap,
): GuideTopicId[] {
  const missingIds = new Set<GuideTopicId>();

  for (const topic of Array.isArray(topics) ? topics : []) {
    if (!nonEmptyString(topic?.id)) {
      continue;
    }

    const section = (routes as Record<string, unknown> | undefined)?.[topic.id];
    if (section !== "understand" && section !== "calculations") {
      missingIds.add(topic.id);
    }
  }

  return sortStable(missingIds);
}

export function getInvalidGuideTopicRouteIds(routes: GuideTopicRouteMap): GuideTopicId[] {
  const safeRoutes = routes && typeof routes === "object"
    ? routes as Record<string, unknown>
    : undefined;
  const invalidIds = new Set<GuideTopicId>();

  for (const topicId of GUIDE_TOPIC_IDS) {
    if (!safeRoutes || !Object.prototype.hasOwnProperty.call(safeRoutes, topicId)) {
      continue;
    }

    const section = safeRoutes[topicId];
    if (section !== "understand" && section !== "calculations") {
      invalidIds.add(topicId);
    }
  }

  return sortStable(invalidIds);
}

export function getUnexpectedGuideTopicRouteIds(routes: GuideTopicRouteMap): string[] {
  const knownIds = new Set<string>(GUIDE_TOPIC_IDS);
  const routeIds = routes && typeof routes === "object" ? Object.keys(routes) : [];
  return sortStable(routeIds.filter((routeId) => !knownIds.has(routeId)));
}
