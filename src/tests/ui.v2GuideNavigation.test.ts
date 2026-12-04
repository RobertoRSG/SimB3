import { describe, expect, it } from "vitest";
import type { GuideTopicId } from "../guide/guideTypes";
import {
  captureGuideReturnContext,
  resolveGuideReturnContext,
  resolveGuideTopicLocation,
  shouldConfirmGuideExit,
  type GuideReturnContext,
} from "../ui/v2GuideNavigation";

describe("V2 guide navigation", () => {
  it.each([
    {
      label: "V2 Market",
      origin: {
        simulationId: "simulation-a",
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "market",
        analysisMode: "market",
      },
    },
    {
      label: "V2 Risk",
      origin: {
        simulationId: "simulation-a",
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "market",
        analysisMode: "risk",
      },
    },
    {
      label: "V2 Payoff",
      origin: {
        simulationId: "simulation-a",
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "market",
        analysisMode: "payoff",
      },
    },
    {
      label: "Options",
      origin: {
        simulationId: "simulation-a",
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "options",
        analysisMode: "market",
      },
    },
    {
      label: "V1",
      origin: {
        simulationId: "simulation-a",
        isV2WorkspaceEnabled: false,
        v2WorkspaceTab: "market",
        analysisMode: "market",
      },
    },
  ] satisfies Array<{ label: string; origin: GuideReturnContext }>) (
    "captures and clones the $label origin",
    ({ origin }) => {
      const captured = captureGuideReturnContext(origin);

      expect(captured).toEqual(origin);
      expect(captured).not.toBe(origin);
    },
  );

  it("routes deep links through the lightweight topic category registry", () => {
    expect(resolveGuideTopicLocation("synthetic-market")).toEqual({
      section: "understand",
      topicId: "synthetic-market",
    });
    expect(resolveGuideTopicLocation("risk-free-rate")).toEqual({
      section: "calculations",
      topicId: "risk-free-rate",
    });
  });

  it("keeps the captured origin unchanged when another guide topic opens", () => {
    const origin = captureGuideReturnContext({
      simulationId: "simulation-a",
      isV2WorkspaceEnabled: true,
      v2WorkspaceTab: "options",
      analysisMode: "market",
    });

    resolveGuideTopicLocation("synthetic-market");
    resolveGuideTopicLocation("expected-shortfall");

    expect(origin).toEqual({
      simulationId: "simulation-a",
      isV2WorkspaceEnabled: true,
      v2WorkspaceTab: "options",
      analysisMode: "market",
    });
  });

  it("routes an unknown runtime topic ID to the guide overview", () => {
    expect(resolveGuideTopicLocation("missing-topic" as GuideTopicId)).toEqual({
      section: "overview",
      topicId: null,
    });
  });

  it("falls back to the first available simulation in V2 Market when the origin was removed", () => {
    expect(
      resolveGuideReturnContext(
        {
          simulationId: "removed-simulation",
          isV2WorkspaceEnabled: false,
          v2WorkspaceTab: "options",
          analysisMode: "risk",
        },
        ["simulation-b", "simulation-c"],
        () => true,
      ),
    ).toEqual({
      simulationId: "simulation-b",
      isV2WorkspaceEnabled: true,
      v2WorkspaceTab: "market",
      analysisMode: "market",
    });
  });

  it.each([
    { v2WorkspaceTab: "options", analysisMode: "market" },
    { v2WorkspaceTab: "market", analysisMode: "payoff" },
    { v2WorkspaceTab: "market", analysisMode: "risk" },
    { v2WorkspaceTab: "market", analysisMode: "history" },
  ] as const)(
    "converts a $v2WorkspaceTab/$analysisMode origin without an account to V2 Market",
    ({ v2WorkspaceTab, analysisMode }) => {
      expect(
        resolveGuideReturnContext(
          {
            simulationId: "simulation-a",
            isV2WorkspaceEnabled: true,
            v2WorkspaceTab,
            analysisMode,
          },
          ["simulation-a"],
          () => false,
        ),
      ).toEqual({
        simulationId: "simulation-a",
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "market",
        analysisMode: "market",
      });
    },
  );

  it("preserves and clones a valid origin", () => {
    const origin: GuideReturnContext = {
      simulationId: "simulation-a",
      isV2WorkspaceEnabled: true,
      v2WorkspaceTab: "market",
      analysisMode: "risk",
    };

    const resolved = resolveGuideReturnContext(origin, ["simulation-a"], () => true);

    expect(resolved).toEqual(origin);
    expect(resolved).not.toBe(origin);
  });

  it("preserves a history origin when the operational account exists", () => {
    const origin: GuideReturnContext = {
      simulationId: "simulation-a",
      isV2WorkspaceEnabled: true,
      v2WorkspaceTab: "market",
      analysisMode: "history",
    };

    expect(resolveGuideReturnContext(origin, ["simulation-a"], () => true)).toEqual(origin);
  });

  it("returns null when no simulation remains", () => {
    expect(
      resolveGuideReturnContext(
        {
          simulationId: "simulation-a",
          isV2WorkspaceEnabled: true,
          v2WorkspaceTab: "market",
          analysisMode: "market",
        },
        [],
        () => true,
      ),
    ).toBeNull();
  });

  it("returns null when there is no captured origin", () => {
    expect(resolveGuideReturnContext(null, ["simulation-a"], () => true)).toBeNull();
  });

  it("requires exit confirmation only while draft changes exist", () => {
    expect(shouldConfirmGuideExit(true)).toBe(true);
    expect(shouldConfirmGuideExit(false)).toBe(false);
  });

});
