/// <reference lib="dom" />
import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "./axe";
import { openPlayground, switchToArabic } from "./playground";
import { API_ORIGIN, signedIn } from "./session";

/**
 * Model output's renderer (src/features/answer), in the design playground's answer section, against a
 * production build in Chromium, Firefox and WebKit (FRONTEND_TECH_STACK.md §3.6, §5.2, §8.1 C, §8.2).
 */

/**
 * The production Content Security Policy for this very build, as the image sends it: the build writes
 * it for its own `index.html` (build-tools/csp.ts) into the snippet Caddy imports.
 */
function productionPolicy(): string {
  const snippet = readFileSync("server/generated/csp.caddy", "utf8");
  const policy = /header \{\$CSP_HEADER:Content-Security-Policy\} "([^"]+)"/.exec(snippet)?.[1];
  if (policy === undefined) throw new Error("server/generated/csp.caddy holds no policy");
  return policy;
}

declare global {
  interface Window {
    answerViolations: { directive: string; blocked: string; sample: string }[];
    pwned?: boolean;
    answerRecord?: { interactions: number[]; frames: number[] };
  }
}

/** Serves the playground under the production policy, and records every violation from the start. */
async function underProductionPolicy(page: Page): Promise<void> {
  const policy = productionPolicy();
  await page.route(
    (url) => url.pathname === "/preview",
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), "content-security-policy": policy },
      });
    },
  );
  await page.addInitScript(() => {
    window.answerViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.answerViolations.push({
        directive: event.effectiveDirective,
        blocked: event.blockedURI,
        sample: event.sample,
      });
    });
  });
}

/** A value isolated in a sentence (FSI … PDI), as the renderer names it. */
const isolate = (value: string) =>
  `${String.fromCodePoint(0x2068)}${value}${String.fromCodePoint(0x2069)}`;

// WebKit is slow to load the playground on a slow machine (see tabs-bar-chart.spec.ts).
test.beforeEach(({ browserName }) => {
  if (browserName === "webkit") test.setTimeout(test.info().timeout * 3);
});

/** Opens the playground at its answers. The whole playground takes longer to start in WebKit. */
function openAnswers(page: Page, language: "en" | "ar" = "en"): Promise<void> {
  return openPlayground(page, language, { section: "answer", timeout: 15_000 });
}

/** An element's resolved direction and the first face of its font stack. */
function style(locator: Locator): Promise<{ direction: string; font: string | undefined }> {
  return locator.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      direction: computed.direction,
      font: computed.fontFamily.split(",")[0]?.replaceAll('"', "").trim(),
    };
  });
}

const section = (page: Page) => page.locator("#answer");
const answer = (page: Page, id: string) => section(page).getByTestId(id);

/** Waits for a specimen's renderer: its chunk has loaded and drawn the Markdown. */
async function rendered(page: Page, id: string): Promise<void> {
  await expect(answer(page, id).locator(".eulen-answer-body")).toHaveCount(1, { timeout: 15_000 });
}

test.describe("under the production content security policy", () => {
  test("renders every kind of answer with no violation, and the page's HTML sinks stay closed", async ({
    page,
  }) => {
    await underProductionPolicy(page);
    await openAnswers(page, "en");
    for (const id of ["recorded-answer", "arabic-answer", "code-answer", "cited-answer"]) {
      await rendered(page, id);
    }
    // Highlighting, formulas and a citation's popup each load or open what they need.
    await expect(answer(page, "code-answer").locator("pre [data-strong]").first()).toHaveText(
      "import",
    );
    await expect(answer(page, "code-answer").locator(".katex math")).toHaveCount(1);
    await answer(page, "cited-answer").getByRole("button").first().click();
    await expect(page.getByRole("dialog")).toContainText(
      "areas of the peel that collapse and darken to form pits",
    );
    await page.keyboard.press("Escape");
    // Streaming, then the interface in Arabic.
    await section(page).getByRole("button", { name: "Replay" }).click();
    await expect(answer(page, "recorded-answer").locator(".eulen-answer")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await switchToArabic(page);
    await expect(answer(page, "recorded-answer").locator(".eulen-answer")).not.toHaveAttribute(
      "aria-busy",
      "true",
      { timeout: 20_000 },
    );
    expect(await page.evaluate(() => window.answerViolations)).toEqual([]);

    // The policy is in force: a string passed to an HTML sink is refused.
    const sink = await page.evaluate(() => {
      try {
        document.body.insertAdjacentHTML("beforeend", "<b>injected</b>");
        return "ran";
      } catch {
        return "refused";
      }
    });
    expect(sink).toBe("refused");
  });
});

test.describe("hostile content", () => {
  test("arrives as inert words: no script ran, no frame or picture loaded, only safe links remain", async ({
    page,
  }) => {
    const remote: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith("http://127.0.0.1")) remote.push(request.url());
    });
    await openAnswers(page, "en");
    await rendered(page, "hostile-answer");
    const hostile = answer(page, "hostile-answer");
    await expect(hostile.locator("script, iframe, img, style, object, embed")).toHaveCount(0);
    const hrefs = await hostile
      .locator("a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(hrefs).toEqual(["https://www.example.org/", "mailto:someone@example.org"]);
    // Refused links and the picture keep their words.
    for (const words of [
      "a javascript: link",
      "a data: link",
      "a relative link",
      "a remote picture",
    ]) {
      await expect(hostile).toContainText(words);
    }
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.pwned)).toBeUndefined();
    expect(remote).toEqual([]);
  });
});

