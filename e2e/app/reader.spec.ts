/// <reference lib="dom" />
import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { type ApiAnswer, confirmedAccount, signIn, useApi, WEB } from "./stack";

/**
 * The reader (34-reader-architecture.md, 35-reader.md) through the real app, its router and the production
 * image's content policy: a Library PDF read from its item page, its bytes from the storage origin, the
 * page followed in the address and kept across a reload, a citation's passage from a link, every state
 * before a file shows, Arabic, and no policy violation. The API answers from `useApi`; the storage is a
 * stand-in at the app's storage origin serving the test files (e2e/fixtures/reader).
 */

const STORAGE = "http://127.0.0.1:7070";
const fixture = (name: string) => readFileSync(`e2e/fixtures/reader/${name}`);

let counter = 0;
const uuid = () => `5d1c2b3a-4b1a-4c39-9a51-${String(++counter).padStart(12, "0")}`;

function upload(overrides: Record<string, unknown> = {}) {
  const id = uuid();
  return {
    id,
    kind: "upload",
    title: "Lecture 4 – Thermodynamics.pdf",
    tags: [],
    note: null,
    ingest_status: "ready",
    error_reason: null,
    bookmarked_document_id: null,
    created_at: "2026-12-03T10:00:00Z",
    mime: "application/pdf",
    bytes: 52_839,
    page_count: 6,
    passage: null,
    reference: null,
    has_references: false,
    url: `${STORAGE}/library/${id}?X-Amz-Signature=test`,
    ...overrides,
  };
}

const CAPABILITIES = {
  max_tags: 20,
  max_tag_length: 100,
  max_note_length: 1000,
  max_title_length: 200,
  max_query_length: 200,
  endnote: { max_bytes: 20_000_000, extensions: [".ris", ".bib", ".xml"] },
  storage: { allowance_bytes: 5_000_000_000, used_bytes: 1_200_000_000 },
};

function answersFor(items: ReturnType<typeof upload>[]): Record<string, ApiAnswer> {
  return {
    "GET /v1/capabilities/library": { body: CAPABILITIES },
    "GET /v1/library/items": { body: items },
    "GET /v1/library/tags": { body: { tags: [] } },
    ...Object.fromEntries(
      items.map((item) => [`GET /v1/library/items/${item.id}`, { body: item }]),
    ),
  };
}

/** The storage stand-in: each file's bytes at its read address, readable from the app's origin. */
async function useStorage(context: BrowserContext, files: Record<string, Buffer>) {
  await context.route(`${STORAGE}/**`, async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    const body = files[id];
    await route.fulfill({
      status: body === undefined ? 403 : 200,
      headers: {
        "Access-Control-Allow-Origin": WEB,
        "Content-Type": "application/pdf",
      },
      ...(body === undefined ? {} : { body }),
    });
  });
}

declare global {
  interface Window {
    readerViolations: string[];
  }
}

