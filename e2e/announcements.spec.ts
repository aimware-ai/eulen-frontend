/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, type Route, test } from "@playwright/test";
import { openPlayground } from "./playground";
import { guardFirefoxAriaReflection, WCAG_TAGS } from "./axe";
import { signedIn, useToken } from "./session";
import { expectRem } from "./scale";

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
  await signedIn(page);
  await openPlayground(page, language);
  const title = language === "ar" ? "محفوظ في حسابك" : "Saved to your account";
  const figure = page
    .locator("#announcement figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await figure.evaluate((element) => element.scrollIntoView({ block: "center" }));
  return figure;
}

/** Connects as the account `token` belongs to: the session signed in to this browser carries it. */
async function connect(figure: Locator, token: string) {
  await useToken(figure.page(), token);
  await figure.getByRole("button", { name: "Show announcements" }).click();
}

test.describe("announcement dismissal, against the backend's contract", () => {
  let backend: Backend;

  test.beforeEach(async ({ page }) => {
    backend = new Backend();
    await page.route("**/v1/announcements**", (route) => backend.route(route));
  });

  test("asks to sign in first, with no credential of its own, and comes back after", async ({
    page,
  }) => {
    await openPlayground(page);
    const figure = page
      .locator("#announcement figure.pg-specimen")
      .filter({ has: page.getByRole("heading", { name: "Saved to your account", exact: true }) });
    await expect(figure.getByText("Sign in to Eulen in this browser")).toBeVisible();
    await expect(figure.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in?next=%2Fpreview",
    );
    await expect(figure.locator("input")).toHaveCount(0);
    expect(backend.authorizations).toHaveLength(0);
  });

  test("shows what the backend reports open, with the token and the interface language", async ({
    page,
  }) => {
    const figure = await openSpecimen(page);
    await connect(figure, "token-a");

    const card = figure.getByRole("region", { name: NOTICE.title });
    await expect(card).toHaveAttribute("data-state", "open");
    await expect(card.getByText(NOTICE.body)).toBeVisible();
    expect(backend.authorizations[0]).toBe("Bearer token-a");
    expect(backend.languages[0]).toBe("en");
  });

  test("closes at once, keeps the keyboard's place, writes once, and stays closed for the next session", async ({
    page,
  }) => {
    const figure = await openSpecimen(page);
    await connect(figure, "token-a");
    const card = figure.getByRole("region", { name: NOTICE.title });
    await expect(card).toHaveAttribute("data-state", "open");

    // The card leaves as soon as its transitions settle, which in Firefox can be within a frame, so
    // its closed drawing is recorded the moment it changes rather than looked for afterwards.
    await card.evaluate((element) => {
      const specimen = element.closest("figure");
      new MutationObserver(() => {
        if (element.dataset["state"] === "closed" && specimen) {
          specimen.dataset["closedInert"] = String(element.hasAttribute("inert"));
        }
      }).observe(element, { attributes: true, attributeFilter: ["data-state", "inert"] });
    });
    await card.getByRole("button", { name: "Close" }).focus();
    await page.keyboard.press("Enter");

    await expect(figure).toHaveAttribute("data-closed-inert", "true", { timeout: 150 });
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
    await connect(figure, "token-b");
    await expect(figure.getByTestId("connected-sidebar")).toBeVisible();
    await expect.poll(() => backend.authorizations.at(-1)).toBe("Bearer token-b");
    await page.waitForTimeout(300);
    await expect(figure).not.toHaveAttribute("data-drawn", "true");
  });

  test("retries a failed write in the background without reopening the card or showing an error", async ({
    page,
  }) => {
    backend.failNext = 3;
    const figure = await openSpecimen(page);
    await connect(figure, "token-a");
    const card = figure.getByRole("region", { name: NOTICE.title });
    await expect(card).toHaveAttribute("data-state", "open");

    await card.getByRole("button", { name: "Close" }).click();

    await expect(card).toHaveCount(0);
    // Three attempts fail; the next round, five seconds on, lands.
    await expect.poll(() => backend.dismissals, { timeout: 15_000 }).toBe(4);
    expect(backend.dismissed.has(NOTICE.id)).toBe(true);
    await expect(figure.getByRole("region")).toHaveCount(0);
    // No error anywhere it could show: in the specimen, or as a failure toast. (The playground's other
    // sections hold alerts of their own, such as a failed chat turn's notice, so the page is not asked.)
    await expect(figure.getByRole("alert")).toHaveCount(0);
    await expect(page.locator('.eulen-toast[data-status="failure"]')).toHaveCount(0);
  });

  test("writes a dismissal made offline when the connection returns", async ({ page, context }) => {
    const figure = await openSpecimen(page);
    await connect(figure, "token-a");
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
      browserName,
    }) => {
      // Firefox crashes the page when axe reads an element-reflection property (`axe.ts`).
      await guardFirefoxAriaReflection(page, browserName);
      const figure = await openSpecimen(page, language);
      await useToken(page, "token-a");
      await figure
        .getByRole("button", { name: language === "ar" ? "اعرض الإعلانات" : "Show announcements" })
        .click();
      const card = figure.getByRole("region", { name: NOTICE.title });
      await expect(card).toHaveAttribute("data-state", "open");
      // Read as a reader arrives at the section: from its start, below the playground's settings bar.
      // Scrolled elsewhere, a specimen above slides under the bar and axe reports its close button as
      // covered, by where the scroll happened to stop.
      await page
        .locator("#announcement")
        .evaluate((section) => section.scrollIntoView({ block: "start", behavior: "instant" }));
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
    }) => {
      await page.unrouteAll();
      await page.route("**/v1/announcements", (route) => route.fulfill({ json: [notice] }));
      const figure = await openSpecimen(page, interfaceLanguage);
      await useToken(page, "token-a");
      await figure.locator(".pg-form button").click();

      const words = figure.locator(".eulen-announcement-words").first();
      await expect(words).toHaveText(notice.title);
      await expect(words).toHaveAttribute("lang", notice.language);
      await expect(words).toHaveCSS("direction", direction);
      await expect(words).toHaveCSS("unicode-bidi", "isolate");
      // In its own script's type (04-type.md §2.1, subhead): Arabic 1rem / 1.625rem with Rubik
      // first, Latin 0.9375rem / 1.25rem with Inter first, whatever the interface's language.
      const arabic = notice.language === "ar";
      await expectRem(words, "font-size", arabic ? 1 : 0.9375);
      await expectRem(words, "line-height", arabic ? 1.625 : 1.25);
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
    await connect(onLaptop, tokenA ?? "");
    await connect(onPhone, tokenB ?? "");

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
    await connect(onPhone, tokenB ?? "");
    await listed;
    await expect(onPhone.getByText(title, { exact: true })).toHaveCount(0);
  });
});