test.describe("direction and type", () => {
  test("each block reads in its own direction and its script's face; code stays left to right", async ({
    page,
  }) => {
    await openAnswers(page, "en");
    await rendered(page, "arabic-answer");
    await rendered(page, "recorded-answer");
    // In the English interface, the Arabic answer reads right to left, in Rubik at Arabic sizes.
    const arabic = answer(page, "arabic-answer");
    expect(await style(arabic.locator("p").first())).toEqual({ direction: "rtl", font: "Rubik" });
    expect(await style(arabic.locator("h2").first())).toEqual({ direction: "rtl", font: "Rubik" });
    expect(await style(arabic.locator(".eulen-answer-code").first())).toMatchObject({
      direction: "ltr",
    });
    // Its list and its table read right to left as wholes: the list's markers on the right, and the
    // table's first column at the right, though some of its cells quote English.
    expect(await style(arabic.locator("ul").first())).toMatchObject({ direction: "rtl" });
    expect(await style(arabic.locator("ul li").first())).toEqual({
      direction: "rtl",
      font: "Rubik",
    });
    const headers = arabic.locator("table").first().locator("th");
    const firstHeader = await headers.first().boundingBox();
    const lastHeader = await headers.last().boundingBox();
    expect(firstHeader?.x ?? 0).toBeGreaterThan(lastHeader?.x ?? 0);
    // The English answer, in Inter.
    const english = answer(page, "recorded-answer");
    expect(await style(english.locator("p").first())).toEqual({ direction: "ltr", font: "Inter" });

    // In the Arabic interface, an English answer still reads left to right, in Inter.
    await switchToArabic(page);
    expect(await style(english.locator("p").first())).toEqual({ direction: "ltr", font: "Inter" });
    expect(await style(english.locator("td").first())).toEqual({ direction: "ltr", font: "Inter" });
    expect(await style(arabic.locator("p").first())).toEqual({ direction: "rtl", font: "Rubik" });
    // The copy control is the interface's: in Arabic.
    await expect(
      answer(page, "code-answer").getByRole("button", { name: "نسخ الكود" }),
    ).toBeVisible();
  });
});

test.describe("accessibility", () => {
  for (const language of ["en", "ar"] as const) {
    test(`the answers meet WCAG 2.2 AA (${language})`, async ({ page, browserName }) => {
      await guardFirefoxAriaReflection(page, browserName);
      await openAnswers(page, language);
      for (const id of ["recorded-answer", "arabic-answer", "code-answer", "cited-answer"]) {
        await rendered(page, id);
      }
      await expect(answer(page, "code-answer").locator(".katex")).toHaveCount(1);
      expect(await wcagViolations(page, [], ["#answer"])).toEqual([]);
    });
  }

  test("a citation opens from the keyboard, names its source, and gives focus back", async ({
    page,
  }) => {
    await openAnswers(page, "en");
    await rendered(page, "cited-answer");
    // Its name starts with the words it shows (WCAG 2.5.3), each value isolated (FSI … PDI).
    const marker = answer(page, "cited-answer").getByRole("button", {
      name: `${isolate("[2]")}, source: ${isolate("Chilling Injury of Grapefruit and its Control")}`,
    });
    await expect(marker).toHaveCount(2);
    await marker.first().focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Chilling Injury of Grapefruit and its Control");
    // Wide rather than tall: the quoted words stand beside the source they are from.
    const [popup, title, quote] = await Promise.all([
      dialog.boundingBox(),
      dialog.locator(".eulen-source-title").boundingBox(),
      dialog.locator(".eulen-source-quote").boundingBox(),
    ]);
    expect(popup?.width).toBeGreaterThan(2 * (popup?.height ?? Infinity));
    expect(quote?.x).toBeGreaterThan((title?.x ?? Infinity) + (title?.width ?? 0));
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(marker.first()).toBeFocused();
    // A run names how many sources it cites, after its own words.
    await expect(
      answer(page, "cited-answer").getByRole("button", {
        name: `${isolate("[1]–[2]")}, 2 sources`,
      }),
    ).toHaveText("[1]–[2]");
  });
});

