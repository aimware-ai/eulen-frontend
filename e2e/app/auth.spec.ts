import { expect, test } from "@playwright/test";
import { isolate } from "../../src/lib/i18n/isolate";
import {
  API,
  AUTH,
  CORS,
  REAL_API,
  claims,
  confirmedAccount,
  expireStoredToken,
  expireStoredTokenOnLoad,
  mailCount,
  mailedLink,
  newAddress,
  signIn,
  storedSession,
  useApi,
  NEW_CHAT,
  accountButton,
} from "./stack";

/**
 * Sign-in end to end, against the real sign-in server: every flow `src/lib/auth` offers, with the
 * captcha the server requires (Cloudflare's always-passing test key), the emails it sends, PKCE, the
 * session kept across reloads and tabs, refresh, and sign-out.
 */

test.describe("signing up", () => {
  test("confirms the address by email and signs in through the link, with no value left in the address", async ({
    page,
    context,
  }) => {
    await useApi(context);
    const email = newAddress();
    await page.goto("/sign-up");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("a long and private passphrase");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your email");
    await expect(page.getByText(`If ${isolate(email)} is new to Eulen`)).toBeVisible();

    const link = await mailedLink(email, "Confirm");
    expect(new URL(link).searchParams.get("redirect_to")).toBe(
      "http://localhost:8080/verify?flow=signup",
    );
    await page.goto(link);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT, {
      timeout: 30_000,
    });
    expect(new URL(page.url()).pathname).toBe("/");
    expect(new URL(page.url()).search).toBe("");
    // The confirmed account's token says so: the backend's `email_verified` claim (its access-token hook).
    const session = await storedSession(page);
    expect(claims(session?.access_token ?? "")).toMatchObject({ email, email_verified: true });
  });

  test("refuses a password the server finds too weak, in words", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByLabel("Email").fill(newAddress());
    await page.getByLabel("Password", { exact: true }).fill("abc");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("alert")).toHaveText(
      "This password isn’t strong enough. Try a longer one.",
    );
  });
});

