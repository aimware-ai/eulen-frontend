import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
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
 * synthesizes the interface sounds (docs/design/15-sound.md §7), and the SIL Open Font License texts of the fonts
 * (docs/design/04-type.md §5). Each is read from its source at build time, so there is one copy.
 */
const THIRD_PARTY_NOTICES: Record<string, string> = {
  "third-party/cuelume-NOTICE.txt": fileURLToPath(
    new URL("./src/lib/sound/cuelume-NOTICE", import.meta.url),
  ),
  "third-party/inter-LICENSE.txt": require.resolve("@fontsource/inter/LICENSE"),
  "third-party/rubik-LICENSE.txt": require.resolve("@fontsource/rubik/LICENSE"),
};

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
 * The Regular file each language's first text is drawn in (docs/design/04-type.md §4): Inter's Latin
 * subset for English, Rubik's Arabic subset for Arabic. The boot script in `index.html` preloads the
 * current language's file only.
 */
const FIRST_PAINT_FONTS = { en: "inter-latin-400-normal", ar: "rubik-arabic-400-normal" } as const;

/** Where `index.html`'s boot script receives the built addresses of `FIRST_PAINT_FONTS`. */
const FIRST_PAINT_FONTS_SLOT = "__EULEN_FIRST_PAINT_FONTS__";

/**
 * Writes each language's first-paint font address into the boot script: the hashed file the bundled
 * stylesheet also uses, so the preload is the same request. A build that cannot find one fails, rather
 * than shipping a preload of nothing. The development server writes an empty map: its font addresses
 * are not stable files, and nothing there is measured.
 */
function firstPaintFonts(): Plugin {
  let base = "/";
  return {
    name: "eulen-first-paint-fonts",
    configResolved(resolved) {
      base = resolved.base;
    },
    transformIndexHtml: {
      order: "post",
      handler(html, context) {
        if (!html.includes(FIRST_PAINT_FONTS_SLOT)) {
          throw new Error(`index.html's boot script has no ${FIRST_PAINT_FONTS_SLOT} to fill.`);
        }
        const files: Partial<Record<keyof typeof FIRST_PAINT_FONTS, string>> = {};
        if (context.bundle !== undefined) {
          const assets = Object.values(context.bundle).filter((output) => output.type === "asset");
          for (const locale of ["en", "ar"] as const) {
            const name = FIRST_PAINT_FONTS[locale];
            const file = assets.find((asset) =>
              new RegExp(`(^|/)${name}-[\\w-]+\\.woff2$`).test(asset.fileName),
            )?.fileName;
            if (file === undefined)
              throw new Error(`The build has no ${name} font file to preload.`);
            files[locale] = `${base}${file}`;
          }
        }
        return html.replace(FIRST_PAINT_FONTS_SLOT, JSON.stringify(files));
      },
    },
  };
}

/** Where the build writes the Caddy snippet with this build's CSP; the image copies it (`Dockerfile`). */
const CSP_SNIPPET = fileURLToPath(new URL("./server/generated/csp.caddy", import.meta.url));

/** The files each byte budget measures (`.size-limit.ts`, §8.1 D), written by the build. */
const INITIAL_ASSETS = fileURLToPath(
  new URL("./server/generated/initial-assets.json", import.meta.url),
);

/** The route modules whose screens make the first signed-in page: the signed-in frame and home. */
const FIRST_SIGNED_IN_ROUTE = /[\\/]src[\\/]routes[\\/]_app(?:\.index)?\.tsx/;

/**
 * Sorts the build's JavaScript and CSS by budget: what the first signed-in route needs (the entry,
 * everything it imports statically, and the frame and home route chunks with theirs), and every other
 * chunk on its own.
 */
function initialAssets(bundle: Rollup.OutputBundle): {
  initialJs: string[];
  initialCss: string[];
  otherJs: string[];
} {
  const chunks = Object.values(bundle).filter(
    (output): output is Rollup.OutputChunk => output.type === "chunk",
  );
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const initial = new Set<Rollup.OutputChunk>();
  const visit = (chunk: Rollup.OutputChunk | undefined) => {
    if (chunk === undefined || initial.has(chunk)) return;
    initial.add(chunk);
    for (const name of chunk.imports) visit(byName.get(name));
  };
  for (const chunk of chunks) {
    if (chunk.isEntry || FIRST_SIGNED_IN_ROUTE.test(chunk.facadeModuleId ?? "")) visit(chunk);
  }
  const css = new Set<string>();
  for (const chunk of initial)
    for (const file of chunk.viteMetadata?.importedCss ?? []) css.add(file);
  return {
    initialJs: [...initial].map((chunk) => chunk.fileName).toSorted(),
    initialCss: [...css].toSorted(),
    otherJs: chunks
      .filter((chunk) => !initial.has(chunk))
      .map((chunk) => chunk.fileName)
      .toSorted(),
  };
}

/**
 * After the build: the CSP for the final `index.html` (`build-tools/csp.ts`, FRONTEND_TECH_STACK.md
 * §8.2) and a Brotli and gzip copy of every text file (§8.3), both for the server image.
 */
function serverArtifacts(config: PublicConfig): Plugin {
  let outDir = "dist";
  return {
    name: "eulen-server-artifacts",
    apply: "build",
    configResolved(resolved) {
      outDir = resolved.build.outDir;
    },
    generateBundle(_, bundle) {
      mkdirSync(fileURLToPath(new URL("./server/generated/", import.meta.url)), {
        recursive: true,
      });
      writeFileSync(
        INITIAL_ASSETS,
        `${JSON.stringify(initialAssets(bundle), null, 2)}
`,
      );
    },
    writeBundle() {
      const html = readFileSync(`${outDir}/index.html`, "utf8");
      mkdirSync(fileURLToPath(new URL("./server/generated/", import.meta.url)), {
        recursive: true,
      });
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
      react(),
      thirdPartyNotices(),
      firstPaintFonts(),
      serverArtifacts(config),
      ...uploading,
    ],
    build: { sourcemap: uploading.length > 0 ? "hidden" : false },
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
      include: ["src/**/*.test.{ts,tsx}", "build-tools/**/*.test.ts"],
      coverage: {
        provider: "v8",
        include: ["src/**/*.{ts,tsx}"],
        exclude: ["src/routeTree.gen.ts", "src/test/**", "src/**/*.test.{ts,tsx}"],
      },
    },
  };
});
