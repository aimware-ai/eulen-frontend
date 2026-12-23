import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { LOCALE_PATHS } from "./src/locales.ts";

/**
 * Eulen's marketing site (FRONTEND_TECH_STACK.md §3.2): TanStack Start, every page rendered to static
 * HTML at build time and served as files (`server/Caddyfile`), never rendered per request. Each locale's
 * address is listed, so a page is pre-rendered in both languages whether or not anything links to it.
 */
export default defineConfig({
  plugins: [
    tanstackStart({
      prerender: { enabled: true, crawlLinks: true, failOnError: true },
      pages: LOCALE_PATHS.map((path) => ({ path })),
    }),
    viteReact(),
  ],
  // Pre-rendering fetches each page from Vite's preview server at the address it reports. Bound to
  // `localhost`, that server can listen on IPv6 alone where `localhost` resolves to `::1` first (the
  // Linux image), while the fetch reaches for 127.0.0.1 and is refused; one IPv4 address serves both.
  preview: { host: "127.0.0.1" },
  // The development server has its own address, apart from the app's (Vite's default, localhost:5173),
  // so both can run at once; the local backend stack allows it as an origin
  // (`e2e/backend-stack/compose.yaml`, CORS_ALLOWED_ORIGINS), so Home and Pricing read the plans.
  server: { host: "127.0.0.1", port: 5180, strictPort: true },
  // The development server bundles these up front. The hero's showcase draws the app's chat components,
  // which load their answer renderer only when an answer arrives; found that late, the dependencies
  // would be bundled mid-visit and the page reloaded under the reviewer.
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
      "cuelume",
      "lucide-react",
      "mdast-util-from-markdown",
      "react-intl",
      "rehype-harden",
      "streamdown",
      "zod",
    ],
  },
});
