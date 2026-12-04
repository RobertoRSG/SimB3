import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("guided onboarding isolation boundary", () => {
  it("has no dependency on project persistence, import or export", () => {
    const source = readFileSync(
      new URL("./guidedOnboardingSession.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("ProjectState");
    expect(source).not.toContain("indexedDb");
    expect(source).not.toContain("projectExport");
    expect(source).not.toContain("importProject");
    expect(source).not.toContain("exportProject");
    expect(source).not.toContain("localStorage");
  });
});
