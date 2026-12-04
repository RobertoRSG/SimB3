import { describe, expect, it } from "vitest";
import {
  createGuidedOnboardingSession,
  executeGuidedOnboardingPurchase,
  generateNextGuidedOnboardingSegment,
  revealGuidedOnboardingDays,
} from "./guidedOnboardingSession";
import { buildGuidedOnboardingReading } from "./guidedOnboardingReading";

describe("guided onboarding checkpoint reading", () => {
  it("explains the completed purchase before any market day changes its result", () => {
    let session = createGuidedOnboardingSession("stability", "2026-08-17T12:00:00.000Z");
    session = executeGuidedOnboardingPurchase(session, "2026-08-17T12:00:30.000Z");

    const reading = buildGuidedOnboardingReading(session, 30);

    expect(reading.position).toEqual({
      ticker: "PETR4",
      quantity: 100,
      averagePrice: 42.7,
      currentPrice: 42.7,
      costBasis: 4_270,
      currentValue: 4_270,
      unrealizedResult: 0,
      unrealizedResultPercent: 0,
      body: expect.stringContaining("começa em zero"),
    });
    expect(reading.equity.current).toBe(100_000);
  });

  it("derives the 30-day interpretation only from confirmed demo state", () => {
    let session = createGuidedOnboardingSession("growth", "2026-08-17T12:00:00.000Z");
    session = executeGuidedOnboardingPurchase(session);
    session = generateNextGuidedOnboardingSegment(session, "2026-08-17T12:01:00.000Z");
    session = revealGuidedOnboardingDays(session, {
      choice: "play",
      maxDays: 30,
      updatedAt: "2026-08-17T12:02:00.000Z",
    });
    const before = structuredClone(session);

    const reading = buildGuidedOnboardingReading(session, 30);

    expect(reading.timeline).toMatchObject({ confirmedDay: 30, segmentCount: 1 });
    expect(reading.equity).toMatchObject({ initial: 100_000, checkpointDay: 30 });
    expect(reading.chart).toMatchObject({ ticker: "PETR4", firstDay: 1, lastDay: 30 });
    expect(reading.chart.confirmedCandles).toBe(30);
    expect(reading.position).toMatchObject({
      ticker: "PETR4",
      quantity: 100,
      averagePrice: 42.7,
      currentPrice: expect.any(Number),
      unrealizedResult: expect.any(Number),
      unrealizedResultPercent: expect.any(Number),
    });
    expect(reading.position.currentValue - reading.position.costBasis).toBeCloseTo(
      reading.position.unrealizedResult,
      8,
    );
    expect(reading.timeline.body).toContain("ledger");
    expect(reading.equity.body).toContain("não é promessa");
    expect(reading.chart.body).toContain("somente candles confirmados");
    expect(JSON.stringify(reading)).not.toMatch(/comprar|vender|recomend/i);
    expect(session).toEqual(before);
  });

  it("compares day 0, day 30 and day 180 without projecting a future return", () => {
    let session = createGuidedOnboardingSession("recovery", "2026-08-17T12:00:00.000Z");
    session = executeGuidedOnboardingPurchase(session);
    session = generateNextGuidedOnboardingSegment(session);
    session = revealGuidedOnboardingDays(session, { choice: "step", maxDays: 30 });
    session = generateNextGuidedOnboardingSegment(session);
    session = revealGuidedOnboardingDays(session, { choice: "speed", maxDays: 150 });

    const reading = buildGuidedOnboardingReading(session, 180);

    expect(reading.timeline).toMatchObject({ confirmedDay: 180, segmentCount: 2 });
    expect(reading.equity.day30).toEqual(expect.any(Number));
    expect(reading.equity.current).toEqual(expect.any(Number));
    expect(reading.chart).toMatchObject({ firstDay: 1, lastDay: 180, confirmedCandles: 180 });
    expect(reading.position.body).toContain("resultado não realizado");
    expect(reading.equity.body).toContain("dia 0, o dia 30 e o dia 180");
    expect(reading.chart.body).toContain("horizonte ampliado");
    expect(JSON.stringify(reading)).not.toMatch(/esperado|provável|garant/i);
  });
});
