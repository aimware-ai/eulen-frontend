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
