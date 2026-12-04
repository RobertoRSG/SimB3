import {
  removeGuidedOnboardingPreferenceStrict,
  restoreGuidedOnboardingPreferenceStrict,
  type ResettableOnboardingPreferenceStorage,
} from "../onboarding/onboardingPreference";

export interface CompleteLocalDataResetDependencies {
  preferenceStorage: ResettableOnboardingPreferenceStorage | null;
  waitForPersistence: () => Promise<void>;
  clearStoredProjectState: () => Promise<void>;
  invalidateRuntime: () => void;
  reload: () => void;
}

export async function completeLocalDataReset({
  preferenceStorage,
  waitForPersistence,
  clearStoredProjectState,
  invalidateRuntime,
  reload,
}: CompleteLocalDataResetDependencies): Promise<void> {
  await waitForPersistence();
  const previousPreference = removeGuidedOnboardingPreferenceStrict(preferenceStorage);

  try {
    await clearStoredProjectState();
  } catch (error) {
    try {
      restoreGuidedOnboardingPreferenceStrict(preferenceStorage, previousPreference);
    } catch {
      throw new Error(
        "A limpeza dos dados falhou e a preferência do onboarding não pôde ser restaurada. Recarregue a página e tente novamente.",
      );
    }
    throw error;
  }

  invalidateRuntime();
  reload();
}