/** A one-pixel PNG for each color scheme, as the backend sends a diagram's pictures. */
const LIGHT =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";
const DARK =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

test.describe("diagrams, against the backend's contract", () => {
  test("a valid diagram block shows the picture for the page's color scheme, its text one press away", async ({
    page,
  }) => {
    const previews: unknown[] = [];
    await page.route(`${API_ORIGIN}/v1/capabilities/diagrams`, (route) =>
      route.fulfill({
        json: {
          fence_languages: { mermaid: "mermaid", chart: "chart" },
          max_characters: 20_000,
          chart_kinds: ["bar", "line", "pie"],
          mermaid_kinds: ["flowchart"],
        },
      }),
    );
    await page.route(`${API_ORIGIN}/v1/diagrams/preview`, async (route) => {
      previews.push(route.request().postDataJSON());
      await route.fulfill({
        json: { status: "valid", pictures: { width: 640, height: 360, light: LIGHT, dark: DARK } },
      });
    });
    await signedIn(page, "token-diagram");
    await openAnswers(page, "en");
    await section(page).getByRole("button", { name: "Connect to draw the diagram" }).click();
    await rendered(page, "diagram-answer");
    const diagram = answer(page, "diagram-answer").getByRole("figure");
    await expect(diagram.getByRole("img", { name: "Diagram" })).toHaveAttribute("src", LIGHT);
    expect(previews).toHaveLength(1);
    expect(previews[0]).toEqual({
      format: "mermaid",
      spec: expect.stringMatching(/^flowchart TD\n/),
    });
    // The text version is one press away.
    await diagram.getByText("Text version").click();
    await expect(diagram.locator("pre code")).toContainText("flowchart TD");

    // In the dark appearance, the dark picture.
    await page.evaluate(() => document.documentElement.setAttribute("data-appearance", "dark"));
    await expect(diagram.getByRole("img", { name: "Diagram" })).toHaveAttribute("src", DARK);
  });
});

test.describe("streaming, at the measured rate", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "CPU throttling and Long Animation Frames exist only in Chromium",
  );

  test("typing stays immediate while an answer streams on a slowed CPU (§8.1 C)", async ({
    page,
  }) => {
    // On a page of its own, as a chat column holds an answer: the playground's many sections, and
    // their own animations, are not measured with it (src/preview/AnswerStreamPage.tsx).
    await page.goto("/preview/answer-stream");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const recorded = page.getByTestId("recorded-answer");
    await expect(recorded.locator(".eulen-answer-body")).toHaveCount(1, { timeout: 15_000 });
    const field = page.getByLabel("Type while it streams");
    const replay = page.getByRole("button", { name: "Replay" });
    // The page's first sound builds the sound engine on that press (about 100 ms at this slowdown,
    // FRONTEND_TECH_STACK.md §2.3), as any first press does in a session; a student meets it long
    // before an answer streams. One press first, at full speed, so the run measured is the stream's.
    await replay.click();
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const record = { interactions: [] as number[], frames: [] as number[] };
      window.answerRecord = record;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry instanceof PerformanceEventTiming && entry.interactionId > 0) {
            record.interactions.push(entry.duration);
          }
        }
      }).observe({
        type: "event",
        durationThreshold: 16,
        buffered: false,
      } as PerformanceObserverInit);
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) record.frames.push(entry.duration);
      }).observe({ type: "long-animation-frame", buffered: false });
    });
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    // The whole answer again, from its first word, while the student types.
    await replay.click();
    await field.focus();
    const body = recorded.locator(".eulen-answer");
    await expect(body).toHaveAttribute("aria-busy", "true");
    // A student typing at a steady pace for most of the stream.
    await page.keyboard.type("Notes on chilling injury while the answer arrives", { delay: 110 });
    await expect(body).not.toHaveAttribute("aria-busy", "true", { timeout: 30_000 });
    await page.waitForTimeout(500);
    await session.send("Emulation.setCPUThrottlingRate", { rate: 1 });

    const { interactions, frames } = await page.evaluate(
      () => window.answerRecord ?? { interactions: [], frames: [] },
    );
    const slowest = Math.max(16, ...interactions);
    const longest = Math.max(0, ...frames);
    test.info().annotations.push({
      type: "measured",
      description: `${interactions.length} slow interactions, slowest ${Math.round(slowest)} ms; ${frames.length} long frames, longest ${Math.round(longest)} ms`,
    });
    await expect(field).toHaveValue("Notes on chilling injury while the answer arrives");
    expect(slowest).toBeLessThanOrEqual(200);
    expect(longest).toBeLessThanOrEqual(100);
  });
});
