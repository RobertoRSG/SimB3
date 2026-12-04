import { describe, expect, it, vi } from "vitest";
import {
  V2_GUIDED_ONBOARDING_STORAGE_KEY,
  markGuidedOnboardingCompleted,
  markGuidedOnboardingSkipped,
  removeGuidedOnboardingPreferenceStrict,
  restoreGuidedOnboardingPreferenceStrict,
  shouldAutoOpenGuidedOnboarding,
  type OnboardingPreferenceStorage,
  type ResettableOnboardingPreferenceStorage,
} from "./onboardingPreference";

function createMemoryStorage(initialValue: string | null = null): OnboardingPreferenceStorage {
  let value = initialValue;

  return {
    getItem: vi.fn(() => value),
    setItem: vi.fn((_key, nextValue) => {
      value = nextValue;
    }),
  };
}

describe("guided onboarding preference", () => {
  it("opens on the first visit and stays suppressed after skip or completion", () => {
    const skippedStorage = createMemoryStorage();
    expect(shouldAutoOpenGuidedOnboarding(skippedStorage)).toBe(true);

    markGuidedOnboardingSkipped(skippedStorage);
    expect(skippedStorage.setItem).toHaveBeenCalledWith(
      V2_GUIDED_ONBOARDING_STORAGE_KEY,
      JSON.stringify({ version: 1, status: "skipped" }),
    );
    expect(shouldAutoOpenGuidedOnboarding(skippedStorage)).toBe(false);

    const completedStorage = createMemoryStorage();
    markGuidedOnboardingCompleted(completedStorage);
    expect(shouldAutoOpenGuidedOnboarding(completedStorage)).toBe(false);
  });

  it("degrades to a first visit when storage is unavailable, corrupt or from another version", () => {
    const throwingStorage: OnboardingPreferenceStorage = {
      getItem: vi.fn(() => {
        throw new Error("blocked");
      }),
      setItem: vi.fn(() => {
        throw new Error("blocked");
      }),
    };

    expect(shouldAutoOpenGuidedOnboarding(null)).toBe(true);
    expect(shouldAutoOpenGuidedOnboarding(throwingStorage)).toBe(true);
    expect(shouldAutoOpenGuidedOnboarding(createMemoryStorage("not-json"))).toBe(true);
    expect(
      shouldAutoOpenGuidedOnboarding(
        createMemoryStorage(JSON.stringify({ version: 2, status: "completed" })),
      ),
    ).toBe(true);

    expect(() => markGuidedOnboardingSkipped(throwingStorage)).not.toThrow();
    expect(() => markGuidedOnboardingCompleted(throwingStorage)).not.toThrow();
  });
});

describe("guided onboarding preference reset", () => {
  it("removes and verifies only the versioned onboarding preference", () => {
    const values = new Map([
      [V2_GUIDED_ONBOARDING_STORAGE_KEY, "saved-preference"],
      ["unrelated", "keep-me"],
    ]);
    const storage: ResettableOnboardingPreferenceStorage = {
      getItem: vi.fn((key) => values.get(key) ?? null),
      setItem: vi.fn((key, value) => values.set(key, value)),
      removeItem: vi.fn((key) => values.delete(key)),
    };

    expect(removeGuidedOnboardingPreferenceStrict(storage)).toBe("saved-preference");
    expect(values.get(V2_GUIDED_ONBOARDING_STORAGE_KEY)).toBeUndefined();
    expect(values.get("unrelated")).toBe("keep-me");

    restoreGuidedOnboardingPreferenceStrict(storage, "saved-preference");
    expect(values.get(V2_GUIDED_ONBOARDING_STORAGE_KEY)).toBe("saved-preference");
    expect(values.get("unrelated")).toBe("keep-me");
  });

  it("fails closed when removal cannot be verified", () => {
    const storage: ResettableOnboardingPreferenceStorage = {
      getItem: vi.fn(() => "still-present"),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };

    expect(() => removeGuidedOnboardingPreferenceStrict(storage)).toThrow(
      "preferência do onboarding",
    );
  });
});
