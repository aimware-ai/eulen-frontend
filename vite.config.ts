import { createReadStream, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { loadEnv, type Plugin, type Rollup } from "vite";
import { defineConfig } from "vitest/config";
import { caddySnippet } from "./build-tools/csp.ts";
import { precompress } from "./build-tools/precompress.ts";
import { type PublicConfig, resolvePublicConfig } from "./build-tools/public-config.ts";

const require = createRequire(import.meta.url);

/**
 * Third-party notices that must ship with what the app delivers: the MIT notice of Cuelume, which
 * synthesizes the interface sounds (docs/design/15-sound.md §7), the SIL Open Font License texts of the fonts
 * (docs/design/04-type.md §5), the Apache License of Streamdown, which renders model output
 * (FRONTEND_TECH_STACK.md §3.6) and ships no NOTICE file, and the reader's (§3.8): Lector's MIT licence,
 * PDF.js's Apache License, and the licences of the standard fonts and the JPEG 2000 decoder PDF.js
 * fetches as a document needs them (`pdfjsAssets`); and FingerprintJS's MIT licence, whose notice the
 * minifier drops (`src/lib/device-signal.ts`). Each is read from its source at build time, so there is
 * one copy.
 */
const THIRD_PARTY_NOTICES: Record<string, string> = {
  "third-party/cuelume-NOTICE.txt": fileURLToPath(
    new URL("./src/lib/sound/cuelume-NOTICE", import.meta.url),
  ),
  "third-party/inter-LICENSE.txt": require.resolve("@fontsource/inter/LICENSE"),
  "third-party/rubik-LICENSE.txt": require.resolve("@fontsource/rubik/LICENSE"),
  "third-party/newsreader-LICENSE.txt": require.resolve("@fontsource/newsreader/LICENSE"),
  "third-party/streamdown-LICENSE.txt": fileURLToPath(
    new URL("./node_modules/streamdown/LICENSE", import.meta.url),
  ),
  "third-party/lector-LICENSE.txt": fileURLToPath(
    new URL("./node_modules/@anaralabs/lector/LICENSE", import.meta.url),
  ),
  "third-party/pdfjs-LICENSE.txt": join(pdfjsRoot(), "LICENSE"),
  "third-party/pdfjs-LICENSE_FOXIT.txt": join(pdfjsRoot(), "standard_fonts", "LICENSE_FOXIT"),
  "third-party/pdfjs-LICENSE_LIBERATION.txt": join(
    pdfjsRoot(),
    "standard_fonts",
    "LICENSE_LIBERATION",
  ),
  "third-party/pdfjs-LICENSE_OPENJPEG.txt": join(pdfjsRoot(), "wasm", "LICENSE_OPENJPEG"),
  "third-party/fingerprintjs-LICENSE.txt": fileURLToPath(
    new URL("./node_modules/@fingerprintjs/fingerprintjs/LICENSE", import.meta.url),
  ),
};

/** Where `pdfjs-dist` is installed. */
function pdfjsRoot(): string {
  return dirname(require.resolve("pdfjs-dist/package.json"));
}

/**
 * The files PDF.js fetches only when a document needs them (FRONTEND_TECH_STACK.md §3.8): the CMaps of
 * fonts in Chinese, Japanese and Korean encodings, the standard fonts a PDF names without embedding them,
 * and the JPEG 2000 decoder written in JavaScript. They are served from this origin, which is the only
 * one the content policy admits for them, under a path named by PDF.js's version, so a new version
 * never meets an old file in a cache (`src/features/reader/pdfjs.ts` builds the same path). WebAssembly
 * is not used: the policy does not allow compiling it, and PDF.js decodes the same images in JavaScript
 * instead (`useWasm: false`).
 */
const PDFJS_PARTS: readonly (readonly [directory: string, files: RegExp])[] = [
  ["cmaps", /\.bcmap$/],
  ["standard_fonts", /\.(?:pfb|ttf)$/],
  ["wasm", /^openjpeg_nowasm_fallback\.js$/],
];

/** Whether `directory/file` is one of the files PDF.js may fetch. */
function isPdfjsPart(directory: string, file: string): boolean {
  return PDFJS_PARTS.some(([part, files]) => part === directory && files.test(file));
}

function pdfjsAssets(): Plugin {
  const root = pdfjsRoot();
  const parsed: unknown = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const version =
    typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, "version") : null;
  if (typeof version !== "string") throw new Error("pdfjs-dist has no version");
  const base = `assets/pdfjs-${version}/`;
  return {
    name: "eulen-pdfjs-assets",
    // The development server serves the same paths from the package.
    configureServer(server) {
      server.middlewares.use(`/${base}`, (request, response, next) => {
        const path = (request.url ?? "").split("?")[0] ?? "";
        const [directory = "", file = "", ...rest] = path.split("/").filter(Boolean);
        if (rest.length > 0 || !isPdfjsPart(directory, file)) {
          next();
          return;
        }
        response.setHeader(
          "Content-Type",
          file.endsWith(".js") ? "text/javascript" : "application/octet-stream",
        );
        createReadStream(join(root, directory, file)).pipe(response);
      });
    },
    generateBundle() {
      for (const [directory, files] of PDFJS_PARTS) {
        for (const file of readdirSync(join(root, directory))) {
          if (!files.test(file)) continue;
          this.emitFile({
            type: "asset",
            fileName: `${base}${directory}/${file}`,
            source: readFileSync(join(root, directory, file)),
          });
        }
      }
    },
  };
}

