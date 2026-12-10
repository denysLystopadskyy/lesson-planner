/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Prefix applied to every storage key. Empty in production. */
  readonly VITE_STORAGE_PREFIX?: string;
  /**
   * Where Neon Auth answers, from `neon neon-auth status`. Public by nature —
   * the browser has to send the user there — so a `VITE_` name is correct here
   * rather than a leak. Unset in development and in the suite, and the app
   * then offers no account control at all (batch 5.3b).
   */
  readonly VITE_NEON_AUTH_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
