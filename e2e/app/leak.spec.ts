import { expect, test, type Request } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import {
  AUTH,
  expireStoredToken,
  mailedLink,
  newAddress,
  storedSession,
  useApi,
  NEW_CHAT,
  accountButton,
} from "./stack";

/**
 * The leak test of FRONTEND_TECH_STACK.md §8.2 ("Verification", item 1): sign-up, email-link
 * verification, sign-in, refresh, the OAuth callback and sign-out run against the real sign-in server,
 * with error monitoring on. Every outgoing Sentry payload, console message (the logging facility's
 * output), request address and `Referer` is captured, and none may carry an access token, a refresh
 * token, a one-time value or any JWT-shaped string, except the requests that legitimately carry them.
 */

const SENTRY = "https://sentry.e2e.invalid";
const JWT = /eyJ[\w-]*\.[\w-]+\.[\w-]*/;

test("no token or one-time value reaches a log, monitoring, an address or a Referer", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await useApi(context);
  const requests: Request[] = [];
  // Each request's headers, read as it is sent. Some never finish (a stream still open, a page that
  // went), and their complete headers would never arrive, so the provisional ones stand in after 5 s,
  // or at once when the page closes first: reading them then rejects, and an unhandled rejection
  // failed this test without any leak (CI run 47911983159).
  const headers = new Map<Request, Promise<Record<string, string>>>();
  const console: string[] = [];
  const sentry: string[] = [];
  const secrets = new Set<string>();
  context.on("request", (request) => {
    requests.push(request);
    headers.set(
      request,
      Promise.race([
        request.allHeaders().catch(() => request.headers()),
        new Promise<Record<string, string>>((resolve) =>
          setTimeout(() => resolve(request.headers()), 5000),
        ),
      ]),
    );
  });
  page.on("console", (message) => console.push(message.text()));
  context.on("response", async (response) => {
    // Everything the sign-in server hands out is a secret to look for everywhere else.
    if (response.url().startsWith(`${AUTH}/token`) && response.ok()) {
      const body = z
        .object({ access_token: z.string().optional(), refresh_token: z.string().optional() })
        .parse(await response.json());
      if (body.access_token) secrets.add(body.access_token);
      if (body.refresh_token) secrets.add(body.refresh_token);
    }
  });
  await context.route(`${SENTRY}/**`, async (route) => {
    sentry.push(route.request().postData() ?? "");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: "{}",
    });
  });

  // Sign up, and confirm through the emailed link: a PKCE code arrives in the address.
  const email = newAddress();
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a long and private passphrase");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your email");
  const link = await mailedLink(email, "Confirm");
  const emailToken = new URL(link).searchParams.get("token") ?? "";
  secrets.add(emailToken);
  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT, { timeout: 30_000 });
  const landing = requests.find((request) =>
    request.url().startsWith("http://localhost:8080/verify?"),
  );
  const code = new URL(landing?.url() ?? "http://x").searchParams.get("code") ?? "";
  expect(code).not.toBe("");
  secrets.add(code);

  // Refresh: the stored token is made to look expired, so the next load refreshes it.
  await expireStoredToken(page);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW_CHAT);

  // An error that names the token and a one-time address: monitoring must still not carry either.
  const token = (await storedSession(page))?.access_token ?? "";
  await page.evaluate((value) => {
    setTimeout(() => {
      throw new Error(`probe ${value} at /verify?code=one-time-probe`);
    });
  }, token);
  await expect
    .poll(() => sentry.some((payload) => payload.includes("probe")), { timeout: 15_000 })
    .toBe(true);

  // Sign out, then an OAuth round trip the provider does not finish.
  await accountButton(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  let provider: URL | null = null;
  await page.route(`${AUTH}/authorize?**`, async (route) => {
    const answer = await route.fetch({ maxRedirects: 0 });
    provider = new URL(answer.headers()["location"] ?? "about:blank");
    await route.fulfill({ status: 200, contentType: "text/html", body: "<title>Provider</title>" });
  });
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect.poll(() => provider).not.toBeNull();
  // The stand-in provider page finishes loading before the next navigation.
  await page.waitForURL(`${AUTH}/authorize?**`);
  const state = (provider as URL | null)?.searchParams.get("state") ?? "";
  await page.goto(`${AUTH}/callback?error=access_denied&state=${state}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign-in didn’t finish");
  // Monitoring sends what it holds before the page goes.
  await page.goto("/sign-in");

  expect(secrets.size).toBeGreaterThanOrEqual(5);
  const values = [...secrets].filter((value) => value.length >= 8);

  for (const request of requests) {
    const url = request.url();
    const sent = (await headers.get(request)) ?? request.headers();
    const referer = sent["referer"] ?? "";
    // The address may carry a one-time value only where it is delivered: the email link to the sign-in
    // server, and the server's redirect to the app's /verify. Nothing after that names it again.
    const carrier =
      url.startsWith(`${AUTH}/verify?token=`) ||
      url.startsWith("http://localhost:8080/verify?code=");
    for (const value of values) {
      if (!carrier) expect(url, `${value.slice(0, 6)}… in ${url}`).not.toContain(value);
      expect(referer, `${value.slice(0, 6)}… in the Referer of ${url}`).not.toContain(value);
    }
    expect(url).not.toMatch(JWT);
    expect(referer).not.toMatch(JWT);
    expect(referer).not.toContain("code=");
    // A token travels in an Authorization header, to the API and the sign-in server only, and a
    // refresh token in the sign-in server's own token calls.
    const authorization = sent["authorization"] ?? "";
    if (authorization !== "") expect(url).toMatch(/^http:\/\/localhost:(8000|9999)\//);
    const body = request.postData() ?? "";
    if (values.some((value) => body.includes(value)))
      expect(url).toMatch(/^http:\/\/localhost:9999\/(token|logout)/);
  }

  for (const text of [...console, ...sentry]) {
    for (const value of values) expect(text, `${value.slice(0, 6)}… leaked`).not.toContain(value);
    expect(text).not.toMatch(JWT);
    expect(text).not.toContain("one-time-probe");
  }
  // Monitoring was on and did report: the scrubbed probe is there, without what it named.
  expect(sentry.join("\n")).toContain("probe [redacted] at /verify");
});
