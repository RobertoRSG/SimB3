import { describe, expect, it } from "vitest";
import {
  createGuidedOnboardingSession,
  executeGuidedOnboardingPurchase,
  generateNextGuidedOnboardingSegment,
  revealGuidedOnboardingDays,
} from "./guidedOnboardingSession";
import {
  advanceGuidedTutorial,
  createGuidedTutorialState,
  focusGuidedTutorialOnPlayingChart,
  isGuidedTutorialActionAllowed,
  resolveGuidedTutorialPresentation,
  retreatGuidedTutorial,
  type GuidedTutorialState,
} from "./guidedOnboardingTutorial";

describe("guided onboarding tutorial contract", () => {
  it("uses eight stable steps and gates progression on the guided purchase", () => {
    let session = createGuidedOnboardingSession("stability", "2026-08-17T12:00:00.000Z");
    let tutorial = createGuidedTutorialState();

    expect(resolveGuidedTutorialPresentation(tutorial, session)).toMatchObject({
      stepNumber: 1,
      totalSteps: 8,
      targetId: "order-ticket",
      canAdvance: false,
      allowedActions: ["submit-purchase"],
    });

    session = executeGuidedOnboardingPurchase(session, "2026-08-17T12:00:30.000Z");
    expect(resolveGuidedTutorialPresentation(tutorial, session)).toMatchObject({
      targetId: "position-result",
      canAdvance: true,
      allowedActions: [],
    });
    tutorial = advanceGuidedTutorial(tutorial, session);
    expect(tutorial.stepId).toBe("generate-30");
    expect(resolveGuidedTutorialPresentation(tutorial, session)).toMatchObject({
      stepNumber: 2,
      targetId: "market-generate",
      canAdvance: false,
      allowedActions: ["generate"],
    });

    session = generateNextGuidedOnboardingSegment(session, "2026-08-17T12:01:00.000Z");
    expect(resolveGuidedTutorialPresentation(tutorial, session).canAdvance).toBe(true);
    tutorial = advanceGuidedTutorial(tutorial, session);
    expect(tutorial.stepId).toBe("reveal-first-day");
    expect(resolveGuidedTutorialPresentation(tutorial, session)).toMatchObject({
      stepNumber: 3,
      targetId: "market-playback",
      canAdvance: false,
      allowedActions: ["play", "pause", "step", "speed"],
    });

    session = revealGuidedOnboardingDays(session, {
      choice: "step",
      maxDays: 1,
      updatedAt: "2026-08-17T12:02:00.000Z",
    });
    tutorial = advanceGuidedTutorial(tutorial, session);
    expect(tutorial.stepId).toBe("complete-30");
    expect(resolveGuidedTutorialPresentation(tutorial, session).allowedActions).toContain("finish");

    session = revealGuidedOnboardingDays(session, {
      choice: "play",
      maxDays: 29,
      updatedAt: "2026-08-17T12:03:00.000Z",
    });
    tutorial = advanceGuidedTutorial(tutorial, session);
    expect(tutorial).toMatchObject({ stepId: "read-30", readingTarget: "timeline" });
  });

  it("visits short readings without increasing the eight-step count", () => {
    let session = createGuidedOnboardingSession("growth");
    session = executeGuidedOnboardingPurchase(session);
    session = generateNextGuidedOnboardingSegment(session);
    session = revealGuidedOnboardingDays(session, { choice: "step", maxDays: 30 });
    let tutorial: GuidedTutorialState = { stepId: "read-30", readingTarget: "timeline" };

    expect(resolveGuidedTutorialPresentation(tutorial, session)).toMatchObject({
      stepNumber: 5,
      totalSteps: 8,
      targetId: "timeline",
      readingPosition: 1,
      readingTotal: 4,
    });
    tutorial = advanceGuidedTutorial(tutorial, session);
    expect(tutorial.readingTarget).toBe("position");
    tutorial = advanceGuidedTutorial(tutorial, session);
    expect(tutorial.readingTarget).toBe("equity");
    tutorial = advanceGuidedTutorial(tutorial, session);
    expect(tutorial.readingTarget).toBe("chart");
    tutorial = advanceGuidedTutorial(tutorial, session);
    expect(tutorial).toEqual({ stepId: "extend-180", readingTarget: null });
  });

  it("goes back through explanations without mutating or rewinding the session", () => {
    let session = createGuidedOnboardingSession("recovery");
    session = executeGuidedOnboardingPurchase(session);
    session = generateNextGuidedOnboardingSegment(session);
    session = revealGuidedOnboardingDays(session, { choice: "speed", maxDays: 30 });
    const before = structuredClone(session);

    const previous = retreatGuidedTutorial({ stepId: "read-30", readingTarget: "position" });

    expect(previous).toEqual({ stepId: "read-30", readingTarget: "timeline" });
    expect(session).toEqual(before);
    expect(session.account.currentDay).toBe(30);
  });

  it("offers speeds and an immediate escape in the 180-day step without relaxing D0-D30", () => {
    let session = createGuidedOnboardingSession("stability");
    session = executeGuidedOnboardingPurchase(session);
    session = generateNextGuidedOnboardingSegment(session);
    const firstSegmentStep = { stepId: "reveal-first-day", readingTarget: null } as const;

    expect(isGuidedTutorialActionAllowed(firstSegmentStep, session, "finish")).toBe(false);
    session = revealGuidedOnboardingDays(session, { choice: "step", maxDays: 30 });
    const tutorial = { stepId: "extend-180", readingTarget: null } as const;

    expect(resolveGuidedTutorialPresentation(tutorial, session).allowedActions).toEqual(["generate"]);
    session = generateNextGuidedOnboardingSegment(session);
    expect(resolveGuidedTutorialPresentation(tutorial, session).allowedActions).toEqual([
      "play",
      "pause",
      "step",
      "speed",
      "finish",
    ]);
    expect(isGuidedTutorialActionAllowed(tutorial, session, "finish")).toBe(true);
    expect(isGuidedTutorialActionAllowed(tutorial, session, "generate")).toBe(false);
  });

  it("focuses the live chart only after Play is allowed and keeps playback controls available", () => {
    let session = createGuidedOnboardingSession("growth");
    const initial = createGuidedTutorialState();

    expect(focusGuidedTutorialOnPlayingChart(initial, session)).toEqual(initial);

    session = executeGuidedOnboardingPurchase(session);
    const generationStep = advanceGuidedTutorial(initial, session);
    session = generateNextGuidedOnboardingSegment(session);
    const playbackStep = advanceGuidedTutorial(generationStep, session);
    const observingChart = focusGuidedTutorialOnPlayingChart(playbackStep, session);

    expect(observingChart).toEqual({
      stepId: "reveal-first-day",
      readingTarget: "chart",
    });
    expect(resolveGuidedTutorialPresentation(observingChart, session)).toMatchObject({
      stepNumber: 3,
      totalSteps: 8,
      targetId: "chart",
      title: "Observe o gráfico sendo preenchido",
      allowedActions: ["play", "pause", "step", "speed"],
      interactiveTargetIds: ["market-playback"],
    });
    expect(retreatGuidedTutorial(observingChart)).toEqual({
      stepId: "reveal-first-day",
      readingTarget: null,
    });
    expect(session.account.currentDay).toBe(0);
  });

  it("focuses the live chart after Play is allowed for the 150-day extension", () => {
    let session = createGuidedOnboardingSession("recovery");
    session = executeGuidedOnboardingPurchase(session);
    session = generateNextGuidedOnboardingSegment(session);
    session = revealGuidedOnboardingDays(session, { choice: "step", maxDays: 30 });
    const extensionStep = { stepId: "extend-180", readingTarget: null } as const;

    expect(focusGuidedTutorialOnPlayingChart(extensionStep, session)).toEqual(extensionStep);

    session = generateNextGuidedOnboardingSegment(session);
    const observingChart = focusGuidedTutorialOnPlayingChart(extensionStep, session);

    expect(observingChart).toEqual({ stepId: "extend-180", readingTarget: "chart" });
    expect(resolveGuidedTutorialPresentation(observingChart, session)).toMatchObject({
      stepNumber: 6,
      totalSteps: 8,
      targetId: "chart",
      title: "Observe o horizonte se ampliar",
      allowedActions: ["play", "pause", "step", "speed", "finish"],
      interactiveTargetIds: ["market-playback"],
    });
    expect(retreatGuidedTutorial(observingChart)).toEqual({
      stepId: "extend-180",
      readingTarget: null,
    });
    expect(session.account.currentDay).toBe(30);
  });
});
