export function createLocalId(prefix: string): string {
  return `${prefix}-${createIdToken()}`;
}

function createIdToken(): string {
  const browserCrypto = typeof crypto === "undefined" ? undefined : crypto;
  const randomUuid = browserCrypto?.randomUUID?.();

  if (randomUuid) {
    return randomUuid;
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
