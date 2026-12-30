import { fileURLToPath } from "node:url";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { LEGAL_DAYS, LEGAL_PATHS, versionPath } from "./src/legal-days.ts";
import { localePath, NOT_FOUND_PATH, PAGES } from "./src/locales.ts";

/**
 * Eulen's marketing site (FRONTEND_TECH_STACK.md §3.2): TanStack Start, every page rendered to static
 * HTML at build time and served as files (`server/Caddyfile`), never rendered per request. Every page is
 * listed in each language, so it is pre-rendered whether or not anything links to it. What an address
 * with no page shows is written as `404.html`, for the server to answer with.
 */
const LANGUAGES = ["en", "ar"] as const;

export default defineConfig({
  plugins: [
    tanstackStart({
      prerender: { enabled: true, crawlLinks: true, failOnError: true },
      pages: LANGUAGES.flatMap((locale) => [
        ...PAGES.map((path) => ({ path: localePath(locale, path) })),
        ...LEGAL_PATHS.flatMap((path) =>
          LEGAL_DAYS.map((day) => ({ path: localePath(locale, versionPath(path, day)) })),
        ),
        {
          path: localePath(locale, NOT_FOUND_PATH),
          prerender: { outputPath: `${localePath(locale, NOT_FOUND_PATH)}.html` },
        },
      ]),
    }),
    viteReact(),
  ],
  resolve: { alias: { cuelume: fileURLToPath(new URL("./src/silence.ts", import.meta.url)) } },
  // Pre-rendering fetches each page from Vite's preview server at the address it reports. Bound to
  // `localhost`, that server can listen on IPv6 alone where `localhost` resolves to `::1` first (the
  // Linux image), while the fetch reaches for 127.0.0.1 and is refused; one IPv4 address serves both.
  preview: { host: "127.0.0.1" },
  // The development server has its own address, apart from the app's (Vite's default, localhost:5173),
  // so both can run at once; the local backend stack allows it as an origin
  // (`e2e/backend-stack/compose.yaml`, CORS_ALLOWED_ORIGINS), so Home and Pricing read the plans.
  server: { host: "127.0.0.1", port: 5180, strictPort: true },
  // The development server bundles these up front. Product's demonstrations draw the app's chat components,
  // which load their answer renderer only when an answer arrives; found that late, the dependencies
  // would be bundled mid-visit and the page reloaded.
  optimizeDeps: {
    include: [
      "@base-ui/react/alert-dialog",
      "@base-ui/react/button",
      "@base-ui/react/collapsible",
      "@base-ui/react/dialog",
      "@base-ui/react/direction-provider",
      "@base-ui/react/menu",
      "@base-ui/react/popover",
      "@base-ui/react/tooltip",
      "@base-ui/react/use-render",
      "@logtape/logtape",
      "@logtape/redaction",
      "@tanstack/react-query",
      "lucide-react",
      "mdast-util-from-markdown",
      "react-intl",
      "rehype-harden",
      "streamdown",
      "zod",
    ],
  },
});
