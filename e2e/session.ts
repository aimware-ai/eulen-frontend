/// <reference lib="dom" />
import type { Page } from "@playwright/test";

/**
 * The playground's connected specimens run with the account signed in to Eulen in the browser
 * (`src/preview/Connection.tsx`), against the build's API address. These tests stand in for a sign-in
 * with a stored session, as the sign-in library keeps it, carrying the access token each test wants.
 */

/**
 * The API the build talks to: `playwright.config.ts` builds with it (`VITE_API_URL`): the preview
 * server's own origin, where the tests' routes stand in for eulen-backend. A real eulen-backend's tests
 * set `E2E_API_ORIGIN`, and the build points there instead.
 */
export const API_ORIGIN = process.env["E2E_API_ORIGIN"] ?? "http://127.0.0.1:4173";

/** Runs in the page (it is serialized there), so it uses nothing from this module. */
function storeSession({ token, onlyIfMissing }: { token: string; onlyIfMissing: boolean }): void {
  if (onlyIfMissing && window.localStorage.getItem("eulen.auth") !== null) return;
  const now = Math.floor(Date.now() / 1000);
  window.localStorage.setItem(
    "eulen.auth",
    JSON.stringify({
      access_token: token,
      refresh_token: "e2e-refresh-token",
      token_type: "bearer",
      expires_in: 3600,
      // Far from expiry, so the library has no reason to refresh it against a sign-in server.
      expires_at: now + 3600,
      user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated" },
    }),
  );
}

/** Opens the page's next documents signed in, with `token`, unless a session is already stored. */
export async function signedIn(page: Page, token = "token-initial"): Promise<void> {
  await page.addInitScript(storeSession, { token, onlyIfMissing: true });
}

/** Changes the stored session's access token in place: the next request carries `token`. */
export async function useToken(page: Page, token: string): Promise<void> {
  await page.evaluate(storeSession, { token, onlyIfMissing: false });
}
