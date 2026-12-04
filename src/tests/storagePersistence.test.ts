import { describe, expect, it, vi } from "vitest";
import { requestPersistentStorage } from "../storage/persistentStorage";

describe("persistent storage request", () => {
  it("requests persistence when the browser supports it", async () => {
    const persist = vi.fn().mockResolvedValue(true);

    await expect(requestPersistentStorage({ persist })).resolves.toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it("reports when persistence is not granted", async () => {
    await expect(
      requestPersistentStorage({ persist: () => Promise.resolve(false) }),
    ).resolves.toBe(false);
  });

  it("does nothing when the Storage Manager API is unavailable", async () => {
    await expect(requestPersistentStorage(undefined)).resolves.toBe(false);
    await expect(requestPersistentStorage({})).resolves.toBe(false);
  });

  it("contains rejected requests without surfacing an unhandled error", async () => {
    await expect(
      requestPersistentStorage({ persist: () => Promise.reject(new Error("denied")) }),
    ).resolves.toBe(false);
  });

  it("contains synchronous browser errors", async () => {
    await expect(
      requestPersistentStorage({
        persist: () => {
          throw new Error("unavailable");
        },
      }),
    ).resolves.toBe(false);
  });
});
