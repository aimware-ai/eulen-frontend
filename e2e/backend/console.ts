import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type BrowserContext, type Page } from "@playwright/test";
import type { Session } from "./backend";

/**
 * Eulen's admin in the stack (`e2e/backend-stack/compose.yaml`, `admin` and `console`): its production
 * image, in front of eulen-backend's real console service, which calls the real API.
 */
export const ADMIN = "http://localhost:8083";

/** The one address on the stack's staff list (`CONSOLE_STAFF_EMAILS`). */
export const STAFF = "nour@staff.example";

const stackEnv = readFileSync(new URL("../backend-stack/.env", import.meta.url), "utf8");
const sessionSecret = /^CONSOLE_SESSION_SECRET=(.+)$/m.exec(stackEnv)?.[1];

const encoded = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

/**
 * A staff session as the console issues it once Google has said who is there (eulen-backend
 * `eulen/console/session.py`), signed with the stack's own secret: Google is the one part of signing in
 * that no test can go through.
 */
export function staffSession(email = STAFF, secret = sessionSecret) {
  if (secret === undefined) throw new Error("Start the stack with `node e2e/backend-stack/up.mjs`");
  const now = Math.floor(Date.now() / 1000);
  const csrf = randomBytes(24).toString("base64url");
  const claims = { email, csrf, aud: "eulen-console/session", iat: now, exp: now + 3600 };
  const body = `${encoded({ alg: "HS256", typ: "JWT" })}.${encoded(claims)}`;
  const token = `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
  return { csrf, cookie: { name: "eulen_console_session", value: token } };
}

/** Signs the browser in to the admin as `email`. */
export async function signInStaff(context: BrowserContext, email = STAFF): Promise<void> {
  await context.addCookies([
    { ...staffSession(email).cookie, url: ADMIN, httpOnly: true, sameSite: "Lax" },
  ]);
}

/** Finds the student by their address, as staff do, and waits for their page. */
export async function findAccount(page: Page, session: Session): Promise<void> {
  await page.goto(`${ADMIN}/accounts`);
  await page.getByRole("textbox").fill(session.email);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${ADMIN}/accounts/${session.accountId}`);
}
