import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { z } from "../../src/lib/api/zod";
import { type ApiAnswer, confirmedAccount, signIn, useApi, WEB } from "./stack";

/**
 * The Library (25-library-architecture.md, 26-library.md), through the real app and router: the rail,
 * the list and its search in the address, adding a file to storage, an item's page (tags, note, rename),
 * removing with Undo, asking about an item, importing references, and both languages. The API answers
 * from `useApi`; the storage bucket is a stand-in at the app's storage origin.
 */

const STORAGE = "http://127.0.0.1:7070";

let counter = 0;
const uuid = () => `0b8f7d1e-4b1a-4c39-9a51-${String(++counter).padStart(12, "0")}`;

function item(overrides: Record<string, unknown> = {}) {
  return {
    id: uuid(),
    kind: "upload",
    title: "Lecture 4 – Thermodynamics.pdf",
    tags: ["thermo"],
    note: null,
    ingest_status: "ready",
    error_reason: null,
    bookmarked_document_id: null,
    created_at: "2026-12-03T10:00:00Z",
    mime: "application/pdf",
    bytes: 2_400_000,
    page_count: 24,
    passage: null,
    reference: null,
    has_references: false,
    url: null,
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

function libraryAnswers(items: ReturnType<typeof item>[]): Record<string, ApiAnswer> {
  return {
    "GET /v1/library/items": ({ query }) => {
      const q = (query.get("query") ?? "").toLowerCase();
      const kinds = query.getAll("kind");
      return {
        body: items.filter(
          (each) =>
            (q === "" || each.title.toLowerCase().includes(q)) &&
            (kinds.length === 0 || kinds.includes(each.kind)),
        ),
      };
    },
    "GET /v1/library/tags": {
      body: {
        tags: [...new Set(items.flatMap((each) => each.tags))].map((name) => ({ name, count: 1 })),
      },
    },
    "GET /v1/capabilities/library": { body: CAPABILITIES },
  };
}

async function openLibrary(page: Page) {
  await page.getByRole("navigation").getByRole("link", { name: "Library" }).click();
  await expect(page).toHaveURL(`${WEB}/library`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Library");
}

async function useStorage(context: BrowserContext, puts: string[]) {
  await context.route(`${STORAGE}/**`, async (route) => {
    puts.push(`${route.request().method()} ${route.request().headers()["content-type"] ?? ""}`);
    await route.fulfill({
      status: 200,
      headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "PUT, GET" },
    });
  });
}

test("an empty Library invites the first file or import, with no violation", async ({
  page,
  context,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  await useApi(context, {}, libraryAnswers([]));
  await signIn(page, await confirmedAccount());
  await openLibrary(page);

  await expect(page.getByRole("heading", { name: "Your Library is empty." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add files" })).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Add references" }).first(),
  ).toBeVisible();
  await expect(page.getByText("1.2 GB of 5 GB used")).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
});

test("in Arabic the Library reads right to left, in Arabic words and digits, with no violation", async ({
  page,
  context,
  browserName,
}) => {
  await guardFirefoxAriaReflection(page, browserName);
  // Signed in, the language is the account's own (03-ia-map.md §3): chosen in Settings, as a student does.
  await useApi(context, {}, libraryAnswers([]));
  await signIn(page, await confirmedAccount());
  await page.goto("/settings");
  await page.getByRole("radio", { name: "العربية" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", /^ar/);
  await page.goto("/library");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("المكتبة");
  await expect(page.getByRole("heading", { name: "مكتبتك فارغة." })).toBeVisible();
  await expect(page.getByRole("button", { name: "إضافة ملفات" })).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
});

test("the search and the kind go into the address, and a search with nothing found offers to clear it", async ({
  page,
  context,
}) => {
  const items = [
    item(),
    item({
      kind: "pinned_passage",
      title: "Atkins, Physical Chemistry",
      passage: { text: "Carnot…", page: 82, source_title: "Atkins" },
      mime: null,
      bytes: null,
      page_count: null,
      ingest_status: null,
    }),
  ];
  const api = await useApi(context, {}, libraryAnswers(items));
  await signIn(page, await confirmedAccount());
  await openLibrary(page);

  const list = page.getByRole("list", { name: "Your Library" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByText("File · PDF · 24 pages · Dec 3, 2026")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search your Library" }).fill("atkins");
  await expect(page).toHaveURL(`${WEB}/library?q=atkins`);
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "1 item matches" })).toBeAttached();

  await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Files" }).click();
  await expect(page).toHaveURL(/kind=files/);
  await expect(page.getByRole("heading", { name: "No items match." })).toBeVisible();
  expect(api.requests.some((request) => request.path === "/v1/library/items")).toBe(true);

  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(page).toHaveURL(`${WEB}/library`);
  await expect(list.getByRole("listitem")).toHaveCount(2);
});

test("a file added goes to storage as signed, is read, and takes its place in the list", async ({
  page,
  context,
}) => {
  const items: ReturnType<typeof item>[] = [];
  let reads = 0;
  const created = item({ title: "notes.pdf", ingest_status: "pending", tags: [] });
  const puts: string[] = [];
  await useStorage(context, puts);
  const api = await useApi(
    context,
    {},
    {
      ...libraryAnswers(items),
      "POST /v1/library/items/upload": () => {
        items.unshift(created);
        return {
          status: 201,
          body: {
            ...created,
            existing: false,
            upload: {
              url: `${STORAGE}/library/aa`,
              method: "PUT",
              content_type: "application/pdf",
            },
          },
        };
      },
      [`GET /v1/library/items/${created.id}`]: () => {
        reads += 1;
        return { body: { ...created, ingest_status: reads > 1 ? "ready" : "processing" } };
      },
    },
  );
  await signIn(page, await confirmedAccount());
  await openLibrary(page);

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add files" }).click();
  await (
    await chooser
  ).setFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });

  await expect.poll(() => puts).toEqual(["PUT application/pdf"]);
  const opened = api.requests.find((request) => request.path === "/v1/library/items/upload");
  expect(opened?.body).toMatchObject({ filename: "notes.pdf", mime: "application/pdf", bytes: 8 });
  expect(opened?.idempotencyKey).toEqual(expect.any(String));
  const row = page
    .getByRole("list", { name: "Your Library" })
    .getByRole("listitem")
    .filter({ hasText: "notes.pdf" });
  await expect(row).toBeVisible();
  // It is read first ("Reading"), looked at again, and becomes ready in place.
  await expect(row.getByText("Reading")).toBeVisible();
  await expect(row.getByText("Reading")).toBeHidden({ timeout: 10_000 });
  expect(reads).toBeGreaterThanOrEqual(2);
});

test("an item's page: tags, a note and a new title save; removing goes back with Undo", async ({
  page,
  context,
}) => {
  const lecture = item();
  let current = { ...lecture };
  // The list the stand-in serves: it follows the edits, the removal and the restore, as the backend's.
  const items = [current];
  const api = await useApi(
    context,
    {},
    {
      ...libraryAnswers(items),
      [`GET /v1/library/items/${lecture.id}`]: () => ({ body: current }),
      [`PATCH /v1/library/items/${lecture.id}`]: ({ body }) => {
        current = { ...current, ...z.record(z.string(), z.unknown()).parse(body) };
        items.splice(0, items.length, current);
        return { body: current };
      },
      [`DELETE /v1/library/items/${lecture.id}`]: () => {
        items.splice(0, items.length);
        return { status: 204 };
      },
      [`POST /v1/library/items/${lecture.id}/restore`]: () => {
        items.splice(0, items.length, current);
        return { body: current };
      },
    },
  );
  await signIn(page, await confirmedAccount());
  await openLibrary(page);
  await page.getByRole("link", { name: /Lecture 4/ }).click();
  await expect(page).toHaveURL(`${WEB}/library/${lecture.id}`);
  await expect(page.getByRole("heading", { level: 2, name: /Lecture 4/ })).toBeVisible();
  await expect(page.getByText("File · PDF · 24 pages · 2.4 MB · Added Dec 3, 2026")).toBeVisible();

  const tag = page.getByRole("textbox", { name: "Add a tag" });
  await tag.fill("exam");
  await tag.press("Enter");
  await expect(page.getByRole("button", { name: "Remove tag exam" })).toBeVisible();
  await expect
    .poll(() => api.requests.filter((request) => request.method === "PATCH").at(-1)?.body)
    .toEqual({ tags: ["thermo", "exam"] });

  await page.getByRole("textbox", { name: "Your note" }).fill("Read before the midterm.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  expect(api.requests.filter((request) => request.method === "PATCH").at(-1)?.body).toEqual({
    note: "Read before the midterm.",
  });

  await page.getByRole("button", { name: /More for Lecture 4/ }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const title = page.getByRole("textbox", { name: "Title" });
  await title.fill("Lecture 4");
  await title.press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: "Lecture 4" })).toBeVisible();

  await page.getByRole("button", { name: "More for Lecture 4" }).click();
  await page.getByRole("menuitem", { name: "Remove" }).click();
  await expect(page).toHaveURL(`${WEB}/library`);
  const row = page
    .getByRole("list", { name: "Your Library" })
    .getByRole("link", { name: /Lecture 4/ });
  await expect(page.getByRole("heading", { name: "Your Library is empty." })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row).toBeVisible();
  expect(api.requests.some((request) => request.path.endsWith("/restore"))).toBe(true);
});

