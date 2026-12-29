import { expect, test, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import {
  ACCOUNTS,
  type Answer,
  days,
  KEYS,
  NO_ANSWER,
  NORTH,
  NORTH_ADDED,
  type Sent,
  SIGNED_OUT,
  STANDING,
  useConsole,
} from "./answers";

declare global {
  interface Window {
    adminViolations: string[];
  }
}

/**
 * The admin's production image (`admin/Dockerfile`, docs/design/56-admin.md): every screen under the
 * enforced Content Security Policy, its accessibility, its acts by keyboard, and the server's headers and
 * answers when the console is not there (FRONTEND_TECH_STACK.md §8.2, §8.3).
 */

/** Records every page error, and every policy violation in `window.adminViolations`, from the first byte. */
async function watch(page: Page, browserName: string): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.addInitScript(() => {
    window.adminViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.adminViolations.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  await guardFirefoxAriaReflection(page, browserName);
  return errors;
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const reason = (page: Page) => page.getByRole("textbox", { name: "Reason" });

const SCREENS = [
  { path: "/accounts", says: "Whose account?" },
  { path: "/accounts/idle", says: "On Idle, with no paid plan" },
  { path: "/accounts/granted", says: /^On Pro, free, until / },
  { path: "/accounts/card", says: /^On Pro, paid by card, renewing / },
  { path: "/accounts/seat", says: "On Plus, paid by North University" },
  { path: "/accounts/suspended", says: /^Suspended since / },
  { path: "/accounts/deleted", says: /^This account was deleted on / },
  { path: "/institutions", says: "34 of 80 seats taken across 2 institutions" },
  { path: "/institutions/north", says: /^Plus for 40 people, until / },
  { path: "/institutions/harbour", says: "Plus for 40 people, lapsed" },
  { path: "/institutions/new", says: "Open an institution" },
  { path: "/announcements", says: "1 announcement is showing in Eulen now" },
  { path: "/accounts/nobody", says: "There's nothing here" },
] as const;

const shown = (page: Page, says: string | RegExp) =>
  expect(page.getByRole("main").getByText(says).first()).toBeVisible();

for (const { path, says } of SCREENS) {
  test(`${path} runs under the enforced policy, and is accessible in every appearance`, async ({
    page,
    context,
    browserName,
  }) => {
    const errors = await watch(page, browserName);
    await useConsole(context);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await shown(page, says);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page).toHaveTitle(/Eulen admin$/);
    expect(await wcagViolations(page)).toEqual([]);
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    expect(await wcagViolations(page)).toEqual([]);
    await page.emulateMedia({ colorScheme: "light", contrast: "more", reducedMotion: "reduce" });
    expect(await wcagViolations(page)).toEqual([]);
    expect(await page.evaluate(() => window.adminViolations)).toEqual([]);
    // The browser reports the one address meant not to exist.
    expect(errors.filter((error) => !error.includes("404"))).toEqual([]);
  });
}

test("no screen widens past a small phone's, at twice the text size either", async ({
  page,
  context,
}) => {
  await useConsole(context);
  const past = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  for (const { path, says } of SCREENS) {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(path);
    await shown(page, says);
    expect(await past(), path).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 640, height: 700 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "180%";
    });
    expect(await past(), `${path}, large text`).toBeLessThanOrEqual(0);
  }
});

test("a plan is given by keyboard alone, with its reason, and the page says so", async ({
  page,
  context,
}) => {
  const sent = await useConsole(context, {
    "POST /accounts/idle/plan/grant": { body: { changed: true, account: ACCOUNTS.granted } },
  });
  await page.goto("/accounts/idle");
  await button(page, "Give Pro").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("form", { name: "Give Sara Haddad Pro" })).toBeVisible();
  // Escape turns back, and the keyboard is where it was.
  await page.keyboard.press("Escape");
  await expect(button(page, "Give Pro")).toBeFocused();
  await page.keyboard.press("Enter");

  await button(page, "1 month").press("Enter");
  await expect(button(page, "1 month")).toHaveAttribute("aria-pressed", "true");
  const submit = page.getByRole("form").getByRole("button", { name: "Give Pro" });
  await submit.press("Enter");
  await expect(page.getByText("Write a reason. It is kept with the record.")).toBeVisible();
  await expect(reason(page)).toBeFocused();
  expect(sent.filter(({ method }) => method !== "GET")).toEqual([]);

  await page.keyboard.type("  Helps test the beta.  ");
  await submit.press("Enter");
  const now = page.getByRole("heading", { name: /^On Pro, free, until / });
  await expect(now).toBeFocused();
  const [grant, ...others] = sent.filter(({ method }) => method !== "GET");
  expect(others).toEqual([]);
  expect(grant).toMatchObject({
    path: "/accounts/idle/plan/grant",
    csrf: "token",
    body: { tier: "pro", evidence: "Helps test the beta." },
  });
});

