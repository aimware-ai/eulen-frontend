/**
 * The build's public configuration (`src/vite-env.d.ts`): read from `VITE_*` environment variables (or
 * `.env` files) and checked before anything is built, so a deployment cannot ship pointing nowhere.
 * Every value ships in the bundle; none may be a secret.
 *
 * The development server and unit tests fall back to the local sign-in stack of the end-to-end tests
 * (`e2e/auth-server/compose.yaml`), with Cloudflare's documented Turnstile test key, so `pnpm dev` works
 * with nothing set. A build has no fallback: each required value must be given.
 */

export interface PublicConfig {
  VITE_API_URL: string;
  VITE_AUTH_URL: string;
  VITE_STORAGE_URL: string;
  VITE_TURNSTILE_SITE_KEY: string;
  VITE_ENVIRONMENT: string;
  VITE_SENTRY_DSN: string;
  VITE_RELEASE: string;
  VITE_SENTRY_TRACES_SAMPLE_RATE: string;
  VITE_FACEBOOK_SIGN_IN: string;
}

const LOCAL: Pick<
  PublicConfig,
  | "VITE_API_URL"
  | "VITE_AUTH_URL"
  | "VITE_STORAGE_URL"
  | "VITE_TURNSTILE_SITE_KEY"
  | "VITE_ENVIRONMENT"
> = {
  VITE_API_URL: "http://localhost:8000",
  VITE_AUTH_URL: "http://localhost:9999",
  // The object storage of `e2e/backend-stack` (its CORS-enforcing S3-compatible store).
  VITE_STORAGE_URL: "http://127.0.0.1:7070",
  // Cloudflare's documented test site key: the check always passes. Never valid outside development.
  VITE_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  VITE_ENVIRONMENT: "development",
};

const REQUIRED = [
  "VITE_API_URL",
  "VITE_AUTH_URL",
  "VITE_STORAGE_URL",
  "VITE_TURNSTILE_SITE_KEY",
  "VITE_ENVIRONMENT",
] as const;

/** An origin only: scheme, host and port, no path, query or fragment. Null when it is one. */
export function checkOrigin(name: string, value: string, secure: boolean): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return `${name} must be an absolute URL, such as https://api.eulen.ai`;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return `${name} must use https or http`;
  if (secure && url.protocol !== "https:") return `${name} must use https in production`;
  if (url.origin !== value.replace(/\/+$/, ""))
    return `${name} must be an origin, with no path or query`;
  return null;
}

/** A Sentry DSN, `https://<key>@<host>/<project>`, or empty. */
export function parseDsn(dsn: string): { key: string; origin: string; project: string } | null {
  if (dsn === "") return null;
  const url = new URL(dsn);
  const project = url.pathname.replace(/^\/+|\/+$/g, "");
  // Sentry's own DSN check: a key of word characters only. A DSN it rejects turns monitoring off
  // without a word, so the build refuses it instead.
  if (!/^\w+$/.test(url.username) || project === "" || url.protocol !== "https:") {
    throw new Error("VITE_SENTRY_DSN must look like https://<key>@<host>/<project>");
  }
  return { key: url.username, origin: url.origin, project };
}

/**
 * The configuration for this run. `local` (the development server and unit tests) fills in the local
 * stack's values for anything not given; otherwise a missing or malformed value stops the build with
 * every problem named at once.
 */
export function resolvePublicConfig(
  env: Record<string, string | undefined>,
  local: boolean,
): PublicConfig {
  const pick = (name: keyof PublicConfig) => (env[name] ?? "").trim();
  const config: PublicConfig = {
    VITE_API_URL: pick("VITE_API_URL"),
    VITE_AUTH_URL: pick("VITE_AUTH_URL"),
    VITE_STORAGE_URL: pick("VITE_STORAGE_URL"),
    VITE_TURNSTILE_SITE_KEY: pick("VITE_TURNSTILE_SITE_KEY"),
    VITE_ENVIRONMENT: pick("VITE_ENVIRONMENT"),
    VITE_SENTRY_DSN: pick("VITE_SENTRY_DSN"),
    VITE_RELEASE: pick("VITE_RELEASE"),
    VITE_SENTRY_TRACES_SAMPLE_RATE: pick("VITE_SENTRY_TRACES_SAMPLE_RATE") || "0.1",
    VITE_FACEBOOK_SIGN_IN: pick("VITE_FACEBOOK_SIGN_IN") || "true",
  };
  if (local) {
    for (const name of REQUIRED) if (config[name] === "") config[name] = LOCAL[name];
  }
  const problems: string[] = [];
  for (const name of REQUIRED) if (config[name] === "") problems.push(`${name} is not set`);
  const secure = config.VITE_ENVIRONMENT === "production";
  for (const name of ["VITE_API_URL", "VITE_AUTH_URL", "VITE_STORAGE_URL"] as const) {
    if (config[name] === "") continue;
    const problem = checkOrigin(name, config[name], secure);
    if (problem !== null) problems.push(problem);
    else config[name] = config[name].replace(/\/+$/, "");
  }
  try {
    parseDsn(config.VITE_SENTRY_DSN);
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error));
  }
  const rate = Number(config.VITE_SENTRY_TRACES_SAMPLE_RATE);
  if (!(rate >= 0 && rate <= 1))
    problems.push("VITE_SENTRY_TRACES_SAMPLE_RATE must be a number from 0 to 1");
  if (!["true", "false"].includes(config.VITE_FACEBOOK_SIGN_IN))
    problems.push("VITE_FACEBOOK_SIGN_IN must be true or false");
  if (secure && config.VITE_TURNSTILE_SITE_KEY.startsWith("1x0000")) {
    problems.push(
      "VITE_TURNSTILE_SITE_KEY is Cloudflare's test key, which production must not use",
    );
  }
  if (problems.length > 0) {
    throw new Error(
      `The build's configuration is incomplete (see .env.example):\n- ${problems.join("\n- ")}`,
    );
  }
  return config;
}
