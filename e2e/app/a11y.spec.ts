import { expect, test, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { settle } from "../settle";
import { confirmedAccount, NEW_CHAT, useApi, accountButton, readyAccountButton } from "./stack";

/**
 * Every new screen against WCAG 2.2 AA with axe (CLAUDE.md §4.4), in English and Arabic, in light, dark
 * and the increased-contrast appearances, signed out and signed in; and the keyboard path through sign-in.
 */

const APPEARANCES = [
  { appearance: "light", contrast: "standard" },
  { appearance: "dark", contrast: "standard" },
  { appearance: "light", contrast: "more" },
  { appearance: "dark", contrast: "more" },
] as const;

const PUBLIC = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/verify",
  "/no-such-page",
];

async function prepare(page: Page, locale: "en" | "ar", appearance: string, contrast: string) {
  await page.addInitScript(
    ([language, look, more]) => {
      window.localStorage.setItem("eulen.locale", language);
      window.localStorage.setItem("eulen.appearance", look);
      window.localStorage.setItem("eulen.contrast", more);
    },
    [locale, appearance, contrast] as const,
  );
}

for (const locale of ["en", "ar"] as const) {
  for (const { appearance, contrast } of APPEARANCES) {
    test(`signed-out screens pass in ${locale}, ${appearance}, ${contrast} contrast`, async ({
      page,
      browserName,
    }) => {
      await guardFirefoxAriaReflection(page, browserName);
      await prepare(page, locale, appearance, contrast);
      for (const path of PUBLIC) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
        await expect(page.locator("html")).toHaveAttribute("data-appearance", appearance);
        expect(await wcagViolations(page), path).toEqual([]);
      }
    });

    test(`signed-in screens pass in ${locale}, ${appearance}, ${contrast} contrast`, async ({
      page,
      context,
      browserName,
    }) => {
      await guardFirefoxAriaReflection(page, browserName);
      // Unconfirmed, so the "Confirm your email" banner above the composer is part of the scan.
      await useApi(context, { preferred_language: locale, email_verified: false });
      await prepare(page, locale, appearance, contrast);
      const account = await confirmedAccount();
      await page.goto("/sign-in");
      await page.locator('input[name="email"]').fill(account.email);
      await page.locator('input[type="password"]').fill(account.password);
      await page.locator('button[type="submit"]').click();
      await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
      await expect(page.locator(".eulen-banner")).toBeVisible();
      await expect(page.getByRole("textbox").first()).toBeVisible();
      // The account names no studies, so the new chat offers the studies nudge. It loads on its own
      // and fades in: scanned before it arrives, it goes unchecked, and scanned while it fades, its
      // text is measured against the page half-blended (2.63:1 on main's run 48861917602). Wait for
      // it, and for the page to come to rest, so what axe measures is what the student reads.
      await expect(page.locator(".eulen-studies-nudge")).toBeVisible();
      await settle(page.locator("body"));
      expect(await wcagViolations(page), "/").toEqual([]);
      await page.goto("/settings");
      await settingsLoaded(page);
      expect(await wcagViolations(page), "/settings").toEqual([]);
    });
  }
}

test("signs in from the keyboard alone, with the focus always visible", async ({
  page,
  context,
  browserName,
}) => {
  await useApi(context);
  const account = await confirmedAccount();
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const skip = page.getByRole("link", { name: "Skip to content" });
  // Safari's Tab skips links unless the reader turns on "Press Tab to highlight each item", so there the
  // link is focused right after a key press, as Tab would leave it (cards.spec.ts).
  if (browserName === "webkit") {
    await page.keyboard.press("Shift");
    await skip.focus();
  } else {
    await page.keyboard.press("Tab");
  }
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  // From the main column, the next stop is the first provider.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeFocused();
  await page.getByLabel("Email").focus();
  await page.keyboard.type(account.email);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  await page.keyboard.type(account.password);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT, { timeout: 30_000 });

  // The account is at the rail's foot, named by who is signed in.
  const railAccount = await readyAccountButton(page);
  await railAccount.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(railAccount).toBeFocused();
});

