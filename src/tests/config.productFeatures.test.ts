import { describe, expect, it } from "vitest";
import {
  resolveProductFeatures,
  resolveV2WorkspaceEnabled,
} from "../config/productFeatures";

describe("product feature configuration", () => {
  it("keeps the legacy V1 surface disabled unless the build opts in explicitly", () => {
    expect(resolveProductFeatures({}).legacyV1Enabled).toBe(false);
    expect(resolveProductFeatures({ VITE_ENABLE_LEGACY_V1: "false" }).legacyV1Enabled).toBe(false);
    expect(resolveProductFeatures({ VITE_ENABLE_LEGACY_V1: "TRUE" }).legacyV1Enabled).toBe(false);
    expect(resolveProductFeatures({ VITE_ENABLE_LEGACY_V1: "true" }).legacyV1Enabled).toBe(true);
  });

  it("forces V2 even when an old internal state still points to V1", () => {
    expect(resolveV2WorkspaceEnabled(false, false)).toBe(true);
    expect(resolveV2WorkspaceEnabled(true, false)).toBe(true);
    expect(resolveV2WorkspaceEnabled(false, true)).toBe(false);
    expect(resolveV2WorkspaceEnabled(true, true)).toBe(true);
  });
});
