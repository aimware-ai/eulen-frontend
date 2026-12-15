import { expect, test } from "@playwright/test";
import {
  AUTH,
  claims,
  confirmedAccount,
  mailedLink,
  NEW_CHAT,
  newAddress,
  signIn,
  storedSession,
  useApi,
} from "./stack";

/**
 * Settings and the account against the real sign-in server (23-settings-account.md): changing the
 * email, confirmed from both addresses through the server's own links; changing the password with the
 * code the server emails; and a new account the backend challenges, through the security check. The
 * API answers as eulen-backend does (`useApi`), and with `EULEN_E2E_API=real` it is the backend itself.
 */

const LRI = String.fromCodePoint(0x2066);
const PDI = String.fromCodePoint(0x2069);

/** An address as a sentence shows it: kept left to right (LRI … PDI), in either language. */
function ltr(text: string): string {
  return `${LRI}${text}${PDI}`;
}

test("changes the email: the first link confirms one side, the second changes it", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  await useApi(context);
  const account = await confirmedAccount();
  await signIn(page, account);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Change email" }).click();
  const field = page.getByLabel("New email");
  await expect(field).toBeFocused();
  const next = newAddress();
  await field.fill(next);
  await page.getByRole("button", { name: "Send confirmation links" }).click();
  // Both addresses must confirm; until then the student signs in with the old one.
  await expect(
    page.getByText(`Open the links we sent to ${ltr(account.email)} and ${ltr(next)}`),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Change email" })).toBeFocused();

  await page.goto(await mailedLink(account.email, "Confirm your new email address"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("One more step");

  await page.goto(await mailedLink(next, "Confirm your new email address"));
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.locator(".eulen-toast", { hasText: "Your email is changed" })).toBeVisible();
  // The session now names the new address, which is what the backend reads (from each token).
  await expect
    .poll(async () => {
      const session = await storedSession(page);
      return session === null ? null : claims(session.access_token).email;
    })
    .toBe(next);
});

test("changes the password, asking for an emailed code only when the server's policy does", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  await useApi(context);
  const account = await confirmedAccount();
  await signIn(page, account);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Change password" }).click();
  const dialog = page.getByRole("dialog", { name: "Change your password" });
  await dialog.getByLabel("New password").fill("another long and private passphrase");
  await dialog.getByRole("button", { name: "Change password" }).click();
  // This server, as eulen-backend configures it, requires reauthentication
  // (`GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_REAUTHENTICATION=true`) only of a session over a day old;
  // this one is fresh, so the password changes with no code. An older session gets the code step
  // (`auth.test.ts`, `code_required`), which a test cannot reach without waiting a day.
  await expect(dialog).toBeHidden();
  await expect(page.locator(".eulen-toast", { hasText: "Password changed" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Change password" })).toBeFocused();

  // The new password signs in at the server; the old one no longer does. The server's captcha guards
  // password sign-in, and its test key passes any token (as `e2e/backend/backend.ts` signs in).
  const signInWith = (password: string) =>
    fetch(`${AUTH}/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: account.email,
        password,
        gotrue_meta_security: { captcha_token: "e2e-captcha-token" },
      }),
    }).then((response) => response.status);
  expect(await signInWith("another long and private passphrase")).toBe(200);
  expect(await signInWith(account.password)).toBe(400);
});

test("asks a new account the backend is wary of for the security check, then opens the workspace", async ({
  page,
  context,
}) => {
  await useApi(context, {}, {}, { challenge: true });
  const account = await confirmedAccount();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("One more step", {
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT, { timeout: 30_000 });
});
