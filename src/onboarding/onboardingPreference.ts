export const V2_GUIDED_ONBOARDING_STORAGE_KEY =
  "simulador-b3:v2-guided-onboarding:v1";

export interface OnboardingPreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ResettableOnboardingPreferenceStorage extends OnboardingPreferenceStorage {
  removeItem(key: string): void;
}

type GuidedOnboardingPreferenceStatus = "skipped" | "completed";

interface GuidedOnboardingPreference {
  version: 1;
  status: GuidedOnboardingPreferenceStatus;
}

export function shouldAutoOpenGuidedOnboarding(
  storage: OnboardingPreferenceStorage | null,
): boolean {
  if (!storage) return true;

  try {
    const raw = storage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    if (!raw) return true;

    const parsed: unknown = JSON.parse(raw);
    return !isGuidedOnboardingPreference(parsed);
  } catch {
    return true;
  }
}

export function markGuidedOnboardingSkipped(
  storage: OnboardingPreferenceStorage | null,
): void {
  writePreference(storage, "skipped");
}

export function markGuidedOnboardingCompleted(
  storage: OnboardingPreferenceStorage | null,
): void {
  writePreference(storage, "completed");
}

export function resolveBrowserOnboardingPreferenceStorage(): OnboardingPreferenceStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function resolveBrowserResettableOnboardingPreferenceStorage():
  ResettableOnboardingPreferenceStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function removeGuidedOnboardingPreferenceStrict(
  storage: ResettableOnboardingPreferenceStorage | null,
): string | null {
  if (!storage) {
    throw new Error("Não foi possível acessar a preferência do onboarding.");
  }

  try {
    const previousValue = storage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    storage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    if (storage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY) !== null) {
      throw new Error("A preferência continuou presente depois da remoção.");
    }
    return previousValue;
  } catch {
    throw new Error("Não foi possível remover e verificar a preferência do onboarding.");
  }
}

export function restoreGuidedOnboardingPreferenceStrict(
  storage: ResettableOnboardingPreferenceStorage | null,
  previousValue: string | null,
): void {
  if (!storage) {
    throw new Error("Não foi possível acessar a preferência do onboarding para restauração.");
  }

  try {
    if (previousValue === null) {
      storage.removeItem(V2_GUIDED_ONBOARDING_STORAGE_KEY);
    } else {
      storage.setItem(V2_GUIDED_ONBOARDING_STORAGE_KEY, previousValue);
    }

    if (storage.getItem(V2_GUIDED_ONBOARDING_STORAGE_KEY) !== previousValue) {
      throw new Error("A preferência restaurada não corresponde ao valor anterior.");
    }
  } catch {
    throw new Error("Não foi possível restaurar e verificar a preferência do onboarding.");
  }
}

function writePreference(
  storage: OnboardingPreferenceStorage | null,
  status: GuidedOnboardingPreferenceStatus,
): void {
  if (!storage) return;

  const value: GuidedOnboardingPreference = { version: 1, status };
  try {
    storage.setItem(V2_GUIDED_ONBOARDING_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // The onboarding remains usable even when local persistence is unavailable.
  }
}

function isGuidedOnboardingPreference(value: unknown): value is GuidedOnboardingPreference {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<GuidedOnboardingPreference>;
  return (
    candidate.version === 1 &&
    (candidate.status === "skipped" || candidate.status === "completed")
  );
}
