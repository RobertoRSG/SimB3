export interface ProductFeatureEnvironment {
  readonly VITE_ENABLE_LEGACY_V1?: string;
}

export interface ProductFeatures {
  readonly legacyV1Enabled: boolean;
}

export function resolveProductFeatures(
  environment: ProductFeatureEnvironment,
): ProductFeatures {
  return {
    legacyV1Enabled: environment.VITE_ENABLE_LEGACY_V1 === "true",
  };
}

export function resolveV2WorkspaceEnabled(
  requestedV2Workspace: boolean,
  legacyV1Enabled: boolean,
): boolean {
  return !legacyV1Enabled || requestedV2Workspace;
}

export const PRODUCT_FEATURES = resolveProductFeatures(import.meta.env);
