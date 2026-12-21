/// <reference lib="dom" />
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, type Route, test } from "@playwright/test";
import { playgroundShown } from "./playground";
import { API_ORIGIN, signedIn, useToken } from "./session";
import { guardFirefoxAriaReflection, WCAG_TAGS } from "./axe";

/**
 * Pictures and presence (docs/design/components/Avatar.md; `eulen-backend` §16.6), through the
 * playground's "Your picture and presence" specimen, which runs the real features: the API client, the
 * SSE client, the people and study-group modules, and the Avatar.
 *
 * The first group answers the API with Playwright's request routing, standing in for `eulen-backend`
 * with its contract, so failures, a dropped stream and its resumption can be produced on demand. The
 * last group runs against a real `eulen-backend` when `E2E_API_ORIGIN` and `E2E_PEOPLE_TOKENS` (two
 * access tokens of two accounts sharing a study group, comma-separated) are given, and is skipped
 * otherwise.
 */

const ME = "6f2c3a4e-1b2d-4c5e-8f9a-0b1c2d3e4f50";
const PEER = "7a3d4b5f-2c3e-4d6f-9a0b-1c2d3e4f5061";
const GROUP = "9b4e5c6a-3d4f-4e7a-8b1c-2d3e4f506172";
const PEER_PICTURE = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const UPLOADED = "1c9f8e2f-5c2b-4d4a-8b62-7e2a7a7a1b02";

/** A 2×2 WebP, so a served picture is a real image the browser decodes. */
const WEBP = Buffer.from(
  "UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoCAAIAAUAmJaACdLoB+AADsAD+7nZ//srH0rH0rH7wX/z8zu3F/OYAAAA=",
  "base64",
);

function frame(event: string, id: string | null, data: unknown): string {
  return `event: ${event}\n${id === null ? "" : `id: ${id}\n`}data: ${JSON.stringify(data)}\n\n`;
}

/** A stand-in for the backend's people routes, for one account and one peer. */
class Backend {
  picture: { id: string; source: "upload" | "provider" } | null = null;
  mode: "automatic" | "busy" | "invisible" = "automatic";
  streams: (string | null)[] = [];
  uploads: { type: string | null; size: number }[] = [];
  modes: string[] = [];
  activity = 0;
  failUpload: { status: number; body: unknown } | null = null;
  pictureRequests: string[] = [];
  authorizations = new Set<string>();

