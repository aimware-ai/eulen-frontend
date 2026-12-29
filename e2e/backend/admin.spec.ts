/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { apiGet, newStudent, type Session } from "./backend";
import { apiCall, redeem, standIn, storedPlan, subscribe, waitForPlan } from "./billing";
import { ADMIN, findAccount, signInStaff, STAFF, staffSession } from "./console";

/**
 * Eulen's admin against the real console and API (docs/design/56-admin.md): what staff do on its three
 * screens, checked against what the backend then stores and what the student sees in the app.
 */

const WEB = "http://127.0.0.1:4180";

test.beforeEach(async ({ context }) => {
  await standIn.reset();
  await signInStaff(context);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** The open act: its form, whose submit says what the button that opened it said. */
const act = (page: Page, name: string | RegExp) => page.getByRole("form", { name });
/** The account's plan, in the page's own words. */
const plan = (page: Page) => page.getByRole("heading", { level: 2 }).first();

async function submit(page: Page, form: string | RegExp, reason: string, label: string) {
  await act(page, form).getByRole("textbox", { name: "Reason" }).fill(reason);
  await act(page, form).getByRole("button", { name: label, exact: true }).click();
}

/** The app, signed in as the student, in a browser of their own. */
async function openApp(browser: Browser, session: Session, path: string): Promise<Page> {
  const context = await browser.newContext({ baseURL: WEB });
  await context.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  const page = await context.newPage();
  await page.goto(path);
  return page;
}

test("a plan given free is theirs at once, says so on their own pages, and ends when staff end it", async ({
  page,
  browser,
}) => {
  const student = await newStudent();
  await findAccount(page, student);
  await expect(plan(page)).toHaveText("On Idle, with no paid plan");
  await button(page, "Give Pro").click();
  await button(page, "1 month").click();
  await submit(page, /^Give .+ Pro$/, "Helps test the beta.", "Give Pro");
  await expect(plan(page)).toHaveText(/^On Pro, free, until /);
  await expect(page.getByText("Helps test the beta.").first()).toBeVisible();

  // The backend gives them what Pro gives, says staff gave it, and made nothing in Stripe.
  const stored = await storedPlan(student);
  expect(stored).toMatchObject({ tier: "pro", status: "granted" });
  expect(stored.account).toMatchObject({ payer: "grant", interval: null });
  expect(stored.account?.current_period_end).not.toBeNull();
  expect((await standIn.state(student)).subscriptions).toEqual([]);

  const app = await openApp(browser, student, "/plan");
  await expect(app.locator(".eulen-plan-name")).toHaveText("Pro");
  await expect(app.getByText(/^You have Pro free of charge until /)).toBeVisible();
  await app.goto("/plans");
  await expect(app.getByText(/^You’re on Pro, free of charge until /)).toBeVisible();
  // Only what is above it is sold to them.
  await expect(app.getByRole("button", { name: "Choose Max" })).toBeVisible();
  await expect(app.getByRole("button", { name: "Choose Pro" })).toHaveCount(0);
  await expect(app.getByRole("button", { name: "Choose Plus" })).toHaveCount(0);

  await button(page, "End it now").click();
  await submit(page, /^End .+ free Pro$/, "The beta is over.", "End it now");
  await expect(plan(page)).toHaveText("On Idle, with no paid plan");
  expect(await storedPlan(student)).toMatchObject({ tier: "idle", status: "active" });
  await app.goto("/plan");
  await expect(app.locator(".eulen-plan-name")).toHaveText("Idle");
  await app.context().close();
});

test("a plan they buy takes the free one's place; staff can stop it renewing, and give nothing over it", async ({
  page,
}) => {
  const student = await newStudent();
  await findAccount(page, student);
  await button(page, "Give Plus").click();
  await submit(page, /^Give .+ Plus$/, "A thank-you.", "Give Plus");
  await expect(plan(page)).toHaveText("On Plus, free, until someone ends it");
  expect((await storedPlan(student)).account?.current_period_end).toBeNull();

  await subscribe(student, "pro", "month");
  await page.reload();
  await expect(plan(page)).toHaveText(/^On Pro, paid by card, renewing /);
  await expect(page.getByRole("button", { name: /^(Give|Change to) / })).toHaveCount(0);

  await button(page, "Stop renewal").click();
  await submit(page, /^Stop .+ plan renewing$/, "They asked us to.", "Stop renewal");
  // Stripe's own word for it comes back to the backend; the plan they paid for is kept.
  await waitForPlan(student, (stored) => stored.account?.ends_at_period_end === true);
  expect(await storedPlan(student)).toMatchObject({ tier: "pro", status: "active" });
  await page.reload();
  await expect(plan(page)).toHaveText(/^On Pro, paid by card, ending /);
  await expect(button(page, "Stop renewal")).toHaveCount(0);
});

test("an institution is opened, its keys opened by students, its seats added to, and its term run", async ({
  page,
}) => {
  const name = `E2E University ${randomUUID().slice(0, 8)}`;
  const keys = async () => {
    const list = page.getByRole("list", { name: "Activation keys" });
    await expect(list).toBeVisible();
    return list.getByRole("listitem").allInnerTexts();
  };
  const done = async () => {
    const download = page.waitForEvent("download");
    await button(page, "Save as a file").click();
    await download;
    await button(page, "Done").click();
  };
  const facts = page.getByRole("banner").or(page.locator(".admin-institution-head"));

  await page.goto(`${ADMIN}/institutions`);
  await page.getByRole("link", { name: "Open an institution" }).click();
  await page.getByRole("textbox", { name: "The institution's name" }).fill(name);
  await page.getByRole("spinbutton", { name: "Seats" }).fill("3");
  await page.keyboard.press("Tab");
  await submit(page, "Open an institution", "Agreement signed.", "Open it and get the keys");
  const first = await keys();
  expect(first).toHaveLength(3);
  await done();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(facts.getByText(/^Pro for 3 people, until /)).toBeVisible();
  const institution = page.url();

  // A student takes a seat with one of the keys; nobody can give them a free plan over it.
  const holder = await newStudent();
  await redeem(holder, first[0] ?? "");
  await findAccount(page, holder);
  await expect(plan(page)).toHaveText(`On Pro, paid by ${name}`);
  await expect(page.getByRole("button", { name: /^(Give|Change to) / })).toHaveCount(0);
  await page.getByRole("link", { name: `Go to ${name}` }).click();
  await expect(page).toHaveURL(institution);
  await expect(page.getByText("1 of 3 seats are taken")).toBeVisible();

  await button(page, "Add seats").click();
  await page.getByRole("spinbutton", { name: "Seats to add" }).fill("2");
  await page.keyboard.press("Tab");
  await submit(page, `Add seats to ${name}`, "Two more joined.", "Add 2 seats");
  expect(await keys()).toHaveLength(2);
  await done();
  await expect(page.getByText("1 of 5 seats are taken")).toBeVisible();

  await button(page, "Replace unused keys").click();
  await submit(page, "Replace 4 unused keys", "The list was mislaid.", "Replace 4 keys");
  const replaced = await keys();
  expect(replaced).toHaveLength(4);
  await done();
  const late = await newStudent();
  const refused = await apiCall(late, "POST", "/v1/billing/redeem-key", {
    body: { key: first[1] },
  });
  expect(refused.ok).toBe(false);

  await button(page, "Name someone").click();
  await page.getByRole("textbox", { name: "The email address they sign in with" }).fill(late.email);
  await submit(page, /^Who looks after /, "Their registrar.", "Name them");
  await expect(page.getByText(`${late.email} looks after the seats`)).toBeVisible();

  await button(page, "Mark as lapsed").click();
  await submit(page, `Mark ${name} as lapsed`, "The renewal is late.", "Mark as lapsed");
  await expect(facts.getByText("Pro for 5 people, lapsed")).toBeVisible();
  const whileLapsed = await apiCall(late, "POST", "/v1/billing/redeem-key", {
    body: { key: replaced[0] },
  });
  expect(whileLapsed.ok).toBe(false);

  await button(page, "Renew").click();
  await submit(page, `Renew ${name}`, "Paid for another year.", "Renew");
  await expect(facts.getByText(/^Pro for 5 people, until /)).toBeVisible();
  await redeem(late, replaced[0] ?? "");
  await page.reload();
  await expect(page.getByText("2 of 5 seats are taken")).toBeVisible();
});

test("answers lost on their way back open one institution and add its seats once, and their keys are replaced", async ({
  page,
}) => {
  const name = `E2E College ${randomUUID().slice(0, 8)}`;
  /** The backend does the next such change, and the page never hears of it. */
  const loseNext = (method: string, address: string) =>
    page.route(
      address,
      async (route) => {
        if (route.request().method() !== method) return route.fallback();
        expect((await route.fetch()).ok()).toBe(true);
        return route.abort();
      },
      { times: 1 },
    );

  await page.goto(`${ADMIN}/institutions/new`);
  await page.getByRole("textbox", { name: "The institution's name" }).fill(name);
  await page.getByRole("spinbutton", { name: "Seats" }).fill("3");
  await page.keyboard.press("Tab");
  await loseNext("POST", "**/api/institutions");
  await submit(page, "Open an institution", "Agreement signed.", "Open it and get the keys");
  await expect(
    page.getByRole("heading", { name: `${name} is open, but its keys never arrived` }),
  ).toBeVisible();
  await page.getByRole("link", { name: `Go to ${name}` }).click();
  await expect(page.getByText("0 of 3 seats are taken")).toBeVisible();

  await button(page, "Add seats").click();
  await page.getByRole("spinbutton", { name: "Seats to add" }).fill("2");
  await page.keyboard.press("Tab");
  await loseNext("PUT", "**/api/institutions/*/seats");
  await submit(page, `Add seats to ${name}`, "Two more joined.", "Add 2 seats");
  await expect(page.getByRole("heading", { name: "0 of 5 seats are taken" })).toBeFocused();
  await button(page, "Get their keys").click();
  await submit(page, /^Get keys for /, "The list never arrived.", "Get 2 keys");
  const keys = page.getByRole("list", { name: "Activation keys" }).getByRole("listitem");
  await expect(keys).toHaveCount(2);
  const student = await newStudent();
  await redeem(student, await keys.first().innerText());
  expect(await storedPlan(student)).toMatchObject({ tier: "pro", status: "institutional" });

  const download = page.waitForEvent("download");
  await button(page, "Save as a file").click();
  await download;
  await page.goto(`${ADMIN}/institutions`);
  await expect(page.getByRole("link", { name: new RegExp(name) })).toHaveCount(1);
});

test("a suspended or closed account can't use Eulen until it is let back in, and pictures are stopped and allowed", async ({
  page,
}) => {
  const student = await newStudent();
  const status = async () => (await apiCall(student, "GET", "/v1/capabilities")).status;
  await findAccount(page, student);

  for (const [open, form, label, says] of [
    ["Suspend", /^Suspend /, "Suspend the account", /^Suspended since /],
    ["Close", /^Close .+ account$/, "Close the account", /^Closed on /],
  ] as const) {
    await button(page, open).click();
    await act(page, form).getByRole("textbox", { name: "In English" }).fill("Please write to us.");
    await act(page, form).getByRole("textbox", { name: "In Arabic" }).fill("يرجى التواصل معنا.");
    await submit(page, form, "Reported twice.", label);
    await expect(page.getByText(says).first()).toBeVisible();
    expect(await status()).toBe(403);
    await button(page, "Let them back in").click();
    await submit(page, /^Let .+ back in$/, "Checked with them.", "Let them back in");
    await expect(button(page, "Suspend")).toBeVisible();
    expect(await status()).toBe(200);
  }

  await button(page, "Stop pictures").click();
  await submit(page, /having a picture$/, "Not a picture of them.", "Stop pictures");
  await expect(page.getByText(/can't have a picture$/).first()).toBeVisible();
  await button(page, "Allow pictures").click();
  await submit(page, /a picture$/, "They understood.", "Allow pictures");
  await expect(page.getByText(/has no picture$/).first()).toBeVisible();
});

test("an announcement reaches students in both languages, and is gone once it is taken down", async ({
  page,
}) => {
  const student = await newStudent();
  const title = `Council remembers (${randomUUID().slice(0, 8)})`;
  const arabic = `المجلس يتذكر ${title}`;
  const open = async () =>
    z
      .array(z.object({ title: z.string() }))
      .parse(await apiGet(student, "/v1/announcements"))
      .filter((announcement) => announcement.title === title);

  await page.goto(`${ADMIN}/announcements`);
  await page.getByRole("textbox", { name: "Title in English" }).fill(title);
  await page.getByRole("textbox", { name: "Title in Arabic" }).fill(arabic);
  await submit(page, "Tell everyone something", "Released today.", "Publish to everyone");
  const shown = page.getByRole("article").filter({ hasText: title });
  await expect(shown).toBeVisible();
  // Each student reads it in their own language.
  expect(await open()).toEqual([{ title }]);
  const inArabic = await apiCall(student, "PATCH", "/v1/me/preferences", {
    body: { preferred_language: "ar" },
  });
  expect(inArabic.status, await inArabic.clone().text()).toBe(200);
  expect(await apiGet(student, "/v1/announcements")).toContainEqual(
    expect.objectContaining({ language: "ar", title: arabic }),
  );

  await shown.getByRole("button", { name: "Take it down" }).click();
  await submit(page, "Take this announcement down", "Only a rehearsal.", "Take it down");
  await expect.poll(open).toEqual([]);
});

/** The headers the admin's own page sends with a session. */
const as = ({ csrf, cookie }: ReturnType<typeof staffSession>, origin = ADMIN) => ({
  Cookie: `${cookie.name}=${cookie.value}`,
  Origin: origin,
  "X-CSRF-Token": csrf,
  "Content-Type": "application/json",
});
const answered = async (address: string, init: RequestInit) => (await fetch(address, init)).status;

test("only the staff list gets in: Google is asked who it is, and everything else is refused", async ({
  page,
  context,
  request,
}) => {
  // The door leads to Google, which is told to come back to the admin's own address.
  const login = await request.get(`${ADMIN}/api/auth/login`, { maxRedirects: 0 });
  expect(login.status()).toBeGreaterThanOrEqual(300);
  expect(login.status()).toBeLessThan(400);
  const google = new URL(login.headers()["location"] ?? "");
  expect(google.origin).toBe("https://accounts.google.com");
  expect(google.searchParams.get("redirect_uri")).toBe(`${ADMIN}/api/auth/callback`);

  const student = await newStudent();
  const account = `${ADMIN}/api/accounts/${student.accountId}`;
  const grant = `${account}/plan/grant`;
  const body = JSON.stringify({ tier: "max", expires_at: null, evidence: "Mine now." });
  // Nobody signed in, the student's own session, a session the console did not sign, and someone who
  // is not on the list.
  expect(await answered(account, {})).toBe(401);
  const own = { Authorization: `Bearer ${student.accessToken}` };
  expect(await answered(account, { headers: own })).toBe(401);
  const forged = staffSession(STAFF, "another-secret-of-at-least-32-bytes");
  expect(await answered(account, { headers: as(forged) })).toBe(401);
  const stranger = staffSession(student.email);
  expect([401, 403]).toContain(await answered(account, { headers: as(stranger) }));
  // A staff session used from another site, or without its token, changes nothing.
  const staff = staffSession();
  const elsewhere = as(staff, "https://elsewhere.example");
  expect(await answered(grant, { method: "POST", headers: elsewhere, body })).toBe(403);
  const untold = { ...as(staff), "X-CSRF-Token": "guessed" };
  expect(await answered(grant, { method: "POST", headers: untold, body })).toBe(403);
  expect(await storedPlan(student)).toMatchObject({ tier: "idle" });

  // In the browser, a session that is not staff's sees the door, and signing out closes it.
  await context.clearCookies();
  await signInStaff(context, student.email);
  await page.goto(`${ADMIN}/accounts`);
  await expect(page.getByRole("link", { name: "Continue with Google" })).toBeVisible();
  await context.clearCookies();
  await signInStaff(context);
  await page.goto(`${ADMIN}/accounts`);
  await page.getByRole("button", { name: STAFF }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Continue with Google" })).toBeVisible();
  expect((await context.cookies(ADMIN)).map(({ name }) => name)).not.toContain(
    "eulen_console_session",
  );
});