test("a refusal and a lost answer are told apart, and what was written stays", async ({
  page,
  context,
}) => {
  let answer: Answer = {
    status: 409,
    body: { detail: { code: "card_plan_in_force", message: "They pay by card." } },
  };
  const sent = await useConsole(context, { "POST /accounts/idle/plan/grant": () => answer });
  await page.goto("/accounts/idle");
  await button(page, "Give Plus").click();
  await reason(page).fill("A thank-you.");
  const submit = page.getByRole("form").getByRole("button", { name: "Give Plus" });
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("They are paying for a plan by card");
  await expect(reason(page)).toHaveValue("A thank-you.");

  answer = NO_ANSWER;
  const reads = () => sent.filter(({ path }) => path === "/accounts/idle").length;
  const before = reads();
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("this may or may not have happened");
  await expect.poll(reads).toBeGreaterThan(before);
  expect(sent.filter(({ method }) => method === "POST")).toHaveLength(2);
});

test("keys are shown once, and are not left behind unsaved without asking", async ({
  page,
  context,
}) => {
  await useConsole(context, {
    "PUT /institutions/north/seats": {
      body: { changed: true, institution: { ...NORTH, seats: 42 }, activation_keys: KEYS },
    },
  });
  await page.goto("/institutions/north");
  await button(page, "Add seats").click();
  await page.getByRole("spinbutton", { name: "Seats to add" }).fill("2");
  await page.keyboard.press("Tab");
  await reason(page).fill("Two more joined.");
  await button(page, "Add 2 seats").click();
  await expect(page.getByRole("heading", { name: "2 keys, shown only now" })).toBeFocused();
  for (const key of KEYS) await expect(page.getByText(key)).toBeVisible();

  await button(page, "Done").click();
  const asks = page.getByRole("alertdialog", { name: "Leave without the keys?" });
  await expect(asks).toBeVisible();
  await asks.getByRole("button", { name: "Stay here" }).click();
  await expect(asks).toHaveCount(0);

  const download = page.waitForEvent("download");
  await button(page, "Save as a file").click();
  // WebKit on Linux writes a name's spaces as underscores.
  expect((await download).suggestedFilename()).toMatch(/^North[ _]University[ _]keys\.txt$/);
  await button(page, "Done").click();
  await expect(page.getByText(KEYS[0] ?? "")).toHaveCount(0);
});

/** The bodies of the changes sent, in order. */
const changes = (sent: readonly Sent[]) =>
  sent.filter(({ method }) => method !== "GET").map(({ body }) => body);

test("an institution whose opening got no answer is never opened twice", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const ids: ReturnType<Crypto["randomUUID"]>[] = ["one-0-0-0-0", "two-0-0-0-0"];
    Crypto.prototype.randomUUID = () => ids.shift() ?? "more-0-0-0-0";
  });
  let answer = NO_ANSWER;
  let there = false;
  const sent = await useConsole(context, {
    "POST /institutions": () => answer,
    "GET /institutions/one-0-0-0-0": () =>
      there ? { body: NORTH } : { status: 404, body: { detail: "Not Found" } },
  });
  await page.goto("/institutions/new");
  await page.getByRole("textbox", { name: "The institution's name" }).fill("North University");
  await reason(page).fill("Agreement N-14.");
  await button(page, "Open it and get the keys").click();
  await expect(page.getByRole("alert")).toContainText("it can't be opened twice");

  // The first one was still on its way, and lands before the second is sent.
  answer = { status: 422, body: { detail: "An institution with that id is already provisioned." } };
  there = true;
  await button(page, "Open it and get the keys").click();
  await expect(
    page.getByRole("heading", { name: "North University is open, but its keys never arrived" }),
  ).toBeVisible();
  expect(changes(sent)).toEqual([
    expect.objectContaining({ institution_id: "one-0-0-0-0" }),
    expect.objectContaining({ institution_id: "one-0-0-0-0" }),
  ]);
});

