import { expect, test, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";

/**
 * The security check page the iOS app opens in a web view (docs/design/57-ios-security-check.md), with
 * the app's side of the channel stood in for. The image is built with Cloudflare's always-passing key.
 */

interface Told {
  type: string;
  token?: string;
}

declare global {
  interface Window {
    /** What the page told the app, kept by the stand-in below. */
    told: Told[];
    /** The options the page gave the staged check, or null once it took the check away. */
    check?: {
      "before-interactive-callback": () => void;
      "error-callback": (code: string) => void;
    } | null;
  }
}

async function insideTheApp(page: Page): Promise<() => Promise<Told[]>> {
  await page.addInitScript(() => {
    const told: unknown[] = [];
    Object.assign(window, {
      told,
      webkit: {
        messageHandlers: {
          eulenSecurityCheck: { postMessage: (sent: unknown) => told.push(sent) },
        },
      },
    });
  });
  return () => page.evaluate(() => window.told);
}

for (const [lang, dir, done] of [
  ["en", "ltr", "Done. Going back to Eulen."],
  ["ar", "rtl", "تم. جارٍ الرجوع إلى Eulen."],
] as const) {
  test(`hands the app one token, in the app's language (${lang})`, async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const told = await insideTheApp(page);
    await page.goto(`/security-check?lang=${lang}`);
    await expect(page.getByRole("status")).toHaveText(done);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    expect(await told()).toEqual([{ type: "token", token: expect.stringMatching(/./) }]);
    expect(await wcagViolations(page)).toEqual([]);
  });
}

/** Stands in for the check's script, so a test decides what it does (`window.check`). */
async function stagedCheck(page: Page) {
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile = {
        render(element, options) { window.check = options; return "staged"; },
        reset() {},
        remove() { window.check = null; },
      };`,
    }),
  );
}

for (const [lang, asks, failed] of [
  ["en", "Complete the step below to continue.", "The security check didn’t load."],
  ["ar", "أكمل الخطوة أدناه للمتابعة.", "لم يُحمَّل التحقق الأمني."],
] as const) {
  test(`asks, then fails for good, in every appearance and at large text (${lang})`, async ({
    page,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const told = await insideTheApp(page);
    await stagedCheck(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`/security-check?lang=${lang}`);

    const passes = async (step: string) => {
      for (const appearance of ["light", "dark"]) {
        for (const contrast of ["standard", "more"]) {
          await page.evaluate(
            ([look, more]) => {
              document.documentElement.dataset["appearance"] = look;
              document.documentElement.dataset["contrast"] = more;
            },
            [appearance, contrast] as const,
          );
          expect(await wcagViolations(page), `${step}, ${appearance}, ${contrast}`).toEqual([]);
        }
      }
      const sideways = await page.evaluate(() => {
        const root = document.documentElement;
        root.style.fontSize = "200%";
        const wide = root.scrollWidth > root.clientWidth;
        root.style.fontSize = "";
        return wide;
      });
      expect(sideways, step).toBe(false);
    };

    await page.waitForFunction(() => Boolean(window.check));
    await page.evaluate(() => window.check?.["before-interactive-callback"]());
    await expect(page.getByRole("status")).toHaveText(asks);
    await passes("asking");

    await page.evaluate(() => window.check?.["error-callback"]("300010"));
    await expect(page.getByRole("alert")).toContainText(failed);
    await passes("failed");
    // The check is gone with its answer, so it cannot start again with nobody waiting.
    await page.waitForFunction(() => window.check === null);
    expect(await told()).toEqual([{ type: "interaction" }, { type: "unavailable" }]);
  });
}

test("tells the app when the check cannot load, and can be tried again", async ({ page }) => {
  const told = await insideTheApp(page);
  const check = "https://challenges.cloudflare.com/**";
  await page.route(check, (route) => route.abort());
  await page.goto("/security-check?lang=en");
  await expect(page.getByRole("alert")).toHaveText(
    "The security check didn’t load. Check your connection, then try again.",
  );
  expect(await told()).toEqual([{ type: "unavailable" }]);

  await page.unroute(check);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("status")).toHaveText("Done. Going back to Eulen.");
});

test("runs no check in a browser, and says where to go", async ({ page }) => {
  let asked = false;
  page.on("request", (request) => {
    asked ||= request.url().startsWith("https://challenges.cloudflare.com/");
  });
  await page.goto("/security-check?lang=en");
  await expect(page.getByRole("link", { name: "Open Eulen" })).toBeVisible();
  await page.getByText("This page only works inside the Eulen iOS app.").click();
  expect(asked).toBe(false);
});
