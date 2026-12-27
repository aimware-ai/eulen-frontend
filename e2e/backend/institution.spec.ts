/// <reference lib="dom" />
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { mailedLink, newAddress } from "../app/stack";
import { readFile } from "node:fs/promises";
import {
  apiGet,
  newStudent,
  providerScript,
  recordApi,
  type Session,
  storedExports,
} from "./backend";
import {
  designateAdmin,
  lapseInstitution,
  provisionInstitution,
  redeem,
  renewInstitution,
  storedPlan,
} from "./billing";

/**
 * Institutions against a real eulen-backend (36-institution.md §12): institutions provisioned and their
 * admins designated through the backend's own signed operator surface, keys redeemed through its API,
 * and what the app shows checked against what the backend stores and reports.
 */

const WEB = "http://127.0.0.1:4180";

/** Opens the app signed in as `session`, at `path`. */
async function openApp(page: Page, session: Session, path = "/"): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

const usageSchema = z.object({
  seats: z.array(z.object({ email: z.string(), actions: z.number(), credits_spent: z.string() })),
  total_actions: z.number(),
  total_credits_spent: z.string(),
});

test("the admin finds Institution in the rail and reads the plan, the seats and who holds them", async ({
  page,
}) => {
  const admin = await newStudent();
  const institution = await provisionInstitution("pro", 3);
  await designateAdmin(institution.id, admin.email);
  const lina = await newStudent();
  await redeem(lina, institution.keys[0] ?? "");

  await openApp(page, admin);
  const entry = page.getByRole("link", { name: "Institution", exact: true });
  await entry.click();
  await expect(page).toHaveURL(`${WEB}/institution`);
  await expect(entry).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 2, name: institution.name })).toBeVisible();
  await expect(page.getByText(/^Pro for 3 seats, paid through /)).toBeVisible();
  await expect(
    page.getByText("You can see each student’s email address", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("1 of 3 activated")).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Giving out keys" })).toBeVisible();
  await expect(page.getByText(`${WEB}/key#KEY`)).toBeVisible();

  const table = page.getByRole("table", { name: "Students on a seat" });
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByText(lina.email)).toBeVisible();

  // What the page shows is what the backend reports, totals included.
  const usage = usageSchema.parse(await apiGet(admin, "/v1/institution/usage"));
  expect(usage.seats.map((seat) => seat.email)).toEqual([lina.email]);
  // A figure is drawn as rolling digits; its exact value is the words a screen reader is given.
  const totals = page.locator(".eulen-facts[data-layout='figures']");
  await expect(totals.locator("dd .eulen-visually-hidden").first()).toHaveText(
    String(usage.total_actions),
  );

  // A second student takes a seat: the page shows it once read again.
  const omar = await newStudent();
  await redeem(omar, institution.keys[1] ?? "");
  await page.reload();
  await expect(page.getByText("2 of 3 activated")).toBeVisible();
  await page.getByRole("searchbox").fill(omar.email.slice(0, 16));
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByText(omar.email)).toBeVisible();
});

