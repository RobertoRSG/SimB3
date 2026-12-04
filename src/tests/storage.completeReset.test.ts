import { describe, expect, it, vi } from "vitest";
import { V2_GUIDED_ONBOARDING_STORAGE_KEY } from "../onboarding/onboardingPreference";
import { completeLocalDataReset } from "../storage/completeReset";

function createStorage(initialValue: string | null = "saved") {
  const values = new Map<string, string>();
  if (initialValue !== null) values.set(V2_GUIDED_ONBOARDING_STORAGE_KEY, initialValue);

  return {
    values,
    storage: {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => values.set(key, value)),
      removeItem: vi.fn((key: string) => values.delete(key)),
    },
  };
}

describe("completeLocalDataReset", () => {
  it("waits for persistence before removing preferences and project data", async () => {
    const order: string[] = [];
    let releasePersistence!: () => void;
    const waiting = new Promise<void>((resolve) => {
      releasePersistence = () => {
        order.push("persistence-finished");
        resolve();
      };
    });
    const { storage, values } = createStorage();
    storage.removeItem.mockImplementation((key) => {
      order.push("preference-removed");
      return values.delete(key);
    });
    const clearStoredProjectState = vi.fn(async () => {
      order.push("project-cleared");
    });
    const invalidateRuntime = vi.fn(() => order.push("runtime-invalidated"));
    const reload = vi.fn(() => order.push("reloaded"));

    const reset = completeLocalDataReset({
      preferenceStorage: storage,
      waitForPersistence: () => waiting,
      clearStoredProjectState,
      invalidateRuntime,
      reload,
    });

    expect(order).toEqual([]);
    expect(clearStoredProjectState).not.toHaveBeenCalled();
    releasePersistence();
    await reset;

    expect(order).toEqual([
      "persistence-finished",
      "preference-removed",
      "project-cleared",
      "runtime-invalidated",
      "reloaded",
    ]);
  });

  it("does not touch IndexedDB when preference removal fails", async () => {
    const { storage } = createStorage();
    storage.removeItem.mockImplementation(() => false);
    storage.getItem.mockReturnValue("still-present");
    const clearStoredProjectState = vi.fn();

    await expect(completeLocalDataReset({
      preferenceStorage: storage,
      waitForPersistence: async () => {},
      clearStoredProjectState,
      invalidateRuntime: vi.fn(),
      reload: vi.fn(),
    })).rejects.toThrow("preferência do onboarding");
    expect(clearStoredProjectState).not.toHaveBeenCalled();
  });

  it("restores the preference and preserves runtime when IndexedDB clearing fails", async () => {
    const { storage, values } = createStorage("saved");
    const invalidateRuntime = vi.fn();
    const reload = vi.fn();

    await expect(completeLocalDataReset({
      preferenceStorage: storage,
      waitForPersistence: async () => {},
      clearStoredProjectState: async () => {
        throw new Error("transaction aborted");
      },
      invalidateRuntime,
      reload,
    })).rejects.toThrow("transaction aborted");

    expect(values.get(V2_GUIDED_ONBOARDING_STORAGE_KEY)).toBe("saved");
    expect(invalidateRuntime).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });
});
