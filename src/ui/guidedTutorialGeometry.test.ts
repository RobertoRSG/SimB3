import { describe, expect, it } from "vitest";
import { calculateGuidedTutorialGeometry } from "./guidedTutorialGeometry";

describe("guided tutorial geometry", () => {
  it("builds four mask rectangles around a padded target and clamps the desktop card", () => {
    const geometry = calculateGuidedTutorialGeometry({
      viewport: { width: 1440, height: 1000 },
      target: { left: 100, top: 120, width: 700, height: 220 },
      card: { width: 340, height: 280 },
    });

    expect(geometry.mode).toBe("adjacent");
    expect(geometry.spotlight).toEqual({ left: 92, top: 112, width: 716, height: 236 });
    expect(geometry.mask).toHaveLength(4);
    expect(geometry.card.left).toBeGreaterThanOrEqual(16);
    expect(geometry.card.left + geometry.card.width).toBeLessThanOrEqual(1424);
    expect(geometry.card.top + geometry.card.height).toBeLessThanOrEqual(984);
  });

  it("places the card below a wide target when neither side has enough room", () => {
    const geometry = calculateGuidedTutorialGeometry({
      viewport: { width: 1440, height: 1000 },
      target: { left: 34, top: 300, width: 1372, height: 210 },
      card: { width: 360, height: 280 },
    });

    expect(geometry.card.top).toBeGreaterThanOrEqual(geometry.spotlight!.top + geometry.spotlight!.height + 16);
    expect(geometry.card.left).toBeGreaterThanOrEqual(16);
    expect(geometry.card.left + geometry.card.width).toBeLessThanOrEqual(1424);
  });

  it("uses a bottom sheet on mobile without horizontal overflow", () => {
    const geometry = calculateGuidedTutorialGeometry({
      viewport: { width: 390, height: 844 },
      target: { left: 8, top: 72, width: 374, height: 260 },
      card: { width: 500, height: 260 },
    });

    expect(geometry.mode).toBe("bottom-sheet");
    expect(geometry.card).toMatchObject({ left: 12, width: 366 });
    expect(geometry.card.left + geometry.card.width).toBe(378);
    expect(geometry.card.top + geometry.card.height).toBeLessThanOrEqual(832);
  });

  it("returns a centered fallback when no target is mounted", () => {
    const geometry = calculateGuidedTutorialGeometry({
      viewport: { width: 900, height: 700 },
      target: null,
      card: { width: 360, height: 220 },
    });

    expect(geometry.mode).toBe("fallback");
    expect(geometry.spotlight).toBeNull();
    expect(geometry.mask).toHaveLength(1);
    expect(geometry.card.left).toBe(270);
    expect(geometry.card.top).toBe(240);
  });
});
