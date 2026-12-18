/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Where Neon Auth answers, from `neon neon-auth status`. Public by nature —
   * the browser has to send the user there — so a `VITE_` name is correct here
   * rather than a leak. `npm run serve` and `npm run dev:app` point it at the
   * local test sign-in (batch 7.5). With no URL the app says it cannot reach
   * sign-in.
   */
  readonly VITE_NEON_AUTH_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