function thirdPartyNotices(): Plugin {
  return {
    name: "eulen-third-party-notices",
    apply: "build",
    generateBundle() {
      for (const [fileName, source] of Object.entries(THIRD_PARTY_NOTICES)) {
        this.emitFile({ type: "asset", fileName, source: readFileSync(source, "utf8") });
      }
    },
  };
}

/**
 * Keeps model output's rendering off the page's HTML sinks (FRONTEND_TECH_STACK.md §8.2). KaTeX
 * typesets a formula as markup, which `rehype-katex` turns into a tree with
 * `hast-util-from-html-isomorphic`. That package's browser build parses with `template.innerHTML`, an
 * HTML sink the policy's Trusted Types refuse; its default build parses with parse5, as on a server,
 * and never touches the DOM. This takes the default build in the browser too. A layout it does not
 * recognise fails the build rather than falling back to the sink.
 */
function withoutHtmlSinks(): Plugin {
  const PACKAGE = "hast-util-from-html-isomorphic";
  const BROWSER = /[\\/]lib[\\/]browser\.js$/;
  return {
    name: "eulen-without-html-sinks",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (source !== PACKAGE) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (resolved === null) return null;
      if (BROWSER.test(resolved.id)) {
        return { ...resolved, id: resolved.id.replace(BROWSER, "/index.js") };
      }
      if (/[\\/]index\.js$/.test(resolved.id)) return resolved;
      throw new Error(`${PACKAGE} resolved to ${resolved.id}, a layout this build does not know`);
    },
  };
}

/** Where the build writes the Caddy snippet with this build's CSP; the image copies it (`Dockerfile`). */
const CSP_SNIPPET = fileURLToPath(new URL("./server/generated/csp.caddy", import.meta.url));

/** The files each byte budget measures (`.size-limit.ts`, §8.1 D), written by the build. */
const INITIAL_ASSETS = fileURLToPath(
  new URL("./server/generated/initial-assets.json", import.meta.url),
);

/**
 * The route modules whose screens make the first signed-in page: the signed-in workspace and the new
 * chat every sign-in lands on (`_app.tsx`, Chat's layout and its index; 19-workspace-architecture.md W1).
 */
const FIRST_SIGNED_IN_ROUTE = /[\\/]src[\\/]routes[\\/]_app(?:\._chat)?(?:\.index)?\.tsx/;

/** The module a chunk was made for, or nothing for a chunk of shared code. */
function facade(chunk: Rollup.OutputChunk): string {
  return chunk.facadeModuleId ?? "";
}

/** Chunks' file names, in a stable order. */
function names(list: Iterable<Rollup.OutputChunk>): string[] {
  return [...list].map((chunk) => chunk.fileName).toSorted();
}

/** The module that loads model output's renderer on demand (`src/features/answer/Answer.tsx`). */
const ANSWER_RENDERER = /[\\/]src[\\/]features[\\/]answer[\\/]AnswerBody\.tsx$/;

/**
 * What the renderer loads only when an answer needs it: its highlighter and formula typesetter, each
 * language's grammar the highlighter loads in turn, and Streamdown's own lazy parts.
 */
const ANSWER_ON_DEMAND =
  /[\\/]src[\\/]features[\\/]answer[\\/](?:highlight|math)\.ts$|[\\/]@shikijs[\\/]langs[\\/]|[\\/]streamdown[\\/]dist[\\/]/;

/** The Writer's document route, whose chunks carry the editor (Plate) and its budget (§8.1 D). */
const WRITER_EDITOR = /[\\/]src[\\/]routes[\\/]_app\.writer\.\$documentId\.tsx/;