test.describe("signing in", () => {
  test("says what is missing before sending anything", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Enter your email.")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeFocused();
  });

  test("refuses a wrong password with the server's reason", async ({ page }) => {
    const account = await confirmedAccount();
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill("not the password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveText("The email or password isn’t right.");
  });

  test("explains an account that didn't load, and loads it on retry", async ({ page, context }) => {
    test.skip(REAL_API, "The failure is staged by the tests' stand-in for the API.");
    await useApi(context);
    // The account fails to load until the student presses "Try again". Several parts of the page read
    // the account, and one that mounts later asks again on its own; if the stand-in recovered before
    // the press, that request would load the account and take the button away mid-click (WebKit in
    // CI, 2026-12-04). So it recovers only once the press has happened in the page.
    let pressed = false;
    await context.route(`${API}/v1/me`, async (route) => {
      if (!pressed) {
        pressed = await page
          .evaluate(() => document.documentElement.dataset["e2eRetryPressed"] === "true")
          .catch(() => false);
      }
      if (pressed || route.request().method() === "OPTIONS") {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 503,
        headers: { ...CORS, "Content-Type": "application/json", "X-Correlation-ID": "e2e" },
        body: JSON.stringify({ error: { code: "unavailable", message: null } }),
      });
    });
    const account = await confirmedAccount();
    await signIn(page, account);
    await expect(page.getByRole("alert")).toContainText("Your account didn’t load");
    await page.evaluate(() =>
      document.addEventListener(
        "click",
        (event) => {
          const button = event.target instanceof Element ? event.target.closest("button") : null;
          if (button?.textContent?.includes("Try again")) {
            document.documentElement.dataset["e2eRetryPressed"] = "true";
          }
        },
        { capture: true },
      ),
    );
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(accountButton(page)).toContainText(account.email);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("keeps the session across a reload, and ends it on this device at sign-out", async ({
    page,
    context,
  }) => {
    const api = await useApi(context);
    const account = await confirmedAccount();
    await signIn(page, account);
    // Who is signed in, at the rail's foot.
    await expect(accountButton(page)).toContainText(account.email);
    const session = await storedSession(page);
    expect(api.requests.find((request) => request.path === "/v1/me")?.authorization).toBe(
      `Bearer ${session?.access_token}`,
    );

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT);

    await accountButton(page).click();
    // The session leaves this device at once; the server is asked to revoke it right after.
    const revoked = page.waitForResponse((response) => response.url().startsWith(`${AUTH}/logout`));
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    expect(await storedSession(page)).toBeNull();
    expect((await revoked).status()).toBe(204);
    // The refresh token was revoked on the server, so it cannot start a new session.
    const reuse = await fetch(`${AUTH}/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session?.refresh_token }),
    });
    expect(reuse.status).toBe(400);
  });

  test("returns to the page that was asked for", async ({ page, context }) => {
    await useApi(context);
    const account = await confirmedAccount();
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings$/);
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible({
      timeout: 30_000,
    });
  });

  test("asks an unconfirmed account to confirm, and sends a new link", async ({ page }) => {
    const email = newAddress();
    const password = "a long and private passphrase";
    await page.goto("/sign-up");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your email");
    await expect.poll(() => mailCount(email), { timeout: 20_000 }).toBe(1);

    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Confirm your email first");
    // The server allows one email a second to an address (`GOTRUE_SMTP_MAX_FREQUENCY`).
    await page.waitForTimeout(1100);
    await page.getByRole("button", { name: "Send a new link" }).click();
    await expect(
      page.getByText(`If ${isolate(email)} is waiting to be confirmed, we sent it a new link.`),
    ).toBeVisible();
    await expect.poll(() => mailCount(email), { timeout: 20_000 }).toBe(2);
  });
});

test.describe("resetting a password", () => {
  test("sends a link that leads to choosing a new password, which then signs in", async ({
    page,
    context,
  }) => {
    await useApi(context);
    const account = await confirmedAccount();
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(account.email);
    await page.getByRole("button", { name: "Send link" }).click();
    await expect(page.getByText(`If an account uses ${isolate(account.email)}`)).toBeVisible();

    const link = await mailedLink(account.email, "Reset");
    expect(new URL(link).searchParams.get("redirect_to")).toBe(
      "http://localhost:8080/verify?flow=recovery",
    );
    await page.goto(link);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choose a new password", {
      timeout: 30_000,
    });
    expect(new URL(page.url()).search).toBe("");
    await page.getByLabel("New password", { exact: true }).fill("a different long passphrase");
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT);
    await expect(page.getByRole("region", { name: "Notifications" })).toContainText(
      "Password saved",
    );

    await accountButton(page).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    // Signing out moves the page to sign-in itself: let that land before signing in goes there too, or
    // Firefox can abort one navigation with the other (NS_BINDING_ABORTED).
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in to Eulen");
    await signIn(page, { ...account, password: "a different long passphrase" });
  });

  test("explains a reset link opened in another browser, and one used twice", async ({
    page,
    browser,
  }) => {
    const account = await confirmedAccount();
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(account.email);
    await page.getByRole("button", { name: "Send link" }).click();
    await expect(page.getByText(`If an account uses ${isolate(account.email)}`)).toBeVisible();
    const link = await mailedLink(account.email, "Reset");

    const elsewhere = await browser.newContext();
    const other = await elsewhere.newPage();
    await other.goto(link);
    await expect(other.getByRole("heading", { level: 1 })).toHaveText(
      "Open the link where you asked for it",
    );
    await expect(other.getByRole("link", { name: "Get a new link" })).toBeVisible();
    await elsewhere.close();

    await page.goto(link);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "This link doesn’t work anymore",
    );
  });

  test("offers a new link when the reset page is opened without one", async ({ page }) => {
    await page.goto("/reset-password");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "This link doesn’t work anymore",
    );
    await page.getByRole("link", { name: "Get a new link" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
  });
});

test.describe("signing in with Google or Facebook", () => {
  for (const name of ["Google", "Facebook"] as const) {
    test(`leaves for ${name} with PKCE, and explains a sign-in the provider did not finish`, async ({
      page,
    }) => {
      // The sign-in server's own answer to the app's request, read without following it to the provider.
      let authorize: URL | null = null;
      let provider: URL | null = null;
      await page.route(`${AUTH}/authorize?**`, async (route) => {
        authorize = new URL(route.request().url());
        const answer = await route.fetch({ maxRedirects: 0 });
        provider = new URL(answer.headers()["location"] ?? "about:blank");
        await route.fulfill({
          status: 200,
          contentType: "text/html",
          body: "<title>Provider</title>",
        });
      });
      await page.goto("/sign-in?next=%2Fsettings");
      await page.getByRole("button", { name: `Continue with ${name}` }).click();
      await expect.poll(() => provider).not.toBeNull();
      // The stand-in provider page finishes loading before the next navigation.
      await page.waitForURL(`${AUTH}/authorize?**`);
      // The stand-in provider page finishes loading before the next navigation.
      await page.waitForURL(`${AUTH}/authorize?**`);
      const asked = authorize as URL | null;
      const sent = provider as URL | null;
      expect(asked?.searchParams.get("provider")).toBe(name.toLowerCase());
      expect(asked?.searchParams.get("redirect_to")).toBe("http://localhost:8080/auth/callback");
      expect(asked?.searchParams.get("code_challenge_method")).toBe("s256");
      expect(asked?.searchParams.get("code_challenge")).toMatch(/^[\w-]{43}$/);
      expect(sent?.host).toBe(name === "Google" ? "accounts.google.com" : "www.facebook.com");
      expect(sent?.searchParams.get("redirect_uri")).toBe(`${AUTH}/callback`);
      const state = sent?.searchParams.get("state");
      expect(state).toBeTruthy();
      await page.unroute(`${AUTH}/authorize?**`);

      // The provider sends the student back without signing them in: the sign-in server forwards that
      // to the app's callback, which explains it.
      await page.goto(
        `${AUTH}/callback?error=access_denied&error_description=denied&state=${state ?? ""}`,
      );
      await expect(page).toHaveURL(/\/auth\/callback$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign-in didn’t finish");
      await expect(page.getByRole("link", { name: "Back to sign in" })).toBeVisible();
    });
  }
});

test.describe("the session across tabs", () => {
  test("signs every tab out when one signs out, and keeps where each was", async ({ context }) => {
    await useApi(context);
    const account = await confirmedAccount();
    const first = await context.newPage();
    await signIn(first, account);
    const second = await context.newPage();
    await second.goto("/settings");
    await expect(second.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();

    await accountButton(first).click();
    await first.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(first).toHaveURL(/\/sign-in$/);
    await expect(second).toHaveURL(/\/sign-in\?next=%2Fsettings$/);
  });

  test("signs the other devices out from Settings, and stays signed in here", async ({
    context,
    browser,
  }) => {
    await useApi(context);
    const account = await confirmedAccount();
    const left = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      await useApi(left);
      const elsewhere = await left.newPage();
      await signIn(elsewhere, account);
      const here = await context.newPage();
      await signIn(here, account);
      await here.goto("/settings#account");
      await here.getByRole("button", { name: "Sign out other devices" }).click();
      await expect(here.getByText("Signed out your other devices").first()).toBeVisible();
      await here.reload();
      await expect(here.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();

      // The other device's session can no longer be renewed: its next refresh signs it out.
      await elsewhere.evaluate(() => {
        const raw = window.localStorage.getItem("eulen.auth");
        if (raw === null) throw new Error("no session was kept");
        window.localStorage.setItem(
          "eulen.auth",
          raw.replace(/"expires_at":\d+/, '"expires_at":1'),
        );
      });
      await elsewhere.reload();
      await expect(elsewhere).toHaveURL(/\/sign-in/);
    } finally {
      await left.close();
    }
  });

  test("moves a tab on from sign-in when another tab signs in", async ({ context }) => {
    await useApi(context);
    const account = await confirmedAccount();
    const waiting = await context.newPage();
    await waiting.goto("/sign-in");
    const active = await context.newPage();
    await signIn(active, account);
    await expect(waiting.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT, {
      timeout: 30_000,
    });
  });

  test("refreshes an expired token in two tabs at once and keeps both signed in", async ({
    context,
  }) => {
    const api = await useApi(context);
    const account = await confirmedAccount();
    const first = await context.newPage();
    await signIn(first, account);
    const second = await context.newPage();
    await second.goto("/");
    await expect(second.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT);
    const before = (await storedSession(first))?.access_token;

    await expireStoredToken(first);
    await Promise.all([first.reload(), second.reload()]);
    await expect(first.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT);
    await expect(second.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT);
    const after = (await storedSession(first))?.access_token;
    expect(after).toBeTruthy();
    expect(after).not.toBe(before);
    expect(new URL(first.url()).pathname).toBe("/");
    expect(new URL(second.url()).pathname).toBe("/");
    // Every API request carried a token; none was refused for want of one.
    expect(api.requests.every((request) => request.authorization?.startsWith("Bearer eyJ"))).toBe(
      true,
    );
  });

  test("signs out, keeping the page, when the server has ended the session", async ({
    page,
    context,
  }) => {
    await useApi(context);
    const account = await confirmedAccount();
    await signIn(page, account);
    // Settings asks the sign-in server how the person signs in, after its first chapter is drawn. Asked
    // once the session has ended, that alone would sign them out, before the reload this test is about.
    const asked = page.waitForResponse(
      (response) => response.url() === `${AUTH}/user` && response.request().method() === "GET",
    );
    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    expect((await asked).status()).toBe(200);
    const session = await storedSession(page);
    // The session ends everywhere, as signing out of every device does.
    const ended = await fetch(`${AUTH}/logout?scope=global`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    expect(ended.status).toBe(204);

    await expireStoredTokenOnLoad(page);
    // The app leaves for sign-in as soon as it learns, which may be before the page has fully loaded.
    await page.reload({ waitUntil: "commit" });
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings$/, { timeout: 30_000 });
    expect(await storedSession(page)).toBeNull();
  });
});

test.describe("settings", () => {
  test("saves the language to the account, which brings it back on another device", async ({
    page,
    context,
    browser,
  }) => {
    await useApi(context);
    const account = await confirmedAccount();
    await signIn(page, account);
    await accountButton(page).click();
    await page.getByRole("menuitem", { name: "Settings" }).click();
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith("/v1/me/preferences") && response.request().method() === "PATCH",
    );
    await page.getByRole("radio", { name: "العربية" }).check();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    expect((await saved).status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("الإعدادات");

    // Another device, which has never chosen a language: the account's comes back with it.
    const elsewhere = await browser.newContext({ locale: "en-US" });
    await useApi(elsewhere, { preferred_language: "ar" });
    const other = await elsewhere.newPage();
    await other.goto("/sign-in");
    await expect(other.locator("html")).toHaveAttribute("lang", "en");
    await other.getByLabel("Email").fill(account.email);
    await other.getByLabel("Password", { exact: true }).fill(account.password);
    await other.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(other.locator("html")).toHaveAttribute("lang", "ar", { timeout: 30_000 });
    await expect(other.getByRole("heading", { level: 1 })).toHaveText("محادثة جديدة");
    await elsewhere.close();
  });
});
