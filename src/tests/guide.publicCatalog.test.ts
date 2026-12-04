import { describe, expect, it } from "vitest";
import {
  GUIDE_TOPICS,
  findGuideTopicForProduct,
  getGuideTopicsForProduct,
} from "../guide/guideCatalog";

describe("public guide catalog", () => {
  it("removes topics that exist exclusively for the legacy V1 surface", () => {
    const publicTopics = getGuideTopicsForProduct(false);

    expect(publicTopics.length).toBeLessThan(GUIDE_TOPICS.length);
    expect(publicTopics.every((topic) => topic.surfaces.some((surface) => surface !== "v1-legacy")))
      .toBe(true);
    expect(publicTopics.map((topic) => topic.id)).not.toContain("v1-monte-carlo");
    expect(findGuideTopicForProduct("v1-monte-carlo", false)).toBeNull();
  });

  it("keeps the complete catalog in the internal legacy build", () => {
    expect(getGuideTopicsForProduct(true)).toEqual(GUIDE_TOPICS);
    expect(findGuideTopicForProduct("v1-monte-carlo", true)?.id).toBe("v1-monte-carlo");
  });
});
