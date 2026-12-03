/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, type Route, test } from "@playwright/test";
import { guardFirefoxAriaReflection, WCAG_TAGS } from "./axe";

/**
 * Remembering an announcement's dismissal (docs/design/components/Announcement.md §Remembering a
 * dismissal, D28), through the playground's "Saved to your account" specimen, which runs the real
 * feature: the API client, the announcements module and the card.
 *
 * The first group answers the API with Playwright's request routing, standing in for `eulen-backend`
 * with its contract (`GET /v1/announcements`, `PUT /v1/announcements/{id}/dismissal`), so failures and
 * offline can be produced on demand. The last group runs against a real `eulen-backend` when
 * `E2E_API_ORIGIN` and two access tokens for one account are given, and is skipped otherwise.
 */

const NOTICE = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01",
  language: "en",
  title: "Sources now open beside the answer",
  body: "Select a citation to read the passage it came from.",
  published_at: "2026-12-03T09:00:00Z",
};

/** A stand-in for the backend's announcement routes, with one account's dismissals. */
class Backend {
  dismissed = new Set<string>();
  dismissals = 0;
  failNext = 0;
  authorizations: string[] = [];
  languages: string[] = [];

  async route(route: Route) {
    const request = route.request();
    this.authorizations.push((await request.headerValue("authorization")) ?? "");
    this.languages.push((await request.headerValue("accept-language")) ?? "");
    if (request.method() === "GET") {
      const open = [NOTICE].filter((notice) => !this.dismissed.has(notice.id));
      await route.fulfill({ json: open, headers: { "X-Correlation-ID": "corr-get" } });
      return;
    }
    this.dismissals += 1;
    if (this.failNext > 0) {
      this.failNext -= 1;
      await route.fulfill({
        status: 503,
        json: { error: { code: "provider_unavailable", message: null, details: null } },
        headers: { "X-Correlation-ID": "corr-503" },
      });
      return;
    }
    this.dismissed.add(NOTICE.id);
    await route.fulfill({
      json: { announcement_id: NOTICE.id, dismissed_at: "2026-12-03T10:00:00Z" },
    });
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
    .locator("#announcement figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await figure.evaluate((element) => element.scrollIntoView({ block: "center" }));
  return figure;
}

async function connect(figure: Locator, origin: string, token: string) {
  await figure.getByRole("textbox", { name: "Server address" }).fill(origin);
  await figure.getByLabel("Access token").fill(token);
  await figure.getByRole("button", { name: "Show announcements" }).click();
}

test.describe("announcement dismissal, against the backend's contract", () => {
  let backend: Backend;

  test.beforeEach(async ({ page }) => {
    backend = new Backend();
    await page.route("**/v1/announcements**", (route) => backend.route(route));
  });

  test("asks for an address and a token before it connects", async ({ page }) => {
    const figure = await openSpecimen(page);
    await figure.getByRole("button", { name: "Show announcements" }).click();
    await expect(figure.getByText("Enter the full server address")).toBeVisible();
    await expect(figure.getByText("Paste an access token.")).toBeVisible();
    expect(backend.authorizations).toHaveLength(0);
  });

  test("shows what the backend reports open, with the token and the interface language", async ({
    page,
    baseURL,
  }) => {
    const figure = await openSpecimen(page);
    await connect(figure, baseURL ?? "", "token-a");

    const card = figure.getByRole("region", { name: NOTICE.title });
    await expect(card).toHaveAttribute("data-state", "open");
    await expect(card.getByText(NOTICE.body)).toBeVisible();
    expect(backend.authorizations[0]).toBe("Bearer token-a");
    expect(backend.languages[0]).toBe("en");
  });

  test("closes at once, keeps the keyboard's place, writes once, and stays closed for the next session", async ({
    page,
    baseURL,
  }) => {
    const figure = await openSpecimen(page);
    await connect(figure, baseURL ?? "", "token-a");
    const card = figure.getByRole("region", { name: NOTICE.title });
    await expect(card).toHaveAttribute("data-state", "open");

    await card.getByRole("button", { name: "Close" }).focus();
    await page.keyboard.press("Enter");

    await expect(card).toHaveAttribute("data-state", "closed", { timeout: 150 });
    await expect(card).toHaveAttribute("inert", "");
    await expect(page.locator(":focus")).not.toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
    await expect(card).toHaveCount(0);
    await expect.poll(() => backend.dismissals).toBe(1);

    // A second session, as another device: the closed notice is never drawn, not even while loading.
    await figure.getByRole("button", { name: "Disconnect" }).click();
    // Marks the specimen the moment any announcement is drawn in it, however briefly.
    await figure.evaluate((element) => {
      new MutationObserver(() => {
        if (element.querySelector(".eulen-announcement")) element.dataset["drawn"] = "true";
      }).observe(element, { childList: true, subtree: true });
    });
    await connect(figure, baseURL ?? "", "token-b");
    await expect(figure.getByTestId("connected-sidebar")).toBeVisible();
    await expect.poll(() => backend.authorizations.at(-1)).toBe("Bearer token-b");
    await page.waitForTimeout(300);
    await expect(figure).not.toHaveAttribute("data-drawn", "true");
  });

  test("retries a failed write in the background without reopening the card or showing an error", async ({
    page,
    baseURL,
  }) => {
    backend.failNext = 3;
    const figure = await openSpecimen(page);
    await connect(figure, baseURL ?? "", "token-a");
    const card = figure.getByRole("region", { name: NOTICE.title });
    await expect(card).toHaveAttribute("data-state", "open");

    await card.getByRole("button", { name: "Close" }).click();

    await expect(card).toHaveCount(0);
    // Three attempts fail; the next round, five seconds on, lands.
    await expect.poll(() => backend.dismissals, { timeout: 15_000 }).toBe(4);
    expect(backend.dismissed.has(NOTICE.id)).toBe(true);
    await expect(figure.getByRole("region")).toHaveCount(0);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("writes a dismissal made offline when the connection returns", async ({
    page,
    context,
    baseURL,
  }) => {
    const figure = await openSpecimen(page);
    await connect(figure, baseURL ?? "", "token-a");
    const card = figure.getByRole("region", { name: NOTICE.title });
    await expect(card).toHaveAttribute("data-state", "open");

    await context.setOffline(true);
    await card.getByRole("button", { name: "Close" }).click();
    await expect(card).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(backend.dismissals).toBe(0);

    await context.setOffline(false);
    await expect.poll(() => backend.dismissals, { timeout: 10_000 }).toBe(1);
    await expect(card).toHaveCount(0);
  });

  for (const language of ["en", "ar"] as const) {
    test(`passes WCAG 2.2 AA connected, in ${language === "en" ? "English" : "Arabic"}`, async ({
      page,
      baseURL,
      browserName,
    }) => {
      // Firefox crashes the page when axe reads an element-reflection property (`axe.ts`).
      await guardFirefoxAriaReflection(page, browserName);
      const figure = await openSpecimen(page, language);
      if (language === "ar") {
        await figure.getByRole("textbox", { name: "عنوان الخادم" }).fill(baseURL ?? "");
        await figure.getByLabel("رمز الوصول").fill("token-a");
        await figure.getByRole("button", { name: "اعرض الإعلانات" }).click();
      } else {
        await connect(figure, baseURL ?? "", "token-a");
      }
      const card = figure.getByRole("region", { name: NOTICE.title });
      await expect(card).toHaveAttribute("data-state", "open");
      const results = await new AxeBuilder({ page })
        .include("#announcement")
        .withTags(WCAG_TAGS)
        .analyze();
      expect(results.violations).toEqual([]);
    });
  }

  // The notice's words keep their own language and direction when they differ from the interface's,
  // isolated from it and aligned to their own start (CLAUDE.md §5).
  for (const [interfaceLanguage, notice, direction] of [
    ["ar", NOTICE, "ltr"],
    [
      "en",
      // Opens with a Latin word, so a direction guessed from the first strong letter would be
      // left to right; the stated language makes it right to left.
      { ...NOTICE, language: "ar", title: "Eulen يفتح المصادر الآن بجانب الإجابة", body: null },
      "rtl",
    ],
  ] as const) {
    test(`writes a ${direction} notice in its own direction in the ${interfaceLanguage === "ar" ? "Arabic (RTL)" : "English"} interface`, async ({
      page,
      baseURL,
    }) => {
      await page.unrouteAll();
      await page.route("**/v1/announcements", (route) => route.fulfill({ json: [notice] }));
      const figure = await openSpecimen(page, interfaceLanguage);
      await figure.locator('input[name="address"]').fill(baseURL ?? "");
      await figure.locator('input[name="token"]').fill("token-a");
      await figure.locator('button[type="submit"]').click();

      const words = figure.locator(".eulen-announcement-words").first();
      await expect(words).toHaveText(notice.title);
      await expect(words).toHaveAttribute("lang", notice.language);
      await expect(words).toHaveCSS("direction", direction);
      await expect(words).toHaveCSS("unicode-bidi", "isolate");
      // In its own script's type (04-type.md §2.1, subhead): Arabic 1rem / 1.625rem with Rubik
      // first, Latin 0.9375rem / 1.25rem with Inter first, whatever the interface's language.
      const arabic = notice.language === "ar";
      await expect(words).toHaveCSS("font-size", arabic ? "16px" : "15px");
      await expect(words).toHaveCSS("line-height", arabic ? "26px" : "20px");
      expect(await words.evaluate((element) => getComputedStyle(element).fontFamily)).toMatch(
        arabic ? /^"?Rubik/u : /^"?Inter/u,
      );
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(
        interfaceLanguage === "ar" ? "rtl" : "ltr",
      );
      // Aligned to its own start: the right edge for Arabic, the left edge for English.
      const edges = await words.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        // A line of mixed scripts is drawn as several runs; its ends are the outermost of them.
        const runs = [...range.getClientRects()];
        const box = element.getBoundingClientRect();
        return {
          left: Math.min(...runs.map((run) => run.left)) - box.left,
          right: box.right - Math.max(...runs.map((run) => run.right)),
        };
      });
      expect(direction === "rtl" ? edges.right : edges.left).toBeLessThan(1);
    });
  }
});

/**
 * Against a real `eulen-backend` (CLAUDE.md §9): `E2E_API_ORIGIN`, and `E2E_TOKEN_A` and `E2E_TOKEN_B`,
 * two access tokens for one account, standing for two devices; at least one announcement must be open
 * for it. The backend's CORS must allow this page's origin.
 */
test.describe("announcement dismissal, against a real eulen-backend", () => {
  const origin = process.env["E2E_API_ORIGIN"];
  const tokenA = process.env["E2E_TOKEN_A"];
  const tokenB = process.env["E2E_TOKEN_B"];
  test.skip(!origin || !tokenA || !tokenB, "needs E2E_API_ORIGIN, E2E_TOKEN_A and E2E_TOKEN_B");

  test("a notice closed on one device is gone on the other", async ({ browser }) => {
    const laptop = await browser.newPage();
    const phone = await browser.newPage();
    const onLaptop = await openSpecimen(laptop);
    const onPhone = await openSpecimen(phone);
    await connect(onLaptop, origin ?? "", tokenA ?? "");
    await connect(onPhone, origin ?? "", tokenB ?? "");

    const laptopCard = onLaptop.locator(".eulen-announcement");
    await expect(laptopCard).toHaveAttribute("data-state", "open");
    const title = await laptopCard.locator(".eulen-announcement-title").innerText();
    await expect(onPhone.locator(".eulen-announcement-title")).toHaveText(title);

    const written = laptop.waitForResponse(
      (response) => response.request().method() === "PUT" && response.url().includes("/dismissal"),
    );
    await laptopCard.getByRole("button", { name: "Close" }).click();
    expect((await written).status()).toBe(200);

    // The phone's next session: a fresh answer from the backend, without the notice.
    await onPhone.getByRole("button", { name: "Disconnect" }).click();
    const listed = phone.waitForResponse(
      (response) =>
        response.request().method() === "GET" && response.url().endsWith("/v1/announcements"),
    );
    await connect(onPhone, origin ?? "", tokenB ?? "");
    await listed;
    await expect(onPhone.getByText(title, { exact: true })).toHaveCount(0);
  });
});