/**
 * The module that loads the PDF viewer on demand (`src/features/reader/ReaderView.tsx`: Lector and PDF.js's
 * main-thread code, FRONTEND_TECH_STACK.md §3.8, §8.1 D). PDF.js's worker is its own file, outside it.
 */
const READER_VIEWER =
  /[\\/]src[\\/]features[\\/]reader[\\/]ReaderView\.tsx$|[\\/]pdfjs-dist[\\/]legacy[\\/]build[\\/]pdf\.mjs$/;

/**
 * Sorts the build's JavaScript and CSS by budget: what the first signed-in route needs (the entry,
 * everything it imports statically, and the workspace and new chat's route chunks with theirs); message
 * rendering, loaded on demand (the renderer's chunk and the chunks it imports statically that
 * nothing else in the app reaches, so code it shares with a screen counts there); the chunks the
 * renderer loads only when an answer needs them (highlighting, formulas, a language's grammar); the PDF
 * viewer, loaded on demand (its chunk, PDF.js's main-thread code, and what they import that nothing
 * else reaches); and every other chunk on its own.
 */
function initialAssets(bundle: Rollup.OutputBundle): {
  initialJs: string[];
  initialCss: string[];
  answerJs: string[];
  answerOnDemandJs: string[];
  readerJs: string[];
  writerJs: string[];
  otherJs: string[];
} {
  const chunks = Object.values(bundle).filter(
    (output): output is Rollup.OutputChunk => output.type === "chunk",
  );
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const closure = (roots: Rollup.OutputChunk[], skip: ReadonlySet<Rollup.OutputChunk>) => {
    const found = new Set<Rollup.OutputChunk>();
    const visit = (chunk: Rollup.OutputChunk | undefined) => {
      if (chunk === undefined || found.has(chunk) || skip.has(chunk)) return;
      found.add(chunk);
      for (const name of chunk.imports) visit(byName.get(name));
    };
    for (const root of roots) visit(root);
    return found;
  };
  const initial = closure(
    chunks.filter(
      (chunk) => chunk.isEntry || FIRST_SIGNED_IN_ROUTE.test(chunk.facadeModuleId ?? ""),
    ),
    new Set(),
  );
  const renderer = chunks.filter((chunk) => ANSWER_RENDERER.test(facade(chunk)));
  const onDemandRoots = chunks.filter((chunk) => ANSWER_ON_DEMAND.test(facade(chunk)));
  const viewer = chunks.filter((chunk) => READER_VIEWER.test(facade(chunk)));
  // What the rest of the app reaches: the first route, and every chunk loaded on demand that is not
  // the renderer, one of its own on-demand parts, or the PDF viewer.
  const elsewhere = closure(
    chunks.filter(
      (chunk) =>
        chunk.isEntry ||
        FIRST_SIGNED_IN_ROUTE.test(facade(chunk)) ||
        (chunk.isDynamicEntry &&
          !renderer.includes(chunk) &&
          !onDemandRoots.includes(chunk) &&
          !viewer.includes(chunk)),
    ),
    new Set(),
  );
  const answer = closure(renderer, elsewhere);
  const answerOnDemand = closure(onDemandRoots, new Set([...elsewhere, ...answer]));
  const reader = closure(viewer, elsewhere);
  // The Writer's editor: its route's chunk and what it alone imports (Plate, the editor's schema and
  // screens), counted against the Writer's budget; what it shares with another screen counts there.
  const writerRoot = chunks.filter((chunk) => WRITER_EDITOR.test(facade(chunk)));
  const elsewhereThanWriter = closure(
    chunks.filter(
      (chunk) =>
        chunk.isEntry ||
        FIRST_SIGNED_IN_ROUTE.test(facade(chunk)) ||
        (chunk.isDynamicEntry && !writerRoot.includes(chunk)),
    ),
    new Set(),
  );
  const writer = closure(writerRoot, elsewhereThanWriter);
  const css = new Set<string>();
  for (const chunk of initial)
    for (const file of chunk.viteMetadata?.importedCss ?? []) css.add(file);
  return {
    initialJs: names(initial),
    initialCss: [...css].toSorted(),
    answerJs: names(answer),
    answerOnDemandJs: names(answerOnDemand),
    readerJs: names(reader),
    writerJs: names(writer),
    otherJs: names(
      chunks.filter(
        (chunk) =>
          !initial.has(chunk) && !answer.has(chunk) && !reader.has(chunk) && !writer.has(chunk),
      ),
    ),
  };
}

/**
 * After the build: the CSP for the final `index.html` (`build-tools/csp.ts`, FRONTEND_TECH_STACK.md
 * §8.2) and a Brotli and gzip copy of every text file (§8.3), both for the server image.
 */