async function addTwoSeats(page: Page) {
  await page.goto("/institutions/north");
  await button(page, "Add seats").click();
  await page.getByRole("spinbutton", { name: "Seats to add" }).fill("2");
  await page.keyboard.press("Tab");
  await reason(page).fill("Two more joined.");
  await button(page, "Add 2 seats").click();
}

test("seats whose adding got no answer are never added twice, and their lost keys are replaced alone", async ({
  page,
  context,
}) => {
  let answer = NO_ANSWER;
  let now = NORTH;
  const sent = await useConsole(context, {
    "PUT /institutions/north/seats": () => answer,
    "GET /institutions/north": () => ({ body: now }),
    "POST /institutions/north/keys": {
      body: { changed: true, institution: NORTH_ADDED, activation_keys: KEYS },
    },
  });
  await addTwoSeats(page);
  await expect(page.getByRole("alert")).toContainText("they can't be added twice");
  // The first one landed meanwhile, so the same total changes nothing and carries no keys.
  answer = { body: { changed: false, institution: NORTH_ADDED, activation_keys: [] } };
  now = NORTH_ADDED;
  await page.getByRole("form").locator('button[type="submit"]').click();
  await expect(
    page
      .getByRole("paragraph")
      .filter({ hasText: "2 seats were added, but their keys never arrived" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "17 of 42 seats are taken" })).toBeFocused();
  await button(page, "Get their keys").click();
  await reason(page).fill("The first list never arrived.");
  await page.getByRole("form").locator('button[type="submit"]').click();
  await expect(page.getByRole("heading", { name: "2 keys, shown only now" })).toBeFocused();
  expect(changes(sent)).toEqual([
    { seats: 42, discount: null, evidence: "Two more joined." },
    { seats: 42, discount: null, evidence: "Two more joined." },
    { event_id: "e3", evidence: "The first list never arrived." },
  ]);
});

test("seats added meanwhile elsewhere, in another tab too, are not taken for ones whose keys were lost", async ({
  page,
  context,
}) => {
  await useConsole(context, {
    "PUT /institutions/north/seats": {
      body: { changed: false, institution: NORTH_ADDED, activation_keys: [] },
    },
    "GET /institutions/north": { body: NORTH },
  });
  await addTwoSeats(page);
  await expect(page.getByRole("alert")).toContainText(
    "Nothing was added: North University already has 42 seats.",
  );
  await expect(page.getByText("never arrived")).toHaveCount(0);
});

test("the keys of one addition are replaced alone, whenever that is needed", async ({
  page,
  context,
}) => {
  const sent = await useConsole(context, {
    "POST /institutions/north/keys": {
      body: { changed: true, institution: NORTH, activation_keys: KEYS },
    },
  });
  await page.goto("/institutions/north");
  await button(page, "Replace unused keys").click();
  await expect(button(page, "All of them")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "The first 30")).toBeVisible();
  await page.getByRole("button", { name: /^10 added / }).click();
  await reason(page).fill("That list was mislaid.");
  await button(page, "Replace their keys").click();
  await expect(page.getByRole("heading", { name: "2 keys, shown only now" })).toBeFocused();
  expect(changes(sent)).toEqual([{ event_id: "e2", evidence: "That list was mislaid." }]);
});

