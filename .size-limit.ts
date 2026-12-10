import { readFileSync } from "node:fs";

/**
 * The byte budgets of FRONTEND_TECH_STACK.md §8.1 D, brotli-compressed. The build lists which files
 * each budget covers (`server/generated/initial-assets.json`, written by `vite.config.ts`), following
 * the real import graph: the entry, every chunk it imports statically, and the chunks of the first
 * signed-in route (the workspace and the new chat); message rendering, loaded on demand; the Writer's
 * editor, loaded on demand; every other chunk on its own. Run `pnpm build` first.
 *
 * A production build is held to every budget, message rendering's included now that Chat renders
 * answers. The design-preview build (`pnpm build --mode design-preview`), whose playground renders
 * answers too, is held to message rendering's budgets alone, since the playground is not shipped.
 */
function listOf(value: unknown, key: string): string[] {
  const list: unknown =
    typeof value === "object" && value !== null ? Reflect.get(value, key) : null;
  if (!Array.isArray(list) || !list.every((item) => typeof item === "string")) {
    throw new TypeError(`server/generated/initial-assets.json has no ${key}: run pnpm build first`);
  }
  return list;
}

const listed: unknown = JSON.parse(readFileSync("server/generated/initial-assets.json", "utf8"));
const mode: unknown =
  typeof listed === "object" && listed !== null ? Reflect.get(listed, "mode") : null;
const assets = {
  initialJs: listOf(listed, "initialJs"),
  initialCss: listOf(listed, "initialCss"),
  answerJs: listOf(listed, "answerJs"),
  answerOnDemandJs: listOf(listed, "answerOnDemandJs"),
  readerJs: listOf(listed, "readerJs"),
  writerJs: listOf(listed, "writerJs"),
  otherJs: listOf(listed, "otherJs"),
};

/** One chunk against the budget every chunk outside the first route and message rendering has. */
const otherChunk = (file: string) => ({
  name: `Route chunk ${file} (§8.1 D: any other route chunk)`,
  path: dist([file]),
  limit: "120 kB",
  brotli: true,
});

const dist = (files: string[]) => files.map((file) => `dist/${file}`);

const messageRendering = {
  name: "Message rendering, loaded on demand: Streamdown and its plugins (§8.1 D)",
  path: dist(assets.answerJs),
  limit: "200 kB",
  brotli: true,
};

/**
 * The PDF viewer: Lector and PDF.js's main-thread code, loaded when a file is first read (§3.8). PDF.js's
 * worker runs off the main thread in a file of its own and is not in this budget (§8.1 D).
 */
const pdfViewer = {
  name: "PDF viewer, loaded on demand: Lector and PDF.js's main-thread code (§8.1 D)",
  path: dist(assets.readerJs),
  limit: "200 kB",
  brotli: true,
};

function budgets() {
  if (mode === "design-preview") {
    if (assets.answerJs.length === 0) {
      throw new Error(
        "The design-preview build renders no answer: message rendering is unmeasured",
      );
    }
    // Highlighting, formulas and each language's grammar load only when an answer needs them.
    return [messageRendering, ...assets.answerOnDemandJs.map(otherChunk)];
  }
  return [
    {
      // 400 kB since Chat, Study groups and Library joined the first route (founder decision, 2026-12-08).
      name: "Initial JavaScript: the entry and the first signed-in route (§8.1 D)",
      path: dist(assets.initialJs),
      limit: "400 kB",
      brotli: true,
    },
    {
      name: "Initial CSS (§8.1 D)",
      path: dist(assets.initialCss),
      limit: "40 kB",
      brotli: true,
    },
    ...(assets.answerJs.length === 0 ? [] : [messageRendering]),
    pdfViewerMeasured(),
    {
      // The Writer's document route: Plate and the three editors (document, spreadsheet, slides), loaded only there (§8.1 D).
      name: "The Writer, loaded on demand: Plate and the document, spreadsheet and slide editors (§8.1 D)",
      path: dist(assets.writerJs),
      limit: "250 kB",
      brotli: true,
    },
    ...assets.otherJs.map(otherChunk),
  ];
}

/** The reader opens Library files and sources, so a production build always holds the viewer. */
function pdfViewerMeasured() {
  if (assets.readerJs.length === 0) {
    throw new Error("The production build has no PDF viewer: its budget is unmeasured");
  }
  return pdfViewer;
}

export default budgets();
