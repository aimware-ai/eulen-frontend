/// <reference lib="dom" />
import { expect, test, type Page } from "@playwright/test";
import { confirmedAccount, NEW_CHAT, signIn, useApi } from "./stack";

/**
 * The CSP test of FRONTEND_TECH_STACK.md §8.2 ("Verification", item 2), against the production image:
 * the header is on every route and file, the page runs under it with no violation (the boot script, the
 * critical style and the captcha included), and an injected inline script and a string passed to an
 * HTML sink are both blocked. (`eval` is refused by the policy's lack of 'unsafe-eval', checked on the
 * header: a test cannot try it from inside the page, because code a test injects is exempt from CSP.)
 */

const PATHS = [
  "/",
  "/sign-in",
  "/sign-up",
  "/verify",
  "/auth/callback",
  "/settings",
  "/no-such-page",
];

declare global {
  interface Window {
    violations: { directive: string; blocked: string }[];
    injected?: boolean;
  }
}

/** Keeps every violation the page reports, from before its first script. */
async function recordViolations(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.violations.push({ directive: event.effectiveDirective, blocked: event.blockedURI });
    });
  });
}

test.describe("the content security policy", () => {
  test("is sent, enforcing, on every route, file and error", async ({ request }) => {
    const index = await (await request.get("/")).text();
    const asset = /\/assets\/index-[\w-]+\.js/.exec(index)?.[0] ?? "";
    for (const path of [
      ...PATHS,
      asset,
      "/assets/missing.js",
      "/third-party/inter-LICENSE.txt",
      "/health",
    ]) {
      const response = await request.get(path);
      const policy = response.headers()["content-security-policy"] ?? "";
      expect(policy, path).toContain("default-src 'self'");
      expect(policy, path).toMatch(
        /script-src 'self' 'sha256-[\w+/=]+' https:\/\/challenges\.cloudflare\.com;/,
      );
      expect(policy, path).toMatch(/style-src 'self' 'sha256-[\w+/=]+';/);
      expect(policy, path).toContain("require-trusted-types-for 'script'; trusted-types eulen");
      expect(policy, path).toContain("frame-ancestors 'none'");
      expect(policy, path).not.toContain("unsafe-inline");
      expect(policy, path).not.toContain("unsafe-eval");
      expect(response.headers()["content-security-policy-report-only"], path).toBeUndefined();
    }
  });

  test("lets the app run with no violation, then blocks injected script and HTML sinks", async ({
    page,
    context,
  }) => {
    await useApi(context);
    await recordViolations(page);
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Eulen" })).toBeVisible();
    // The boot script ran (it set the language and direction) and the captcha loaded and answered.
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByLabel("Email").fill("someone@eulen.test");
    await page.getByLabel("Password", { exact: true }).fill("wrong password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveText("The email or password isn’t right.");
    expect(await page.evaluate(() => window.violations)).toEqual([]);

    const attempts = await page.evaluate(() => {
      const outcome = { script: "ran", html: "ran" };
      try {
        const script = document.createElement("script");
        script.textContent = "window.injected = true;";
        document.body.append(script);
      } catch {
        outcome.script = "refused";
      }
      if (window.injected !== true && outcome.script === "ran") outcome.script = "blocked";
      try {
        document.body.insertAdjacentHTML("beforeend", '<img src=x onerror="window.injected=true">');
      } catch {
        outcome.html = "refused";
      }
      return outcome;
    });
    expect(attempts.html).toBe("refused");
    expect(["refused", "blocked"]).toContain(attempts.script);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.injected)).toBeUndefined();
    const reported = await page.evaluate(() =>
      window.violations.map((violation) => violation.directive),
    );
    expect(reported).toEqual(expect.arrayContaining(["require-trusted-types-for"]));
  });

  test("lets a device's first visit tell the device apart, once, with no violation", async ({
    page,
    context,
  }) => {
    const api = await useApi(context);
    const outside: string[] = [];
    context.on("request", (request) => {
      if (/fingerprint|openfpcdn/i.test(new URL(request.url()).host)) outside.push(request.url());
    });
    const signals = () =>
      api.requests.filter(({ path }) => path === "/v1/me").map(({ deviceSignal }) => deviceSignal);
    await recordViolations(page);
    await signIn(page, await confirmedAccount());
    // The read that may open the account carries it, worked out on the device alone.
    expect(signals()[0]).toMatch(/^[\da-f]{32}$/);
    expect(await page.evaluate(() => window.violations)).toEqual([]);
    expect(outside).toEqual([]);

    // The account is known here from now on, so nothing tells the device apart again.
    const first = signals().length;
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT);
    await expect.poll(() => signals().length).toBeGreaterThan(first);
    expect(signals().slice(first).filter(Boolean)).toEqual([]);
  });
});
