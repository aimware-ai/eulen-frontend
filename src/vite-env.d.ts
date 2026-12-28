/// <reference types="vite/client" />

/**
 * Build-time configuration (`vite.config.ts` checks it; `.env.example` lists it). Every value is
 * public: it ships in the bundle, so none of these may ever hold a secret (CLAUDE.md §7.4).
 */
interface ImportMetaEnv {
  /** "true" in the development server and in `--mode design-preview` builds (vite.config.ts). */
  readonly VITE_DESIGN_PREVIEW: "true" | "false";
  /** The `eulen-backend` API origin, for example `https://api.eulen.ai`. */
  readonly VITE_API_URL: string;
  /** The sign-in server's origin (self-hosted Supabase Auth), for example `https://auth.eulen.ai`. */
  readonly VITE_AUTH_URL: string;
  /**
   * The origin of the object storage the backend's presigned addresses point at (attachments go there
   * directly), for the content security policy's `connect-src`.
   */
  readonly VITE_STORAGE_URL: string;
  /** Cloudflare Turnstile's site key, which the sign-in server's captcha secret pairs with. */
  readonly VITE_TURNSTILE_SITE_KEY: string;
  /** Sentry's DSN; empty turns error reporting off, as on the backend (FRONTEND_TECH_STACK.md §3.16). */
  readonly VITE_SENTRY_DSN: string;
  /** The deployment's name, as the backend names it: `production`, `staging`, `preview`, `test`, `development`. */
  readonly VITE_ENVIRONMENT: string;
  /** The release Sentry files events under: the commit, set by the build. */
  readonly VITE_RELEASE: string;
  /** The share of page loads whose Web Vitals reach Sentry, from 0 to 1 (0.1 in production, §8.1). */
  readonly VITE_SENTRY_TRACES_SAMPLE_RATE: string;
  /** Whether sign-in offers Facebook: the sign-in server's `GOTRUE_EXTERNAL_FACEBOOK_ENABLED`. */
  readonly VITE_FACEBOOK_SIGN_IN: "true" | "false";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
