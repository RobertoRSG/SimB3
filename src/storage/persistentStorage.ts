type PersistentStorage = {
  persist?: () => Promise<boolean>;
};

export async function requestPersistentStorage(
  storage: PersistentStorage | undefined,
): Promise<boolean> {
  try {
    return (await storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
