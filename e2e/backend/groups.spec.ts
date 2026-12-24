/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { isolate } from "../../src/lib/i18n/isolate";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import {
  API,
  apiGet,
  newStudent,
  onPlan,
  providerScript,
  recordApi,
  type Session,
} from "./backend";

/**
 * Study groups against the real eulen-backend (24-study-groups.md): a group made, an invite sent and
 * used, a conversation shared, a message reported and judged, a reader's place, and leaving. Each test
 * makes its own students, so nothing depends on another test's state.
 */

const script = await providerScript();

/**
 * The contexts a test opened, closed when it ends. Each page holds two live streams, and WebKit pools at
 * most six connections per host across the browser over the local API link's HTTP/1.1 (a deployment
 * serves HTTP/2, where streams share one connection): pages left open would starve the next test's.
 */
const opened: BrowserContext[] = [];

test.afterEach(async () => {
  await Promise.all(opened.splice(0).map((context) => context.close()));
});

async function openAs(browser: Browser, session: Session, path: string): Promise<Page> {
  const context = await browser.newContext();
  opened.push(context);
  const page = await context.newPage();
  await guardFirefoxAriaReflection(page, browser.browserType().name());
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
  return page;
}

/**
 * Writes to the API as `session`'s student, outside the page. Every write carries an Idempotency-Key,
 * so one sent again after the server closed an idle kept-alive connection under it (Node's fetch
 * reuses sockets; the API closes idle ones after a few seconds, and the plan changes between requests
 * take longer) is the same write, not a second.
 */
async function apiSend(session: Session, method: string, path: string, body?: unknown) {
  const init = {
    method,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, init);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    response = await fetch(`${API}${path}`, init);
  }
  expect(response.ok, await response.clone().text()).toBe(true);
  return response.status === 204 ? null : ((await response.json()) as unknown);
}

const groupSchema = z.object({ id: z.uuid(), name: z.string() });

/** A group made by `owner` through the API, for a test about something else. */
async function groupOf(owner: Session, name: string) {
  return groupSchema.parse(await apiSend(owner, "POST", "/v1/study-groups", { name }));
}

/** `member` joins `groupId` at `role` through an invite the owner made, all through the API. */
async function joinAs(
  owner: Session,
  member: Session,
  groupId: string,
  role: "contributor" | "reader",
) {
  const { token } = z
    .object({ token: z.string() })
    .parse(await apiSend(owner, "POST", `/v1/study-groups/${groupId}/invites`, { role }));
  await apiSend(member, "POST", "/v1/study-groups/join", { token });
}