test("asking about an item opens a new chat narrowed to it", async ({ page, context }) => {
  const lecture = item();
  await useApi(context, {}, libraryAnswers([lecture]));
  await signIn(page, await confirmedAccount());
  await openLibrary(page);
  await page.getByRole("button", { name: /More for Lecture 4/ }).click();
  await page.getByRole("menuitem", { name: "Ask about this" }).click();
  await expect(page).toHaveURL(`${WEB}/`);
  // The composer's scope chip names the item.
  await expect(
    page
      .getByRole("group", { name: "Answer only from" })
      .getByText("Lecture 4 – Thermodynamics.pdf"),
  ).toBeVisible();
});

test("a reference manager's return is said once, and connecting leaves for the provider", async ({
  page,
  context,
}) => {
  const managers = [
    {
      vendor: "zotero",
      available: true,
      connection: {
        status: "connected",
        connected_at: "2026-12-01T09:00:00Z",
        last_sync_at: "2026-12-07T09:00:00Z",
        last_sync_outcome: "save_failed",
        last_sync_imported: 140,
        last_sync_skipped: 3,
      },
      last_import: null,
    },
    { vendor: "mendeley", available: true, connection: null, last_import: null },
    { vendor: "endnote", available: true, connection: null, last_import: null },
  ];
  await context.route("https://www.mendeley.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>Mendeley</title>" }),
  );
  const api = await useApi(
    context,
    {},
    {
      ...libraryAnswers([]),
      "GET /v1/reference-managers": { body: managers },
      "POST /v1/reference-managers/zotero/complete": { body: { status: "connected" } },
      "POST /v1/reference-managers/mendeley/connect": {
        body: { authorize_url: "https://www.mendeley.com/oauth/authorize?state=s" },
      },
    },
  );
  await signIn(page, await confirmedAccount());
  // The provider's return names a single-use handle, which the page claims for this account once.
  await page.goto("/library/import?vendor=zotero&result=authorized&completion=handle-1");
  await expect(
    // The vendor is isolated in the sentence (invisible marks), so the sentence is matched around it.
    page.getByText(/Zotero.* is connected\. Your references are on their way\./),
  ).toBeVisible();
  await expect(page).toHaveURL(`${WEB}/library/import`);
  expect(
    api.requests.filter((request) => request.path === "/v1/reference-managers/zotero/complete"),
  ).toEqual([expect.objectContaining({ body: { completion: "handle-1" } })]);
  await expect(page.getByText("140 added, 3 already here")).toBeVisible();
  await expect(
    page.getByText("Eulen couldn’t save everything from the last sync. Sync again."),
  ).toBeVisible();

  // Exact: "Disconnect" (Zotero's) also contains the word.
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page).toHaveURL(/mendeley\.com\/oauth\/authorize/);
});