async function watchPolicy(page: Page) {
  await page.addInitScript(() => {
    window.readerViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.readerViolations.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
}

const pageField = (page: Page) => page.getByRole("textbox", { name: /Page number|رقم الصفحة/ });

// The viewer is a further chunk and PDF.js a worker: slower engines need longer.
test.beforeEach(({ browserName }) => {
  if (browserName !== "chromium") test.setTimeout(test.info().timeout * 2);
});

test("a Library PDF is read from its page, follows the page in the address, and opens there again", async ({
  page,
  context,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const file = upload();
  await useApi(context, {}, answersFor([file]));
  await useStorage(context, { [file.id]: fixture("lecture.pdf") });
  await watchPolicy(page);
  await signIn(page, await confirmedAccount());

  await page.goto(`/library/${file.id}`);
  await page.getByRole("link", { name: "Read" }).click();
  await expect(page).toHaveURL(`${WEB}/read/library/${file.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Library");
  await expect(page.getByRole("heading", { level: 2, name: file.title })).toBeVisible();
  await expect(pageField(page)).toHaveValue("1", { timeout: 30_000 });
  await expect(page.getByText("of 6")).toBeVisible();
  await expect(
    page.locator(".textLayer span").filter({ hasText: "Thermodynamics" }).first(),
  ).toBeAttached({
    timeout: 15_000,
  });

  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(`${WEB}/read/library/${file.id}?page=3`, { timeout: 10_000 });
  await page.reload();
  await expect(pageField(page)).toHaveValue("3", { timeout: 30_000 });

  // Back from the address it was opened at leaves the reader for the item's page.
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(`${WEB}/library/${file.id}`);
  expect(await page.evaluate(() => window.readerViolations)).toEqual([]);
});

test("a citation's passage is shown from a link, when the backend says it quotes this file", async ({
  page,
  context,
}) => {
  const file = upload();
  const citation = uuid();
  await useApi(
    context,
    {},
    {
      ...answersFor([file]),
      [`GET /v1/citations/${citation}/source`]: {
        body: {
          kind: "library_item",
          id: file.id,
          mime: "application/pdf",
          page: 3,
          bbox: { top: 0.1, left: 0.1, width: 0.8, height: 0.1 },
          quote:
            "The efficiency of a Carnot engine depends only on the temperatures of its two reservoirs.",
          char_start: 0,
          char_end: 87,
        },
      },
    },
  );
  await useStorage(context, { [file.id]: fixture("lecture.pdf") });
  await watchPolicy(page);
  await signIn(page, await confirmedAccount());

  await page.goto(`/read/library/${file.id}?citation=${citation}`);
  await expect(page.locator(".eulen-reader-passage").first()).toBeVisible({ timeout: 30_000 });
  await expect(pageField(page)).toHaveValue("3");
  await expect(
    page.getByRole("status").filter({ hasText: "highlighted on page 3" }),
  ).toBeAttached();
  expect(await page.evaluate(() => window.readerViolations)).toEqual([]);
});

test("says what stands before a file: still being read, not a PDF, not in the Library, damaged", async ({
  page,
  context,
}) => {
  const reading = upload({ ingest_status: "processing", url: null });
  const word = upload({
    title: "Essay.docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const damaged = upload({ title: "Broken.pdf" });
  const missing = uuid();
  let reads = 0;
  await useApi(
    context,
    {},
    {
      ...answersFor([word, damaged]),
      [`GET /v1/library/items/${reading.id}`]: () => {
        reads += 1;
        return {
          body:
            reads > 2
              ? { ...reading, ingest_status: "ready", url: `${STORAGE}/library/${reading.id}` }
              : reading,
        };
      },
      [`GET /v1/library/items/${missing}`]: {
        status: 404,
        body: { error: { code: "not_found", message: "Not found" } },
      },
    },
  );
  await useStorage(context, {
    [reading.id]: fixture("lecture.pdf"),
    [damaged.id]: fixture("damaged.pdf"),
  });
  await signIn(page, await confirmedAccount());

  await page.goto(`/read/library/${reading.id}`);
  await expect(page.getByText("Eulen is still reading this file")).toBeVisible();
  await expect(pageField(page)).toHaveValue("1", { timeout: 30_000 });

  await page.goto(`/read/library/${word.id}`);
  await expect(page.getByRole("heading", { name: "This file can’t be shown here" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in a new tab" })).toHaveAttribute(
    "href",
    word.url,
  );

  await page.goto(`/read/library/${missing}`);
  await expect(
    page.getByRole("heading", { name: "This file isn’t in your Library" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to Library" }).click();
  await expect(page).toHaveURL(`${WEB}/library`);
  // The Library has opened before the next address is typed (WebKit interrupts a load otherwise).
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Library");

  await page.goto(`/read/library/${damaged.id}`);
  await expect(page.getByRole("heading", { name: "This file can’t be opened" })).toBeVisible({
    timeout: 30_000,
  });
});

test("in Arabic: the reader mirrors its controls, not the page, in Arabic digits, with no violation", async ({
  page,
  context,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  const file = upload({ title: "المحاضرة الرابعة.pdf", page_count: 3 });
  await useApi(context, {}, answersFor([file]));
  await useStorage(context, { [file.id]: fixture("arabic.pdf") });
  await signIn(page, await confirmedAccount());
  await page.goto("/settings");
  await page.getByRole("radio", { name: "العربية" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", /^ar/);

  await page.goto(`/read/library/${file.id}`);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(pageField(page)).toHaveValue("١", { timeout: 30_000 });
  await expect(page.getByText("من ٣")).toBeVisible();
  expect(await page.locator(".eulen-reader-pages").getAttribute("dir")).toBe("ltr");
  expect(await wcagViolations(page)).toEqual([]);
});

test("saving a selected passage: saved, already there, or not in the file's own text", async ({
  page,
  context,
}) => {
  const file = upload();
  let saves = 0;
  await useApi(
    context,
    {},
    {
      ...answersFor([file]),
      "POST /v1/library/items/passage": () => {
        saves += 1;
        if (saves === 3) {
          return {
            status: 422,
            body: { error: { code: "passage_not_in_file", message: "Not in the file" } },
          };
        }
        return {
          status: saves === 1 ? 201 : 200,
          body: {
            ...upload({
              kind: "pinned_passage",
              mime: null,
              bytes: null,
              page_count: null,
              ingest_status: null,
              url: null,
              passage: {
                text: "2. Heat engines",
                page: 3,
                source_title: file.title,
                source_file: { kind: "library_item", id: file.id },
              },
            }),
            existing: saves === 2,
          },
        };
      },
    },
  );
  await useStorage(context, { [file.id]: fixture("lecture.pdf") });
  await signIn(page, await confirmedAccount());
  await page.goto(`/read/library/${file.id}?page=3`);
  const heading = page.locator(".textLayer span").filter({ hasText: "Heat engines" }).first();
  await expect(heading).toBeAttached({ timeout: 30_000 });

  await heading.selectText();
  await page.getByRole("button", { name: "Save to Library" }).click();
  await expect(page.getByRole("heading", { name: "Saved to Library" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

  // Another selection starts unsaved.
  await page.getByRole("button", { name: "Clear selection" }).click();
  await page.locator(".textLayer span").filter({ hasText: "reservoir" }).first().selectText();
  await page.getByRole("button", { name: "Save to Library" }).click();
  await expect(page.getByRole("heading", { name: "Already in your Library" })).toBeVisible();

  await page.getByRole("button", { name: "Clear selection" }).click();
  await page.locator(".textLayer span").filter({ hasText: "No engine" }).first().selectText();
  await page.getByRole("button", { name: "Save to Library" }).click();
  // A failure is announced at once (an alert), with what happened and what to do.
  await expect(
    page.getByRole("alert").filter({ hasText: "Couldn’t save this passage" }),
  ).toContainText("Try selecting fewer words.");
});

test("a server that cannot answer leaves this device's place, and never overwrites the server's", async ({
  page,
  context,
}) => {
  const file = upload();
  const puts: unknown[] = [];
  await useApi(
    context,
    {},
    {
      ...answersFor([file]),
      [`GET /v1/library/items/${file.id}/position`]: {
        status: 503,
        body: { error: { code: "service_unavailable", message: "Unavailable" } },
      },
      [`PUT /v1/library/items/${file.id}/position`]: ({ body }) => {
        puts.push(body);
        return { body: { page: 40, read_at: new Date().toISOString() } };
      },
    },
  );
  await useStorage(context, { [file.id]: fixture("lecture.pdf") });
  await signIn(page, await confirmedAccount());
  await page.goto(`/read/library/${file.id}`);
  await expect(pageField(page)).toHaveValue("1", { timeout: 30_000 });
  await page.waitForTimeout(1500);
  expect(puts).toHaveLength(0);
});

test("opens at the later of the server's place and this device's", async ({ page, context }) => {
  const file = upload();
  const now = Date.now();
  let server = { page: 5, read_at: new Date(now - 60_000).toISOString() };
  const puts: unknown[] = [];
  await useApi(
    context,
    {},
    {
      ...answersFor([file]),
      [`GET /v1/library/items/${file.id}/position`]: () => ({ body: server }),
      [`PUT /v1/library/items/${file.id}/position`]: ({ body }) => {
        puts.push(body);
        return { body: server };
      },
    },
  );
  await useStorage(context, { [file.id]: fixture("lecture.pdf") });
  const account = await confirmedAccount();
  await signIn(page, account);

  // The server's place is later than this device's: it opens there, and says so.
  const userId = await page.evaluate(() => {
    const raw = window.localStorage.getItem("eulen.auth");
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    const user = typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, "user") : null;
    return typeof user === "object" && user !== null ? String(Reflect.get(user, "id")) : "";
  });
  await page.evaluate(
    ({ key, id, at }) =>
      window.localStorage.setItem(key, JSON.stringify({ [id]: { page: 2, at } })),
    { key: `eulen.reader.places.${userId}`, id: file.id, at: now - 600_000 },
  );
  await page.goto(`/read/library/${file.id}`);
  await expect(pageField(page)).toHaveValue("5", { timeout: 30_000 });
  await expect(
    page.getByRole("heading", { name: "Opened where you left off, page 5" }),
  ).toBeVisible();
  // The page it merely opened at is not written back; a page the student moves to is.
  await page.waitForTimeout(1500);
  expect(puts).toHaveLength(0);
  await page.getByRole("button", { name: "Next page" }).click();
  await expect.poll(() => puts.length, { timeout: 10_000 }).toBeGreaterThan(0);
  expect(puts.at(-1)).toMatchObject({ page: 6 });

  // This device read later (offline, say): its place wins.
  server = { page: 5, read_at: new Date(now - 3_600_000).toISOString() };
  await page.evaluate(
    ({ key, id, at }) =>
      window.localStorage.setItem(key, JSON.stringify({ [id]: { page: 2, at } })),
    { key: `eulen.reader.places.${userId}`, id: file.id, at: Date.now() },
  );
  await page.goto(`/read/library/${file.id}`);
  await expect(pageField(page)).toHaveValue("2", { timeout: 30_000 });
});
