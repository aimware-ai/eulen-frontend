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