  async route(route: Route) {
    const request = route.request();
    const url = new URL(request.url());
    const key = `${request.method()} ${url.pathname}`;
    this.authorizations.add((await request.headerValue("authorization")) ?? "");
    const json = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        json: body,
        headers: {
          "X-Correlation-ID": "corr-people",
          // As the backend does (`security/headers.py`): a cross-origin page reads only exposed headers.
          "Access-Control-Expose-Headers": "X-Correlation-ID, Retry-After",
        },
      });

    if (key === "GET /v1/me") {
      return json({
        id: ME,
        email: "lina@example.com",
        email_verified: true,
        role: "student",
        display_name: "Lina Farah",
        picture: this.picture,
        presence_mode: this.mode,
        picture_suspended: false,
        residence: null,
        university: null,
        major: null,
        country: "JO",
        academic_year: null,
        profile_missing: [],
        preferred_language: "en",
        web_search_enabled: false,
        sounds_enabled: true,
        reduce_motion: false,
        auto_resume: true,
        reasoning_default: "medium",
        council_reasoning_default: "medium",
        timezone: null,
        created_at: "2026-12-03T09:00:00+00:00",
      });
    }
    if (key === "GET /v1/capabilities/pictures") {
      return json({
        accepted_types: ["image/jpeg", "image/png", "image/webp"],
        max_bytes: 10_000_000,
        min_side: 64,
        sizes: [96, 192, 384],
      });
    }
    if (request.method() === "GET" && url.pathname.startsWith("/v1/pictures/")) {
      this.pictureRequests.push(`${url.pathname}?${url.searchParams.toString()}`);
      return route.fulfill({ status: 200, body: WEBP, contentType: "image/webp" });
    }
    if (key === "PUT /v1/me/picture") {
      this.uploads.push({
        type: await request.headerValue("content-type"),
        size: request.postDataBuffer()?.length ?? 0,
      });
      if (this.failUpload !== null) return json(this.failUpload.body, this.failUpload.status);
      this.picture = { id: UPLOADED, source: "upload" };
      return json({ picture: this.picture });
    }
    if (key === "DELETE /v1/me/picture") {
      this.picture = null;
      return json({ picture: null });
    }
    if (key === "PUT /v1/me/presence") {
      const chosen: unknown = request.postDataJSON();
      const mode =
        typeof chosen === "object" && chosen !== null && "mode" in chosen ? chosen.mode : null;
      if (mode !== "automatic" && mode !== "busy" && mode !== "invisible") {
        return json({ error: { code: "invalid", message: null } }, 422);
      }
      this.modes.push(mode);
      this.mode = mode;
      return json({
        mode: mode,
        state: mode === "busy" ? "busy" : "online",
        version: 50,
      });
    }
    if (key === "POST /v1/presence/activity") {
      this.activity += 1;
      return route.fulfill({ status: 204 });
    }
    if (key === "GET /v1/study-groups") {
      return json([
        {
          id: GROUP,
          name: "Organic chemistry",
          owner_user_id: ME,
          role: "owner",
          open_reports: 0,
          members_may_steer_others: true,
        },
      ]);
    }
    if (key === `GET /v1/study-groups/${GROUP}/members`) {
      return json([
        {
          group_id: GROUP,
          user_id: ME,
          role: "owner",
          display_name: "Lina Farah",
          picture: this.picture,
          presence: { state: "offline", version: 0 },
        },
        {
          group_id: GROUP,
          user_id: PEER,
          role: "contributor",
          display_name: "Sami Haddad",
          picture: { id: PEER_PICTURE },
          presence: { state: "offline", version: 0 },
        },
      ]);
    }
    if (key === "GET /v1/presence/stream") {
      const last = await request.headerValue("last-event-id");
      this.streams.push(last);
      // The first connection starts from a snapshot and is then dropped; the second resumes after
      // the last id it saw and is told what changed meanwhile.
      const body =
        last === null
          ? frame("presence_snapshot", "100-0", {
              mode: this.mode,
              people: [
                { user_id: ME, state: "away", version: 10 },
                { user_id: PEER, state: "online", version: 11 },
              ],
              activity_interval_seconds: 60,
            })
          : frame("presence", "101-0", { user_id: PEER, state: "busy", version: 12 }) +
            ": keep-alive\n\n";
      return route.fulfill({ status: 200, body, headers: { "Content-Type": "text/event-stream" } });
    }
    return route.fulfill({ status: 404, json: { error: { code: "not_found", message: null } } });
  }
}

async function openSpecimen(page: Page, language: "en" | "ar" = "en"): Promise<Locator> {
  await signedIn(page);
  await page.goto("/preview");
  await playgroundShown(page);
  if (language === "ar") {
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  }
  const title = language === "ar" ? "صورتك وحضورك" : "Your picture and presence";
  const figure = page
    .locator("#avatar figure.pg-specimen")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await figure.evaluate((element) => element.scrollIntoView({ block: "center" }));
  return figure;
}

/** Connects as the account `token` belongs to: the session signed in to this browser carries it. */
async function connect(figure: Locator, token: string, language: "en" | "ar" = "en") {
  await useToken(figure.page(), token);
  await figure
    .getByRole("button", {
      name: language === "ar" ? "اعرض صورتي وحضوري" : "Show my picture and presence",
    })
    .click();
  await expect(figure.getByTestId("connected-people")).toBeVisible();
}

const API = API_ORIGIN;