function serverArtifacts(config: PublicConfig): Plugin {
  let outDir = "dist";
  let mode = "production";
  return {
    name: "eulen-server-artifacts",
    apply: "build",
    configResolved(resolved) {
      outDir = resolved.build.outDir;
      mode = resolved.mode;
    },
    // The lists are read from the bundle as written: before then, Vite still drops the chunks that
    // turned out to hold only CSS, which a list made earlier would name though no such file exists.
    writeBundle(_, bundle) {
      mkdirSync(fileURLToPath(new URL("./server/generated/", import.meta.url)), {
        recursive: true,
      });
      // The build's mode goes with its lists: a design-preview build holds the playground, so only
      // the budgets that build is the one to measure apply to it (`.size-limit.ts`).
      writeFileSync(
        INITIAL_ASSETS,
        `${JSON.stringify({ mode, ...initialAssets(bundle) }, null, 2)}
`,
      );
      const html = readFileSync(`${outDir}/index.html`, "utf8");
      writeFileSync(CSP_SNIPPET, caddySnippet(html, config));
      precompress(outDir);
    },
  };
}

/**
 * Readable stack traces in Sentry (§3.16): with Sentry's credentials in the build environment, source
 * maps are made, uploaded, and deleted before anything is served, so they are never public. Without
 * them, no maps are made at all.
 */
function sourceMapUpload(config: PublicConfig): Plugin[] {
  const { SENTRY_AUTH_TOKEN: authToken, SENTRY_ORG: org, SENTRY_PROJECT: project } = process.env;
  if (!authToken || !org || !project || config.VITE_SENTRY_DSN === "") return [];
  return sentryVitePlugin({
    authToken,
    org,
    project,
    release: { name: config.VITE_RELEASE },
    sourcemaps: { filesToDeleteAfterUpload: ["dist/**/*.map"] },
    telemetry: false,
  });
}

export default defineConfig(({ command, mode }) => {
  const config = resolvePublicConfig(
    { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env },
    command === "serve",
  );
  const uploading = sourceMapUpload(config);
  return {
    // The router plugin must run before the React plugin: it generates the route tree and splits each
    // route into its own chunk (FRONTEND_TECH_STACK.md §3.2).
    plugins: [
      tanstackRouter({ target: "react", autoCodeSplitting: true }),
      withoutHtmlSinks(),
      react(),
      thirdPartyNotices(),
      pdfjsAssets(),
      serverArtifacts(config),
      ...uploading,
    ],
    build: {
      sourcemap: uploading.length > 0 ? "hidden" : false,
      // Vite's "baseline widely available" targets, with Chromium and Edge at 120, the first to read
      // `:dir()` (FRONTEND_TECH_STACK.md §8: current browsers only). Below it, the minifier rewrites
      // `:dir()` as a list of languages, which cannot see the direction `dir="auto"` gives a block of
      // model output whose language no one states (tokens.css, `[data-reading-text]`).
      cssTarget: ["chrome120", "edge120", "firefox114", "safari16.4", "ios16.4"],
      // Fonts are always files, never inlined as `data:` addresses, which the CSP's `font-src 'self'`
      // refuses (FRONTEND_TECH_STACK.md §8.2): KaTeX's smallest faces fall under Vite's inline limit.
      assetsInlineLimit: (file) => (/\.(?:woff2?|ttf|otf|eot)$/i.test(file) ? false : undefined),
    },
    // Workers are module workers, built and served the same way (a module worker is in every browser of
    // the baseline above): the development server serves a `?worker&url` import as one, and a build
    // left at its classic default would load the same file differently in production.
    worker: { format: "es" },
    define: {
      // Design previews (src/preview) render in the development server and in `--mode design-preview`
      // builds only; a production build compiles them out.
      "import.meta.env.VITE_DESIGN_PREVIEW": JSON.stringify(
        command === "serve" || mode === "design-preview" || mode === "test" ? "true" : "false",
      ),
      ...Object.fromEntries(
        Object.entries(config).map(([name, value]) => [
          `import.meta.env.${name}`,
          JSON.stringify(value),
        ]),
      ),
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      include: [
        "src/**/*.test.{ts,tsx}",
        "build-tools/**/*.test.ts",
        "admin/src/**/*.test.{ts,tsx}",
        "admin/build-tools/**/*.test.ts",
        "site/src/**/*.test.ts",
        "site/build-tools/**/*.test.ts",
      ],
      coverage: {
        provider: "v8",
        include: ["src/**/*.{ts,tsx}"],
        exclude: ["src/routeTree.gen.ts", "src/test/**", "src/**/*.test.{ts,tsx}"],
      },
    },
  };
});