test("names every sign-in control in Arabic, and keeps addresses left to right", async ({
  page,
  context,
}) => {
  await useApi(context, { preferred_language: "ar" });
  await prepare(page, "ar", "light", "standard");
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("سجّل الدخول إلى Eulen");
  await expect(page.getByRole("button", { name: "المتابعة باستخدام Google" })).toBeVisible();
  await expect(page.getByLabel("البريد الإلكتروني")).toHaveAttribute("dir", "ltr");
  const account = await confirmedAccount();
  await page.getByLabel("البريد الإلكتروني").fill(account.email);
  await page.getByLabel("كلمة المرور", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("محادثة جديدة");
  // The account's address, at the rail's foot, reads left to right inside the Arabic interface.
  await accountButton(page).click();
  await expect(page.locator("[dir=ltr]").filter({ hasText: account.email }).last()).toBeVisible();
});

/**
 * Waits until Settings has drawn the account's own parts, in either language: the profile, and the
 * kinds of notification, which arrive last (they need the account, then the plan, as the levels of how
 * Eulen answers do). The display's choices are drawn while the account still loads, so they say
 * nothing of it.
 */
async function settingsLoaded(page: Page): Promise<void> {
  await expect(page.locator(".eulen-settings-identity")).toBeVisible();
  await expect(page.locator(".eulen-settings-notify").getByRole("switch").first()).toBeVisible();
}

/**
 * Whether the page scrolls sideways: wider than the screen, or, for a page of the workspace, wider than
 * its own scrolling column, which the window's width says nothing about.
 */
function scrollsSideways(page: Page): Promise<boolean> {
  return page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll(".eulen-settings-page")].some(
      (element) => element.scrollWidth > element.clientWidth,
    ),
  );
}

test("holds at 200% text on a 320 px screen, and at 300% on a phone, without scrolling sideways", async ({
  page,
  context,
}) => {
  await useApi(context, { email_verified: false, display_name: "Layla Hassan" });
  const account = await confirmedAccount();
  // These pages are opened many times in quick succession to measure them; the captcha is not what is
  // measured, and loading it each time would ask Cloudflare for a widget every second.
  const captcha = "https://challenges.cloudflare.com/**";
  await page.route(captcha, (route) => route.abort());
  for (const locale of ["en", "ar"] as const) {
    await page.addInitScript(
      (language) => window.localStorage.setItem("eulen.locale", language),
      locale,
    );
    for (const [width, size] of [
      [320, "200%"],
      [390, "300%"],
    ] as const) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of [
        "/sign-in",
        "/sign-up",
        "/forgot-password",
        "/reset-password",
        "/no-such-page",
      ]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        // Larger text as the reader's setting gives it: the root size, through the CSSOM.
        await page.evaluate((value) => (document.documentElement.style.fontSize = value), size);
        expect(await scrollsSideways(page), `${locale} ${path} at ${size}, ${width} px`).toBe(
          false,
        );
      }
    }
  }
  // Signed in, in a page of its own, which loads the captcha as any page does.
  const signedIn = await context.newPage();
  await signedIn.setViewportSize({ width: 320, height: 800 });
  await signedIn.goto("/sign-in");
  await signedIn.locator('input[name="email"]').fill(account.email);
  await signedIn.locator('input[type="password"]').fill(account.password);
  await signedIn.locator('button[type="submit"]').click();
  await expect(signedIn).toHaveURL(/\/$/, { timeout: 30_000 });
  for (const path of ["/", "/settings"]) {
    await signedIn.goto(path);
    await expect(signedIn.getByRole("heading", { level: 1 })).toBeVisible();
    // Settings is measured with the account's own parts drawn, not while their places are held.
    if (path === "/settings") await settingsLoaded(signedIn);
    await signedIn.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    expect(await scrollsSideways(signedIn), `${path} at 200%, 320 px`).toBe(false);
  }
});