test("a student never sees the entry, and the address says what it is for without asking", async ({
  page,
}) => {
  const student = await newStudent();
  const requests = recordApi(page);
  await openApp(page, student);
  await expect(page.getByRole("link", { name: "Library" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Institution" })).toHaveCount(0);
  await page.goto("/institution");
  await expect(
    page.getByRole("heading", { name: "This page is for an institution’s administrator" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Use a key" })).toHaveAttribute("href", "/activate");
  expect(requests.filter((request) => request.path.startsWith("/v1/institution/"))).toEqual([]);
});

test("a lapse and a renewal show on the admin's page as the backend has them", async ({ page }) => {
  const admin = await newStudent();
  const institution = await provisionInstitution("plus", 2);
  await designateAdmin(institution.id, admin.email);
  await lapseInstitution(institution.id);
  await openApp(page, admin, "/institution");
  await expect(
    page.getByText(/^Your institution’s plan is on hold until it’s renewed\./),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Giving out keys" })).toHaveCount(0);

  await renewInstitution(institution.id, new Date(Date.now() + 400 * 24 * 60 * 60 * 1000));
  await page.reload();
  await expect(page.getByText("0 of 2 activated")).toBeVisible();
  await expect(page.getByText(/on hold/)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Giving out keys" })).toBeVisible();
});

test("a key link opens /activate filled in, without the key in the address; one press activates", async ({
  page,
}) => {
  const institution = await provisionInstitution("pro", 1);
  const student = await newStudent();
  const key = institution.keys[0] ?? "";
  await openApp(page, student, `/key#${key.toLowerCase()}`);
  await expect(page).toHaveURL(`${WEB}/activate`);
  const field = page.getByRole("textbox", { name: "Activation key" });
  await expect(field).toHaveValue(key);
  await page.getByRole("button", { name: "Activate" }).click();
  await expect(page.getByRole("heading", { name: "You’re on Pro" })).toBeFocused();
  await expect(
    page.getByText(`Through ${institution.name}, paid through`, { exact: false }),
  ).toBeVisible();
  expect(await storedPlan(student)).toMatchObject({
    tier: "pro",
    status: "institutional",
    account: expect.objectContaining({ payer: "institution", institution_name: institution.name }),
  });
  // Used: nothing waits in this browser.
  expect(await page.evaluate(() => window.localStorage.getItem("eulen.activation-key"))).toBeNull();
});

test("a used key is refused in the backend's words, and the key stays in the field", async ({
  page,
}) => {
  const institution = await provisionInstitution("plus", 1);
  const key = institution.keys[0] ?? "";
  await redeem(await newStudent(), key);
  const student = await newStudent();
  await openApp(page, student, `/key#${key}`);
  const refused = page.waitForResponse((response) =>
    response.url().endsWith("/v1/billing/redeem-key"),
  );
  await page.getByRole("button", { name: "Activate" }).click();
  const body = z
    .object({ error: z.object({ code: z.string(), message: z.string() }) })
    .parse(await (await refused).json());
  expect(body.error.code).toBe("activation_key_invalid");
  await expect(page.getByText(body.error.message)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Activation key" })).toHaveValue(key);
  expect(await storedPlan(student)).toMatchObject({ status: "active", tier: "idle" });
});

test("a key typed at sign-up waits through the email confirmation and is offered once, then used", async ({
  page,
}) => {
  const institution = await provisionInstitution("plus", 1);
  const key = institution.keys[0] ?? "";
  const email = newAddress();
  await page.goto("/sign-up");
  await page.getByRole("button", { name: "Have an activation key?" }).click();
  await page.getByRole("textbox", { name: "Activation key" }).fill(key.replaceAll("-", " "));
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a long and private passphrase");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your email");
  await expect(
    page.getByText("Open the link on this device and your key will be waiting.", {
      exact: false,
    }),
  ).toBeVisible();

  // The sign-in server's link names the stack's own site; it is followed to this test page's origin,
  // in the same browser, as a student opening it on this device would land.
  const link = new URL(await mailedLink(email, "Confirm"));
  link.searchParams.set("redirect_to", "http://localhost:8080/verify?flow=signup");
  const verified = await fetch(link, { redirect: "manual" });
  const landing = new URL(verified.headers.get("location") ?? "");
  await page.goto(`${WEB}${landing.pathname}${landing.search}${landing.hash}`);

  // The first signed-in screen is /activate, with the key filled in, once: behind the texts, which a
  // new account accepts first (55-consent.md), and setup (47-setup.md), here as a researcher, the
  // shortest way through.
  await expect(page).toHaveURL(new RegExp(`^${WEB}/activate(?:[?]next=.*)?$`), { timeout: 30_000 });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Before we start", { timeout: 30_000 });
  for (const box of await page.getByRole("checkbox").all()) await box.click();
  await page.getByRole("button", { name: "Agree and continue", exact: true }).click();
  await expect(title).toHaveText("Where do you study or work?");
  await page.getByRole("radio", { name: "Jordan" }).check();
  for (let step = 0; step < 3; step += 1) {
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await page.getByRole("radio", { name: "Researcher" }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Skip and finish", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Activation key" })).toHaveValue(key);
  // Offered once: the workspace opens on its own new chat, and the app has settled there before the
  // next address is opened.
  await page.goto("/");
  await expect(page).toHaveURL(`${WEB}/`);
  await expect(page.getByRole("heading", { name: "New chat", level: 1 })).toBeVisible();
  await page.goto("/activate");
  await page.getByRole("button", { name: "Activate" }).click();
  await expect(page.getByRole("heading", { name: "You’re on Plus" })).toBeVisible();
});

test("a key waiting for this account also fills in Plan and usage's form", async ({ page }) => {
  const institution = await provisionInstitution("plus", 1);
  const student = await newStudent();
  const key = institution.keys[0] ?? "";
  await openApp(page, student, `/key#${key}`);
  await expect(page).toHaveURL(`${WEB}/activate`);
  // Offered once /activate shows it: from then on the guard leaves other pages alone.
  await expect(page.getByRole("textbox", { name: "Activation key" })).toHaveValue(key);
  await page.goto("/plan");
  await expect(page).toHaveURL(`${WEB}/plan`);
  await expect(page.getByRole("textbox", { name: "Activation key" })).toHaveValue(key);
  await page.getByRole("button", { name: "Activate" }).click();
  await expect(
    page.getByRole("dialog", { name: new RegExp(`^You’re on Plus through .${institution.name}`) }),
  ).toBeVisible();
  expect(await storedPlan(student)).toMatchObject({ tier: "plus", status: "institutional" });
});

const script = await providerScript();

test("the admin exports the students as the backend's file, and the backend records the export", async ({
  page,
  browser,
}) => {
  test.skip(script === null, "needs the scripted provider of e2e/backend-stack for a seat's use");
  const admin = await newStudent();
  const institution = await provisionInstitution("pro", 2);
  await designateAdmin(institution.id, admin.email);
  const lina = await newStudent();
  await redeem(lina, institution.keys[0] ?? "");

  // Lina uses her seat once, through the app: a settled charge the seat paid for.
  const linaContext = await browser.newContext();
  const linaPage = await linaContext.newPage();
  await openApp(linaPage, lina);
  const composer = linaPage.getByRole("textbox", { name: "Message" });
  await composer.fill("What is a seat?");
  await composer.press("Enter");
  await expect(
    linaPage.getByText((script?.tokens.at(-1) ?? "").trim(), { exact: false }),
  ).toBeVisible({ timeout: 30_000 });
  await linaContext.close();
  await expect
    .poll(
      async () => usageSchema.parse(await apiGet(admin, "/v1/institution/usage")).total_actions,
      {
        timeout: 30_000,
      },
    )
    .toBeGreaterThan(0);
  const usage = usageSchema.parse(await apiGet(admin, "/v1/institution/usage"));

  await openApp(page, admin, "/institution");
  const table = page.getByRole("table", { name: "Students on a seat" });
  await expect(table.getByText(lina.email)).toBeVisible();
  expect(await storedExports(institution.id)).toEqual([]);

  const requests = recordApi(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export students" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^eulen-students-\d{4}-\d{2}-\d{2}\.csv$/);
  await expect(page.locator(".eulen-toast", { hasText: "Student list exported" })).toBeVisible();

  // Fetched with the bearer token: no credential in any address the page asked for.
  const asked = requests.filter((request) =>
    request.path.startsWith("/v1/institution/usage/export"),
  );
  expect(asked).toHaveLength(1);
  expect(asked[0]?.path).toBe("/v1/institution/usage/export");

  // The file is the page's rows, with the backend's own figures: UTF-8 with a BOM, an ISO date.
  const bytes = await readFile((await file.path()) ?? "");
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const lines = bytes
    .toString("utf8")
    .slice(1)
    .split("\r\n")
    .filter((line) => line !== "");
  expect(lines[0]).toBe("Email,Activated (UTC),Actions,Credits used");
  expect(lines).toHaveLength(2);
  const [email, activated, actions, credits] = (lines[1] ?? "").split(",");
  expect(email).toBe(lina.email);
  expect(activated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(Number(actions)).toBe(usage.seats[0]?.actions);
  expect(Number(credits)).toBe(Number(usage.seats[0]?.credits_spent));

  // Recorded once: which admin, and how many rows.
  const recorded = await storedExports(institution.id);
  expect(recorded).toHaveLength(1);
  expect(recorded[0]).toMatchObject({ admin_user_id: admin.accountId, row_count: 1 });
});

test("the admin's page names the support address as a mail link, and a student refused a key is not given it", async ({
  page,
}) => {
  const admin = await newStudent();
  const institution = await provisionInstitution("plus", 2);
  await designateAdmin(institution.id, admin.email);
  await openApp(page, admin, "/institution");
  await expect(page.getByRole("heading", { name: "Giving out keys" })).toBeVisible();
  const links = page.getByRole("link", { name: "institutions@eulen.ai" });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("href", "mailto:institutions@eulen.ai");
    await expect(link).toHaveAttribute("dir", "ltr");
  }
  await expect(page.getByText(/the person at Eulen/)).toHaveCount(0);

  const student = await newStudent();
  const studentPage = await page.context().browser()!.newPage();
  await openApp(studentPage, student, "/activate");
  await studentPage
    .getByRole("textbox", { name: "Activation key" })
    .fill("AAAAA-BBBBB-CCCCC-DDDDD-EEEEE-FFFFF");
  await studentPage.getByRole("button", { name: "Activate" }).click();
  await expect(studentPage.getByText(/Check it with whoever gave it to you/)).toBeVisible();
  await expect(studentPage.getByText("institutions@eulen.ai")).toHaveCount(0);
  await studentPage.close();
});