test("someone shut out is the sentence the keyboard goes to, and an email that did not go is sent again", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  const act = {
    action: "suspended",
    reason_en: "Shared an account.",
    reason_ar: "شارك حسابًا.",
    operator: "nour@staff.example",
    evidence: "Ticket 12.",
    at: days(0),
    emailed_at: null as string | null,
  };
  let standing = STANDING;
  const sent = await useConsole(context, {
    "GET /accounts/idle/standing": () => ({ body: standing }),
    "POST /accounts/idle/standing/suspend": () => {
      // Sent again, the same act only tries its email.
      const again = standing.history.length > 0;
      standing = {
        suspended_at: act.at,
        closed_at: null,
        history: [{ ...act, emailed_at: again ? days(0) : null }],
      };
      return { body: { changed: !again, emailed: again, account: standing } };
    },
  });
  await page.goto("/accounts/idle");
  await button(page, "Suspend").click();
  await page.getByRole("textbox", { name: "In English" }).fill(act.reason_en);
  await page.getByRole("textbox", { name: "In Arabic" }).fill(act.reason_ar);
  await reason(page).fill(act.evidence);
  await button(page, "Suspend the account").click();
  const now = page.getByRole("heading", { name: /^Suspended since / });
  await expect(now).toBeFocused();
  await expect(now).toBeInViewport();
  await expect(page.getByText(/may not have gone out/).first()).toBeVisible();

  await button(page, "Send the email again").click();
  await expect(button(page, "Send the email again")).toHaveCount(0);
  await expect(now).toBeFocused();
  const body = {
    reason: { en: act.reason_en, ar: act.reason_ar },
    evidence: act.evidence,
  };
  expect(changes(sent)).toEqual([body, body]);
});

test("an email is not sent again once a colleague has let them back in, and the page says how it stands", async ({
  page,
  context,
}) => {
  const suspended = {
    action: "suspended",
    reason_en: "Shared an account.",
    reason_ar: "شارك حسابًا.",
    operator: "nour@staff.example",
    evidence: "Ticket 12.",
    at: days(-1),
    emailed_at: null,
  };
  const reopened = {
    ...suspended,
    action: "reopened",
    reason_en: null,
    reason_ar: null,
    at: days(0),
    emailed_at: days(0),
  };
  let standing: typeof STANDING = {
    suspended_at: suspended.at,
    closed_at: null,
    history: [suspended],
  };
  const sent = await useConsole(context, {
    "GET /accounts/suspended/standing": () => ({ body: standing }),
  });
  await page.goto("/accounts/suspended");
  await expect(button(page, "Send the email again")).toBeVisible();
  standing = { suspended_at: null, closed_at: null, history: [reopened, suspended] };
  await button(page, "Send the email again").click();
  await expect(page.getByRole("alert")).toContainText("This changed while the page was open");
  await expect(page.getByRole("heading", { name: /can use Eulen$/ })).toBeFocused();
  await expect(button(page, "Let them back in")).toHaveCount(0);
  expect(changes(sent)).toEqual([]);
});

test("what the API could never take is caught beside its field, and a rejected form is said to have changed nothing", async ({
  page,
  context,
}) => {
  const sent = await useConsole(context, {
    "PUT /institutions/north/admin": {
      status: 422,
      body: { detail: [{ type: "string_pattern_mismatch", loc: ["body", "email"], msg: "" }] },
    },
  });
  await page.goto("/institutions/new");
  await page.getByRole("textbox", { name: "The institution's name" }).fill("North University");
  await page.getByRole("button", { name: "Invoiced through Stripe" }).click();
  const customer = page.getByRole("textbox", { name: "Stripe customer" });
  await customer.fill("North");
  await page.getByRole("button", { name: "Invoiced through Stripe" }).click();
  await expect(customer).toHaveCount(0);
  await reason(page).fill("Agreement N-14.");
  await button(page, "Open it and get the keys").click();
  await expect(customer).toBeFocused();
  await expect(customer).toHaveAttribute("aria-invalid", "true");

  await page.goto("/institutions/north");
  await button(page, "Name someone else").click();
  const email = page.getByRole("textbox", { name: "The email address they sign in with" });
  await email.fill("huda @north.example");
  await reason(page).fill("Agreed by phone.");
  await button(page, "Name them").click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  expect(changes(sent)).toEqual([]);
  await email.fill("huda@north.example");
  await button(page, "Name them").click();
  await expect(page.getByRole("alert")).toContainText(
    "Eulen refused this, and nothing was changed.",
  );
});

test("a price list that did not load says so, and is read again", async ({ page, context }) => {
  let answer: Answer = { status: 503, body: { detail: "No price is configured." } };
  await useConsole(context, { "GET /institutions/quote": () => answer });
  await page.goto("/institutions/new");
  await expect(page.getByText("The price list didn't load.")).toBeVisible();
  answer = { body: { discount: "0.1", negotiable: false, limited_by_cost_ceiling: false } };
  await button(page, "Try again").click();
  await expect(page.getByText("10% off, for this many seats")).toBeFocused();
});

