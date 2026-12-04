import type { GuideMetricInventoryItem, GuideTopic } from "./guideTypes";

export function normalizeGuideSearchTerm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function compareCodeUnits(left: string, right: string): number {
  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

function getSearchableText(
  topic: GuideTopic,
  metrics: readonly GuideMetricInventoryItem[],
): string {
  const metricLabels = metrics
    .filter((metric) => metric.topicId === topic.id)
    .map((metric) => metric.label);

  return normalizeGuideSearchTerm([
    topic.title,
    topic.summary,
    ...topic.searchTerms,
    ...metricLabels,
  ].join(" "));
}

export function searchGuideTopics(
  topics: readonly GuideTopic[],
  metrics: readonly GuideMetricInventoryItem[],
  query: string,
): GuideTopic[] {
  const tokens = normalizeGuideSearchTerm(query).split(" ").filter(Boolean);

  if (tokens.length === 0) {
    return [];
  }

  return topics
    .filter((topic) => {
      const searchableText = getSearchableText(topic, metrics);
      return tokens.every((token) => searchableText.includes(token));
    })
    .slice()
    .sort((left, right) => {
      const titleOrder = compareCodeUnits(left.title, right.title);
      return titleOrder === 0 ? compareCodeUnits(left.id, right.id) : titleOrder;
    });
}