test("an owner makes a group and invites someone, who previews the invite, joins, and leaves", async ({
  browser,
}) => {
  const owner = await newStudent();
  const member = await newStudent();
  onPlan(owner, "max");
  onPlan(member, "plus");
  const name = `Cell biology ${randomUUID().slice(0, 8)}`;

  // The owner: Study groups in the rail, New group, the group's page.
  const ownerPage = await openAs(browser, owner, "/");
  await ownerPage.getByRole("link", { name: "Study groups" }).click();
  await expect(ownerPage.getByRole("heading", { level: 1 })).toHaveText("Study groups");
  await expect(ownerPage.getByText("No study groups yet")).toBeVisible();
  await ownerPage.getByRole("button", { name: "New group" }).click();
  await ownerPage.getByRole("textbox", { name: "Group name" }).fill(name);
  await ownerPage.getByRole("button", { name: "Create group" }).click();
  await expect(ownerPage).toHaveURL(/\/groups\/[0-9a-f-]{36}$/);
  await expect(ownerPage.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(ownerPage.getByRole("heading", { name: "Members" })).toBeVisible();
  expect(await wcagViolations(ownerPage)).toEqual([]);

  // An invite: the link is shown once, with its token in the fragment.
  await ownerPage.getByRole("button", { name: "Invite" }).click();
  await ownerPage.getByRole("radio", { name: "Can read" }).check();
  await ownerPage.getByRole("radio", { name: "Can write" }).check();
  await ownerPage.getByRole("button", { name: "Create link" }).click();
  const field = ownerPage.getByRole("textbox", { name: "Invite link" });
  await expect(field).toHaveValue(/\/join#/);
  const link = await field.inputValue();
  expect(new URL(link).search).toBe("");
  await ownerPage.keyboard.press("Escape");
  await expect(ownerPage.getByRole("heading", { name: "Open invites" })).toBeVisible();
  await expect(ownerPage.getByText("Can write", { exact: true }).first()).toBeVisible();

  // The member opens the link: the invite is previewed before it is used.
  const memberPage = await openAs(browser, member, new URL(link).pathname + new URL(link).hash);
  await expect(memberPage).toHaveURL(/\/groups\/join$/);
  await expect(memberPage.getByRole("heading", { name: `Join ${name}?` })).toBeVisible();
  await expect(memberPage.getByText("1 member", { exact: true })).toBeVisible();
  expect(await wcagViolations(memberPage)).toEqual([]);
  await memberPage.getByRole("button", { name: "Join group" }).click();
  await expect(memberPage).toHaveURL(/\/groups\/[0-9a-f-]{36}$/);
  await expect(memberPage.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(
    memberPage.locator(".eulen-toast", { hasText: `You joined ${isolate(name)}.` }),
  ).toBeVisible();

  // The invite was used: opened again by the member, it says they're in and opens the group; the
  // owner's list no longer holds it. (Another student holding it is refused; the next test.)
  await memberPage.goto(new URL(link).pathname + new URL(link).hash);
  await expect(
    memberPage.getByRole("heading", { name: `You're already in ${name}` }),
  ).toBeVisible();
  await memberPage.getByRole("button", { name: "Open group" }).click();
  await expect(memberPage).toHaveURL(/\/groups\/[0-9a-f-]{36}$/);
  await ownerPage.reload();
  await expect(ownerPage.getByRole("heading", { name: "Open invites" })).toHaveCount(0);
  await expect(ownerPage.getByRole("listitem").filter({ hasText: "Can write" })).toHaveCount(1);

  // The member leaves, confirmed; the backend no longer lists the group for them.
  await memberPage.getByRole("button", { name: /^More options for / }).click();
  await memberPage.getByRole("menuitem", { name: "Leave group" }).click();
  await memberPage.getByRole("alertdialog").getByRole("button", { name: "Leave group" }).click();
  await expect(memberPage).toHaveURL(/\/groups$/);
  await expect(memberPage.getByRole("heading", { level: 1 })).toBeFocused();
  const left = z.array(groupSchema).parse(await apiGet(member, "/v1/study-groups"));
  expect(left.map((group) => group.name)).not.toContain(name);
});

test("an owner renames the group, revokes an invite and turns on steering", async ({ browser }) => {
  const owner = await newStudent();
  onPlan(owner, "max");
  const group = await groupOf(owner, `Thermo ${randomUUID().slice(0, 8)}`);
  await apiSend(owner, "POST", `/v1/study-groups/${group.id}/invites`, { role: "reader" });

  const page = await openAs(browser, owner, `/groups/${group.id}`);
  const renamed = `Thermodynamics ${randomUUID().slice(0, 8)}`;
  await page.getByRole("button", { name: /^More options for / }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Group name" }).fill(renamed);
  await page.getByRole("textbox", { name: "Group name" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(renamed);

  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.locator(".eulen-toast", { hasText: "Invite revoked" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Open invites" })).toHaveCount(0);

  const steer = page.getByRole("switch", { name: /Members can stop or redirect/ });
  await expect(steer).not.toBeChecked();
  await steer.click();
  await expect(steer).toBeChecked();

  const stored = z
    .array(groupSchema.extend({ members_may_steer_others: z.boolean() }))
    .parse(await apiGet(owner, "/v1/study-groups"));
  expect(stored).toEqual([
    expect.objectContaining({ name: renamed, members_may_steer_others: true }),
  ]);
  expect(
    z.array(z.unknown()).parse(await apiGet(owner, `/v1/study-groups/${group.id}/invites`)),
  ).toHaveLength(0);
});

test("an invite that no longer works, and one held by a plan that doesn't join", async ({
  browser,
}) => {
  const owner = await newStudent();
  const idle = await newStudent();
  onPlan(owner, "max");
  const group = await groupOf(owner, `Organic ${randomUUID().slice(0, 8)}`);
  const { token } = z.object({ token: z.string() }).parse(
    await apiSend(owner, "POST", `/v1/study-groups/${group.id}/invites`, {
      role: "contributor",
    }),
  );

  const page = await openAs(browser, idle, `/join#${encodeURIComponent(token)}`);
  await expect(page.getByRole("heading", { name: `Join ${group.name}?` })).toBeVisible();
  await expect(page.getByText("Joining a study group needs Plus, Pro or Max.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Join group" })).toHaveCount(0);

  await page.goto(`/join#not-a-real-invite-${randomUUID()}`);
  await expect(
    page.getByRole("heading", { name: "This invite doesn't work anymore" }),
  ).toBeVisible();
  await page.goto("/groups/join");
  await expect(page.getByRole("heading", { name: "There's no invite to open" })).toBeVisible();
});

test("a member shares a card set, a reader studies a copy, and sharing stops", async ({
  browser,
}) => {
  const owner = await newStudent();
  const writer = await newStudent();
  const reader = await newStudent();
  onPlan(owner, "max");
  onPlan(writer, "plus");
  onPlan(reader, "plus");
  const group = await groupOf(owner, `Anatomy ${randomUUID().slice(0, 8)}`);
  await joinAs(owner, writer, group.id, "contributor");
  await joinAs(owner, reader, group.id, "reader");
  const title = `Bones ${randomUUID().slice(0, 8)}`;
  await apiSend(writer, "POST", "/v1/card-sets", {
    title,
    kind: "flashcards",
    cards: [{ kind: "flashcard", prompt: "Longest bone?", answer: "The femur" }],
  });

  // Shared from the set's own menu.
  const writerPage = await openAs(browser, writer, "/cards");
  await writerPage.getByRole("button", { name: /^More for / }).click();
  await writerPage.getByRole("menuitem", { name: "Share with a group" }).click();
  const share = writerPage.getByRole("dialog", { name: "Share this set" });
  await share.getByRole("switch", { name: group.name }).click();
  await expect(share.getByRole("switch", { name: group.name })).toBeChecked();
  expect(await wcagViolations(writerPage)).toEqual([]);
  const shared = z.object({ card_sets: z.array(z.object({ title: z.string() })) });
  const path = `/v1/study-groups/${group.id}/card-sets`;
  await expect
    .poll(async () => shared.parse(await apiGet(reader, path)).card_sets.map((set) => set.title))
    .toEqual([title]);

  // A reader looks through the cards and takes a copy: a set of their own.
  const readerPage = await openAs(browser, reader, `/groups/${group.id}`);
  const cards = readerPage.getByRole("region", { name: "Shared cards" });
  await cards.getByRole("button", { name: title, exact: true }).click();
  const dialog = readerPage.getByRole("dialog", { name: title });
  await expect(dialog.getByText("Longest bone?")).toBeVisible();
  expect(await wcagViolations(readerPage)).toEqual([]);
  await dialog.getByRole("button", { name: /^Add to my cards/ }).click();
  await expect(readerPage).toHaveURL(/\/cards\/[0-9a-f-]{36}$/);
  await expect(readerPage.getByRole("heading", { name: title })).toBeVisible();
  await expect(readerPage.getByText("The femur")).toBeVisible();

  // The owner stops sharing it; the copy stays.
  const ownerPage = await openAs(browser, owner, `/groups/${group.id}`);
  await ownerPage.getByRole("button", { name: /^Stop sharing/ }).click();
  await ownerPage.getByRole("alertdialog").getByRole("button", { name: "Stop sharing" }).click();
  await expect(ownerPage.getByText(/^Nothing shared yet\. Share a set/)).toBeVisible();
  await readerPage.reload();
  await expect(readerPage.getByText("The femur")).toBeVisible();
});

test("a creator shares a conversation; a member reports a message; the owner judges it; a reader reads", async ({
  browser,
}) => {
  test.skip(script === null, "needs the scripted provider of e2e/backend-stack");
  const owner = await newStudent();
  const writer = await newStudent();
  const reader = await newStudent();
  onPlan(owner, "max");
  onPlan(writer, "plus");
  onPlan(reader, "plus");
  const group = await groupOf(owner, `Genetics ${randomUUID().slice(0, 8)}`);
  await joinAs(owner, writer, group.id, "contributor");
  await joinAs(owner, reader, group.id, "reader");

  // The writer starts a conversation and shares it from its menu.
  const writerPage = await openAs(browser, writer, "/");
  const words = `Who has the lab notes? (${randomUUID().slice(0, 8)})`;
  await writerPage.getByRole("textbox", { name: "Message" }).fill(words);
  await writerPage.getByRole("textbox", { name: "Message" }).press("Enter");
  await expect(writerPage).toHaveURL(/\/chat\/[0-9a-f-]{36}/);
  const threadId = /\/chat\/([0-9a-f-]{36})/.exec(writerPage.url())?.[1] ?? "";
  await expect(
    writerPage.locator(".eulen-thread-header").getByRole("button", { name: /^More options for / }),
  ).toBeVisible();
  await writerPage
    .locator(".eulen-thread-header")
    .getByRole("button", { name: /^More options for / })
    .click();
  await writerPage.getByRole("menuitem", { name: "Share with a group" }).click();
  await writerPage.getByRole("radio", { name: group.name }).check();
  const sent = recordApi(writerPage);
  await writerPage.getByRole("button", { name: "Share", exact: true }).click();
  // The modal closes once the backend has answered.
  await expect(writerPage.getByRole("dialog")).toHaveCount(0);
  expect(sent.map((request) => `${request.method} ${request.path}`)).toContain(
    `PUT /v1/study-groups/${group.id}/threads/${threadId}`,
  );
  // Shared, as the backend has it; the header then names the group's members.
  await expect
    .poll(
      async () =>
        z
          .object({ thread: z.object({ study_group_id: z.uuid().nullable() }) })
          .parse(await apiGet(writer, `/v1/threads/${threadId}`)).thread.study_group_id,
    )
    .toBe(group.id);
  await expect(writerPage.getByRole("group", { name: `${group.name} members` })).toBeVisible();

  // The group's page lists it; the reader opens it and finds a note where the composer would be.
  const readerPage = await openAs(browser, reader, `/groups/${group.id}`);
  await expect(readerPage.getByRole("heading", { name: "Shared conversations" })).toBeVisible();
  await readerPage.goto(`/chat/${threadId}`);
  await expect(readerPage.getByText(words)).toBeVisible();
  await expect(
    readerPage.getByText(
      "You can read this conversation. Only members who can write can add to it.",
    ),
  ).toBeVisible();
  await expect(readerPage.getByRole("textbox", { name: "Message" })).toHaveCount(0);

  // The pages done with close before the third opens (the connection pool, at `opened`).
  await writerPage.context().close();
  await readerPage.context().close();

  // The owner reports the writer's message; the report shows its words, and is kept.
  const ownerPage = await openAs(browser, owner, `/chat/${threadId}`);
  await ownerPage.getByRole("button", { name: "Report to the group's owner" }).click();
  await ownerPage
    .getByRole("textbox", { name: "Anything the owner should know (optional)" })
    .fill("Checking the report flow");
  await ownerPage.getByRole("button", { name: "Send report" }).click();
  await expect(
    ownerPage.locator(".eulen-toast", { hasText: "Report sent to the group's owner." }),
  ).toBeVisible();
  await ownerPage.goto(`/groups/${group.id}`);
  await expect(ownerPage.getByRole("heading", { name: "Reports" })).toBeVisible();
  await expect(ownerPage.locator("blockquote", { hasText: words })).toBeVisible();
  await expect(ownerPage.getByText("Note: Checking the report flow")).toBeVisible();
  expect(await wcagViolations(ownerPage)).toEqual([]);
  await ownerPage.getByRole("button", { name: "Keep them" }).click();
  await expect(ownerPage.getByText("Closed: you kept the member.")).toBeVisible();

  // The owner stops sharing it: the thread is private to the writer again.
  await ownerPage.goto(`/chat/${threadId}`);
  await ownerPage
    .locator(".eulen-thread-header")
    .getByRole("button", { name: /^More options for / })
    .click();
  await ownerPage.getByRole("menuitem", { name: "Stop sharing" }).click();
  await ownerPage.getByRole("alertdialog").getByRole("button", { name: "Stop sharing" }).click();
  await expect(ownerPage.locator(".eulen-toast", { hasText: "No longer shared." })).toBeVisible();
  const thread = z
    .object({ thread: z.object({ study_group_id: z.uuid().nullable() }) })
    .parse(await apiGet(writer, `/v1/threads/${threadId}`));
  expect(thread.thread.study_group_id).toBeNull();
});

test("the group pages in Arabic, right to left", async ({ browser }) => {
  const owner = await newStudent();
  onPlan(owner, "max");
  await apiSend(owner, "PATCH", "/v1/me/preferences", { preferred_language: "ar" });
  const group = await groupOf(owner, `الكيمياء ${randomUUID().slice(0, 8)}`);
  const page = await openAs(browser, owner, `/groups/${group.id}`);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(group.name);
  await expect(page.getByRole("heading", { name: "الأعضاء" })).toBeVisible();
  await expect(page.getByRole("button", { name: "دعوة" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
});