test("a look-up left behind does not follow to the next page, or hold the next look-up up", async ({
  page,
  context,
}) => {
  await useConsole(context);
  await context.route("**/api/accounts?*", () => undefined);
  await page.goto("/accounts");
  await page.getByRole("textbox").fill("sara@students.example");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Looking" })).toBeVisible();
  await page.getByRole("link", { name: "Institutions" }).first().click();
  await page.getByRole("link", { name: "Accounts" }).first().click();
  await expect(button(page, "Look up")).toBeEnabled();
});

test("nobody signed in sees the door alone, and why", async ({ page, context, browserName }) => {
  const errors = await watch(page, browserName);
  let signedIn = false;
  const sent = await useConsole(context, {
    "GET /session": () =>
      signedIn
        ? { body: { email: "nour@staff.example", csrf_token: "token", expires_at: "" } }
        : SIGNED_OUT,
    "GET /institutions": () => (signedIn ? { body: [NORTH] } : SIGNED_OUT),
  });
  for (const [address, says] of [
    ["/institutions", "Who's there?"],
    ["/?sign_in=not_allowed", "That account isn't on the staff list"],
    ["/?sign_in=failed", "Google didn't sign you in"],
  ] as const) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1, name: says })).toBeVisible();
    await expect(page.getByRole("link")).toHaveAttribute("href", "/api/auth/login");
    await expect(page.getByRole("navigation")).toHaveCount(0);
    expect(await wcagViolations(page)).toEqual([]);
    // What the console said is read once and leaves the address.
    expect(new URL(page.url()).search).toBe("");
  }
  // Nothing about anyone was asked for before the console said who is there.
  expect(new Set(sent.map(({ path }) => path))).toEqual(new Set(["/session"]));

  signedIn = true;
  await page.goto("/accounts");
  await shown(page, "Whose account?");
  signedIn = false;
  await page.getByRole("link", { name: "Institutions" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "You were signed out" })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/institutions");
  expect(await page.evaluate(() => window.adminViolations)).toEqual([]);
  expect(errors.filter((error) => !error.includes("401"))).toEqual([]);
});

test("signing out closes the door on whatever was on screen, and leaves nothing of it", async ({
  page,
  context,
}) => {
  const sent = await useConsole(context);
  await page.goto("/accounts/granted");
  await shown(page, /^On Pro, free, until /);
  await button(page, "nour@staff.example").click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Who's there?" })).toBeVisible();
  await expect(page.getByText("Sara Haddad")).toHaveCount(0);
  expect(sent.filter(({ method }) => method === "POST")).toEqual([
    { method: "POST", path: "/auth/logout", body: null, csrf: "token" },
  ]);
});

test("signing out asks first while keys are unsaved, and says when it may not have worked", async ({
  page,
  context,
}) => {
  const sent = await useConsole(context, {
    "PUT /institutions/north/seats": {
      body: { changed: true, institution: NORTH_ADDED, activation_keys: KEYS },
    },
    "POST /auth/logout": NO_ANSWER,
  });
  await addTwoSeats(page);
  await expect(page.getByText(KEYS[0] ?? "")).toBeVisible();
  const signOut = async () => {
    await button(page, "nour@staff.example").click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
  };
  const asks = page.getByRole("alertdialog", { name: "Leave without the keys?" });
  await signOut();
  await asks.getByRole("button", { name: "Stay here" }).click();
  await expect(asks).toHaveCount(0);
  await expect(page.getByText(KEYS[0] ?? "")).toBeVisible();
  expect(sent.filter(({ path }) => path === "/auth/logout")).toEqual([]);
  await signOut();
  await asks.getByRole("button", { name: "Leave them" }).click();
  await expect(page.getByRole("alert")).toContainText("You may still be signed in");
  await expect(page.getByText(KEYS[0] ?? "")).toBeVisible();
});

