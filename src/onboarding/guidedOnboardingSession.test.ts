import { describe, expect, it } from "vitest";
import {
  GUIDED_ONBOARDING_THESES,
  createGuidedOnboardingSession,
  executeGuidedOnboardingPurchase,
  generateNextGuidedOnboardingSegment,
  revealGuidedOnboardingDays,
} from "./guidedOnboardingSession";

describe("guided onboarding session contracts", () => {
  it("maps the three approved theses to fixed seeds and the existing scenarios", () => {
    expect(GUIDED_ONBOARDING_THESES).toEqual([
      expect.objectContaining({
        id: "stability",
        scenarioKind: "volatile_sideways",
        seed: 17031,
      }),
      expect.objectContaining({
        id: "growth",
        scenarioKind: "gradual_up",
        seed: 17061,
      }),
      expect.objectContaining({
        id: "recovery",
        scenarioKind: "crisis_recovery",
        seed: 17091,
      }),
    ]);
  });

  it.each(GUIDED_ONBOARDING_THESES.map((thesis) => [thesis.id]))(
    "starts thesis %s with isolated cash and requires one guided purchase",
    (thesisId) => {
      let session = createGuidedOnboardingSession(
        thesisId,
        "2026-08-17T12:00:00.000Z",
      );

      expect(session.account).toMatchObject({
        simulationId: `guided-demo-${thesisId}`,
        initialCapital: 100_000,
        cashBalance: 100_000,
        currentDay: 0,
        positions: [],
      });
      expect(session).toMatchObject({
        phase: "ready_for_purchase",
        selectedTicker: "PETR4",
        simulatedOrders: [],
        marketSegments: [],
        marketCandles: [],
        dailyAccountSnapshots: [],
        timelineEvents: [],
      });
      expect(() => generateNextGuidedOnboardingSegment(session)).toThrow(
        "Faça a compra demonstrativa antes de gerar o mercado.",
      );

      session = executeGuidedOnboardingPurchase(
        session,
        "2026-08-17T12:00:30.000Z",
      );

      expect(session).toMatchObject({
        phase: "ready_for_30",
        account: {
          cashBalance: 95_730,
          positions: [
            {
              ticker: "PETR4",
              quantity: 100,
              averagePrice: 42.7,
              lastPrice: 42.7,
            },
          ],
        },
        simulatedOrders: [
          {
            side: "buy",
            ticker: "PETR4",
            quantity: 100,
            price: 42.7,
            grossValue: 4_270,
          },
        ],
        timelineEvents: [
          {
            kind: "order_executed",
            day: 0,
            cashImpact: -4_270,
            portfolioValueAfter: 100_000,
          },
        ],
      });
      expect(() => executeGuidedOnboardingPurchase(session)).toThrow(
        "A compra demonstrativa já foi concluída.",
      );
      expect("projectState" in session).toBe(false);
      expect("persist" in session).toBe(false);
      expect("indexedDb" in session).toBe(false);
      expect("exportProject" in session).toBe(false);
      expect("importProject" in session).toBe(false);
    },
  );

  it.each(["step", "play", "speed"] as const)(
    "generates 30 + 150 days and confirms both stages with %s playback",
    (choice) => {
      let session = createGuidedOnboardingSession(
        "stability",
        "2026-08-17T12:00:00.000Z",
      );
      session = executeGuidedOnboardingPurchase(
        session,
        "2026-08-17T12:00:30.000Z",
      );

      session = generateNextGuidedOnboardingSegment(
        session,
        "2026-08-17T12:01:00.000Z",
      );
      expect(session.marketSegments).toHaveLength(1);
      expect(session.marketSegments[0]).toMatchObject({
        startDay: 0,
        endDay: 30,
        seed: 17031,
      });
      expect(session.phase).toBe("exploring_30");
      expect(session.confirmedDaysInStage).toBe(0);

      session = revealGuidedOnboardingDays(session, {
        choice,
        maxDays: 1,
        updatedAt: "2026-08-17T12:02:00.000Z",
      });
      expect(session.account.currentDay).toBe(1);
      expect(session.confirmedDaysInStage).toBe(1);
      expect(session.playbackChoice).toBe(choice);
      expect(session.timelineEvents[session.timelineEvents.length - 1]).toMatchObject({
        kind: "time_advanced",
        day: 1,
      });

      session = revealGuidedOnboardingDays(session, {
        choice,
        maxDays: 29,
        updatedAt: "2026-08-17T12:03:00.000Z",
      });
      expect(session.account.currentDay).toBe(30);
      expect(session.phase).toBe("ready_for_150");

      session = generateNextGuidedOnboardingSegment(
        session,
        "2026-08-17T12:04:00.000Z",
      );
      expect(session.marketSegments).toHaveLength(2);
      expect(session.marketSegments[1]).toMatchObject({
        startDay: 30,
        endDay: 180,
        seed: 17181,
      });
      expect(session.phase).toBe("exploring_150");
      expect(session.confirmedDaysInStage).toBe(0);

      session = revealGuidedOnboardingDays(session, {
        choice,
        maxDays: 1,
        updatedAt: "2026-08-17T12:05:00.000Z",
      });
      expect(session.account.currentDay).toBe(31);
      expect(session.confirmedDaysInStage).toBe(1);

      session = revealGuidedOnboardingDays(session, {
        choice,
        maxDays: 149,
        updatedAt: "2026-08-17T12:06:00.000Z",
      });
      expect(session.account.currentDay).toBe(180);
      expect(session.phase).toBe("completed");
      expect(session.marketSegments.map((segment) => segment.endDay - segment.startDay)).toEqual([
        30,
        150,
      ]);
    },
  );
});
