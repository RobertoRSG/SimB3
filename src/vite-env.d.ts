/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_LEGACY_V1?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
