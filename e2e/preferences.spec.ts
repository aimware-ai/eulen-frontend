/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, type Response, type Route, test } from "@playwright/test";
import { guardFirefoxAriaReflection, WCAG_TAGS } from "./axe";

/**
 * The account's Sounds and Reduce motion preferences (09-motion.md §5, 15-sound.md §6), through the
 * playground's "Saved to your account" switch specimen, which runs the real feature: the API client, the
 * preferences module, the setting modules and the toast.
 *
 * The first group answers the API with Playwright's request routing, standing in for `eulen-backend`
 * with its contract (`GET /v1/me`, `PATCH /v1/me/preferences`), so failures can be produced on demand.
 * The last group runs against a real `eulen-backend` when `E2E_API_ORIGIN` and `E2E_TOKEN_A` are given,
 * and is skipped otherwise.
 */

const ME = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: null,
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: null,
  major: null,
  preferred_language: "en",
  web_search_enabled: true,
  sounds_enabled: true,
  reduce_motion: false,
  reasoning_default: "medium",
  council_reasoning_default: "medium",
  timezone: null,
  created_at: "2026-12-03T09:00:00+00:00",
};

/** A stand-in for the backend's account routes, holding one account. */
class Backend {
  account = { ...ME };
  failNext = 0;
  patches: unknown[] = [];

  async route(route: Route) {
    const request = route.request();
    if (request.method() === "GET") {
      await route.fulfill({ json: this.account, headers: { "X-Correlation-ID": "corr-get" } });
      return;
    }
    const body: unknown = request.postDataJSON();
    this.patches.push(body);
    if (this.failNext > 0) {
      this.failNext -= 1;
      await route.fulfill({
        status: 503,
        json: { error: { code: "provider_unavailable", message: null, details: null } },
        headers: { "X-Correlation-ID": "corr-503" },
      });
      return;
    }
    if (typeof body === "object" && body !== null) this.account = { ...this.account, ...body };
    await route.fulfill({ json: this.account, headers: { "X-Correlation-ID": "corr-patch" } });
  }
}