test.describe("pictures and presence, against the backend's contract", () => {
  let backend: Backend;

  test.beforeEach(async ({ page }) => {
    backend = new Backend();
    await page.route(`${API}/v1/**`, (route) => backend.route(route));
  });

  test("shows people's pictures as blob: images and their presence live, resuming a dropped stream", async ({
    page,
  }) => {
    const figure = await openSpecimen(page);
    await connect(figure, "token-people");

    // The snapshot said online; the resumed stream may already have said busy.
    const peer = figure
      .getByRole("list")
      .getByRole("img", { name: /^Sami Haddad, (online|busy)$/ });
    await expect(peer).toBeVisible();
    await expect(peer.locator("img")).toHaveAttribute("src", /^blob:/);
    expect(backend.pictureRequests[0]).toMatch(
      new RegExp(`/v1/pictures/${PEER_PICTURE}\\?size=(96|192|384)`),
    );
    // The stream ended; the client reconnected with the id it last saw, and was told the change.
    await expect(
      figure.getByRole("list").getByRole("img", { name: "Sami Haddad, busy" }),
    ).toBeVisible({
      timeout: 15_000,
    });
    expect(backend.streams.slice(0, 2)).toEqual([null, "100-0"]);
    expect([...backend.authorizations]).toEqual(["Bearer token-people"]);
    // Activity is reported while the page is focused and on the student's input.
    await figure.click({ position: { x: 4, y: 4 } });
    await expect.poll(() => backend.activity).toBeGreaterThanOrEqual(1);
  });

  test("uploads a picture, refuses what cannot be one, and removes it after confirming", async ({
    page,
    browserName,
  }) => {
    const figure = await openSpecimen(page);
    await connect(figure, "token-people");
    const file = figure.locator('input[type="file"]');

    await file.setInputFiles({
      name: "me.gif",
      mimeType: "image/gif",
      buffer: Buffer.from("GIF89a"),
    });
    await expect(figure.getByText("Choose a JPEG, PNG or WebP image.")).toBeVisible();
    expect(backend.uploads).toEqual([]);

    backend.failUpload = {
      status: 415,
      body: {
        error: {
          code: "picture_rejected",
          message: "I can't use that file as a picture. Choose a JPEG, PNG or WebP image.",
          details: null,
        },
      },
    };
    await file.setInputFiles({
      name: "me.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("<svg/>"),
    });
    await expect(
      figure.getByText("I can't use that file as a picture. Choose a JPEG, PNG or WebP image."),
    ).toBeVisible();
    await expect(figure.getByText("corr-people")).toBeVisible();

    backend.failUpload = null;
    await file.setInputFiles({ name: "me.webp", mimeType: "image/webp", buffer: WEBP });
    await expect(figure.getByText("Your picture is updated.")).toBeVisible();
    // WebKit's interception does not hand a Blob body to Playwright; the type it does.
    expect(backend.uploads.at(-1)).toEqual({
      type: "image/webp",
      size: browserName === "webkit" ? 0 : WEBP.length,
    });
    const me = figure.getByRole("img", { name: /^Lina Farah/ }).first();
    await expect(me.locator("img")).toHaveAttribute("src", /^blob:/);

    await figure.getByRole("button", { name: "Remove picture" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Remove your picture?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Remove picture" }).click();
    await expect(
      figure.getByText("Your picture is removed. Your initials show instead."),
    ).toBeVisible();
    await expect(me.locator("img")).toHaveCount(0);
  });

  test("chooses how others see the student", async ({ page }) => {
    const figure = await openSpecimen(page);
    await connect(figure, "token-people");

    await figure.getByRole("radio", { name: /Appear offline/ }).click();
    await expect.poll(() => backend.modes).toEqual(["invisible"]);
    await expect(figure.getByRole("radio", { name: /Appear offline/ })).toBeChecked();
  });

  test("passes WCAG 2.2 AA connected, in both languages", async ({ page, browserName }) => {
    // Two connected passes and two scans of the whole playground (as surfaces.spec.ts does).
    test.slow();
    // Firefox crashes the page when axe reads an element-reflection property (`axe.ts`).
    await guardFirefoxAriaReflection(page, browserName);
    for (const language of ["en", "ar"] as const) {
      const figure = await openSpecimen(page, language);
      await connect(figure, "token-people", language);
      await expect(figure.getByRole("list").getByRole("img").first()).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .include("#avatar")
        .analyze();
      expect(results.violations).toEqual([]);
    }
  });
});

const ORIGIN = process.env["E2E_API_ORIGIN"];
const TOKENS = process.env["E2E_PEOPLE_TOKENS"]?.split(",") ?? [];

test.describe("pictures and presence, against a real eulen-backend", () => {
  test.skip(
    ORIGIN === undefined || TOKENS.length < 2,
    "needs E2E_API_ORIGIN and E2E_PEOPLE_TOKENS",
  );

  test("one student's choice reaches the other's page live", async ({ browser }) => {
    const [first, second] = TOKENS;
    if (ORIGIN === undefined || first === undefined || second === undefined) return;
    const one = await browser.newPage();
    const two = await browser.newPage();
    const a = await openSpecimen(one);
    await connect(a, first);
    const b = await openSpecimen(two);
    await connect(b, second);

    await a.getByRole("radio", { name: /Busy/ }).click();
    await expect(b.getByRole("list").getByText("Busy")).toBeVisible({ timeout: 15_000 });
    await a.getByRole("radio", { name: /Automatic/ }).click();
    await expect(b.getByRole("list").getByText(/Online|Away/)).toBeVisible({ timeout: 15_000 });
  });
});