test("a session that ends while keys are unsaved leaves them on screen until they are given up", async ({
  page,
  context,
}) => {
  let ended = false;
  await useConsole(context, {
    "PUT /institutions/north/seats": {
      body: { changed: true, institution: NORTH_ADDED, activation_keys: KEYS },
    },
    "GET /institutions/north": () => (ended ? SIGNED_OUT : { body: NORTH }),
  });
  await addTwoSeats(page);
  await expect(page.getByText(KEYS[0] ?? "")).toBeVisible();
  ended = true;
  // Coming back to the tab reads the page again.
  await page.clock.install();
  await page.clock.fastForward(11_000);
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  const asks = page.getByRole("alertdialog", { name: "Leave without the keys?" });
  await expect(asks).toBeVisible();
  await expect(page.getByText(KEYS[0] ?? "")).toBeVisible();
  await page.clock.runFor(1000);
  await asks.getByRole("button", { name: "Leave them" }).click();
  await expect(page.getByRole("heading", { name: "You were signed out" })).toBeVisible();
});

test("an address that is not a page's shows one that is, and Back works", async ({
  page,
  context,
}) => {
  await useConsole(context);
  await page.goto("/");
  await expect(page).toHaveURL(/\/accounts$/);
  await page.getByRole("textbox").fill("sara@students.example");
  await page.keyboard.press("Enter");
  await expect(page.getByText("2 accounts have used sara@students.example.")).toBeVisible();
  await page.getByRole("link", { name: "Institutions" }).first().click();
  await page.getByRole("link", { name: /North University/ }).click();
  await expect(page).toHaveURL(/\/institutions\/north$/);
  await expect(page.getByRole("heading", { level: 1, name: "North University" })).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/institutions$/);
  await expect(page.getByRole("heading", { level: 1, name: "Institutions" })).toBeFocused();
  // A page that is written in starts at its first field.
  await page.getByRole("link", { name: "Open an institution" }).click();
  await expect(page.getByRole("textbox", { name: "The institution's name" })).toBeFocused();
});

test("what could not be read is not said to be a change that may have happened", async ({
  page,
  context,
}) => {
  await useConsole(context, {
    "GET /institutions": NO_ANSWER,
    "GET /accounts": NO_ANSWER,
  });
  await page.goto("/institutions");
  await expect(page.getByText("No answer came back. Try again in a moment.")).toBeVisible({
    timeout: 15_000,
  });
  await page.goto("/accounts");
  await page.getByRole("textbox").fill("sara@student.example");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("No answer came back. Try again in a moment.");
});

test("with no console behind it, the page says it did not open, and tries again", async ({
  page,
  request,
}) => {
  const unanswered = await request.get("/api/session");
  expect(unanswered.status()).toBe(502);
  expect(unanswered.headers()["cache-control"]).toBe("no-store");
  await page.goto("/accounts");
  await expect(page.getByRole("heading", { name: "The admin did not open" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("No answer came back. Try again in a moment.")).toBeVisible();
  const again = page.waitForRequest("**/api/session");
  await button(page, "Try again").click();
  await again;
});

test("the page is revalidated and its hashed files kept, every response has the security headers, and nothing is indexed", async ({
  page,
  request,
  context,
}) => {
  await useConsole(context);
  const document = await request.get("/institutions/anything");
  expect(document.status()).toBe(200);
  const headers = document.headers();
  expect(headers["cache-control"]).toBe("no-cache");
  expect(headers["content-security-policy"]).toContain("connect-src 'self';");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).not.toContain("unsafe");
  expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  for (const name of [
    "strict-transport-security",
    "x-content-type-options",
    "permissions-policy",
    "cross-origin-opener-policy",
  ])
    expect(headers[name], name).toBeTruthy();
  expect(headers["server"]).toBeUndefined();

  const assets: string[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.startsWith("/assets/")) assets.push(response.url());
  });
  await page.goto("/accounts");
  await shown(page, "Whose account?");
  expect(assets.length).toBeGreaterThan(0);
  const [first = ""] = assets;
  expect((await request.get(first)).headers()["cache-control"]).toBe(
    "public, max-age=31536000, immutable",
  );
  const missing = await request.get("/assets/missing.js");
  expect(missing.status()).toBe(404);
  expect(missing.headers()["cache-control"]).toBe("no-store");
  for (const name of ["inter-LICENSE", "rubik-LICENSE", "newsreader-LICENSE", "cuelume-NOTICE"])
    expect((await request.get(`/third-party/${name}.txt`)).status(), name).toBe(200);
});