async function openSpecimen(page: Page, language: "en" | "ar" = "en"): Promise<Locator> {
  await page.goto("/preview");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  if (language === "ar") {
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  }
  const title = language === "ar" ? "محفوظ في حسابك" : "Saved to your account";
  const figure = page
    .locator("#switch figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await figure.evaluate((element) => element.scrollIntoView({ block: "center" }));
  return figure;
}

async function connect(figure: Locator, origin: string, token: string) {
  await figure.locator('input[name="address"]').fill(origin);
  await figure.locator('input[name="token"]').fill(token);
  await figure.locator('button[type="submit"]').click();
  await expect(figure.getByTestId("connected-preferences")).toBeVisible();
}

const failureToast = (page: Page) =>
  page.locator(".eulen-toast:not([data-ending-style])").filter({ hasText: "not saved" });

test.describe("account preferences, against the backend's contract", () => {
  let backend: Backend;

  test.beforeEach(async ({ page }) => {
    backend = new Backend();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route("**/v1/me**", (route) => backend.route(route));
  });

  test("shows the account's values, and they apply to the whole page", async ({
    page,
    baseURL,
  }) => {
    backend.account = { ...ME, sounds_enabled: false, reduce_motion: true };
    const figure = await openSpecimen(page);
    await connect(figure, baseURL ?? "", "token-a");

    await expect(figure.getByRole("switch", { name: "Reduce motion" })).toBeChecked();
    await expect(figure.getByRole("switch", { name: "Sounds" })).not.toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "");
    // The playground's own controls show the device's values, which the account overrides.
    await expect(page.getByRole("button", { name: "Follow device", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await figure.getByRole("button", { name: "Disconnect" }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-reduce-motion");
  });

  test("applies a change at once and saves it to the account", async ({ page, baseURL }) => {
    const figure = await openSpecimen(page);
    await connect(figure, baseURL ?? "", "token-a");
    const control = figure.getByRole("switch", { name: "Reduce motion" });
    await expect(control).not.toBeChecked();

    await control.focus();
    await page.keyboard.press("Space");

    await expect(control).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "");
    await expect.poll(() => backend.patches).toEqual([{ reduce_motion: true }]);
    expect(backend.account.reduce_motion).toBe(true);
    await expect(failureToast(page)).toHaveCount(0);
  });

  test("goes back and says so when it cannot be saved, and a retry saves it", async ({
    page,
    baseURL,
  }) => {
    const figure = await openSpecimen(page);
    await connect(figure, baseURL ?? "", "token-a");
    const control = figure.getByRole("switch", { name: "Reduce motion" });
    backend.failNext = 3;

    await control.click();

    const failure = failureToast(page);
    await expect(failure).toHaveCount(1, { timeout: 10_000 });
    await expect(failure).toContainText("Reduce motion setting not saved");
    await expect(failure).toContainText("Try again in a moment.");
    await expect(failure).toContainText("corr-503");
    await expect(control).not.toBeChecked();
    await expect(page.locator("html")).not.toHaveAttribute("data-reduce-motion");
    // The client's three attempts.
    expect(backend.patches).toHaveLength(3);

    // Base UI keeps a toast's controls out of the accessibility tree until the stack is entered (F6),
    // so the button is found by its text.
    await failure.locator("button", { hasText: "Try again" }).click();
    await expect(
      page.locator(".eulen-toast").filter({ hasText: "Reduce motion setting saved" }),
    ).toHaveCount(1);
    // In place: the failure became the success, not a second toast.
    await expect(failureToast(page)).toHaveCount(0);
    await expect(control).toBeChecked();
    expect(backend.account.reduce_motion).toBe(true);
  });

  // The backend writes its message in the account's language, which can differ from the
  // interface's: the toast's description takes that language's type (04-type.md §2.1, subhead),
  // and the title, from the interface's catalog, keeps the interface's (headline).
  for (const [interfaceLanguage, message, messageLanguage] of [
    ["en", "لا أستطيع حفظ هذا الآن.", "ar"],
    ["ar", "That can't be saved right now.", "en"],
  ] as const) {
    test(`writes ${messageLanguage === "ar" ? "an Arabic" : "an English"} message in its own script's type in the ${interfaceLanguage === "ar" ? "Arabic" : "English"} interface`, async ({
      page,
      baseURL,
    }) => {
      await page.route("**/v1/me/preferences", (route) =>
        route.fulfill({
          status: 409,
          json: { error: { code: "conflict", message, details: null } },
          headers: { "X-Correlation-ID": "corr-409", "Content-Language": messageLanguage },
        }),
      );
      const figure = await openSpecimen(page, interfaceLanguage);
      await connect(figure, baseURL ?? "", "token-a");
      await figure.getByRole("switch").nth(1).click();

      const toast = page.locator(".eulen-toast:not([data-ending-style])").first();
      const description = toast.locator(".eulen-toast-description");
      // MorphText keeps an accessible copy beside the drawn words, so the text appears twice.
      await expect(description).toContainText(message);
      await expect(description).toHaveAttribute("lang", messageLanguage);
      const arabic = messageLanguage === "ar";
      await expect(description).toHaveCSS("font-size", arabic ? "16px" : "15px");
      await expect(description).toHaveCSS("line-height", arabic ? "26px" : "20px");
      expect(await description.evaluate((element) => getComputedStyle(element).fontFamily)).toMatch(
        arabic ? /^"?Rubik/u : /^"?Inter/u,
      );
      const title = toast.locator(".eulen-toast-title");
      await expect(title).toHaveCSS("font-size", interfaceLanguage === "ar" ? "18px" : "17px");
    });
  }

  for (const language of ["en", "ar"] as const) {
    test(`passes WCAG 2.2 AA connected, in ${language === "en" ? "English" : "Arabic"}`, async ({
      page,
      baseURL,
      browserName,
    }) => {
      // Firefox crashes the page when axe reads an element-reflection property (`axe.ts`).
      await guardFirefoxAriaReflection(page, browserName);
      const figure = await openSpecimen(page, language);
      await connect(figure, baseURL ?? "", "token-a");
      const results = await new AxeBuilder({ page })
        .include("#switch")
        .withTags(WCAG_TAGS)
        .analyze();
      expect(results.violations).toEqual([]);
    });
  }
});

/**
 * Against a real `eulen-backend` (CLAUDE.md §9): `E2E_API_ORIGIN` and `E2E_TOKEN_A`, an access token
 * for an account. The backend's CORS must allow this page's origin. The account's preferences are
 * put back as they were.
 */
function isRead(answer: Response): boolean {
  return answer.request().method() === "GET" && answer.url().endsWith("/v1/me");
}

function isWrite(answer: Response): boolean {
  return answer.request().method() === "PATCH" && answer.url().endsWith("/v1/me/preferences");
}

test.describe("account preferences, against a real eulen-backend", () => {
  const origin = process.env["E2E_API_ORIGIN"];
  const token = process.env["E2E_TOKEN_A"];
  test.skip(!origin || !token, "needs E2E_API_ORIGIN and E2E_TOKEN_A");

  test("names a refusal's language, readable across origins, even when the device asks for another", async ({
    page,
  }) => {
    await openSpecimen(page);
    // Run in the page, so the browser's own cross-origin rules decide what a script may read.
    const answers = await page.evaluate(
      async ([api, bearer]) => {
        const headers = { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" };
        const account = await (await fetch(`${api}/v1/me`, { headers })).text();
        await fetch(`${api}/v1/me/preferences`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({ preferred_language: "ar" }),
        });
        // An unknown memory: refused with a message, in the account's language, not the device's.
        const refused = await fetch(`${api}/v1/memories/00000000-0000-4000-8000-000000000000`, {
          method: "DELETE",
          headers: { ...headers, "Accept-Language": "en" },
        });
        const answer = {
          status: refused.status,
          language: refused.headers.get("Content-Language"),
          body: await refused.text(),
        };
        // Put the account's language back.
        await fetch(`${api}/v1/me/preferences`, {
          method: "PATCH",
          headers,
          body: account.includes('"preferred_language":"ar"')
            ? '{"preferred_language":"ar"}'
            : '{"preferred_language":"en"}',
        });
        return answer;
      },
      [origin ?? "", token ?? ""] as const,
    );
    expect(answers.status).toBe(404);
    expect(answers.language).toBe("ar");
    expect(answers.body).toMatch(/[؀-ۿ]/u);
  });

  test("a change is saved to the account and read back by another session", async ({ browser }) => {
    const first = await browser.newPage();
    const onFirst = await openSpecimen(first);
    const read = first.waitForResponse(isRead);
    await connect(onFirst, origin ?? "", token ?? "");
    const account: unknown = await (await read).json();
    expect(account).toHaveProperty("reduce_motion");
    const before =
      typeof account === "object" &&
      account !== null &&
      "reduce_motion" in account &&
      account.reduce_motion === true;
    const control = onFirst.getByRole("switch", { name: "Reduce motion" });
    await expect(control).toHaveAttribute("aria-checked", String(before));

    const saved = first.waitForResponse(isWrite);
    await control.click();
    const response = await saved;
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ reduce_motion: !before });

    const second = await browser.newPage();
    const onSecond = await openSpecimen(second);
    await connect(onSecond, origin ?? "", token ?? "");
    const readBack = onSecond.getByRole("switch", { name: "Reduce motion" });
    await expect(readBack).toHaveAttribute("aria-checked", String(!before));

    // Put the account back.
    const restored = second.waitForResponse(isWrite);
    await readBack.click();
    await restored;
    await expect(readBack).toHaveAttribute("aria-checked", String(before));
  });
});
