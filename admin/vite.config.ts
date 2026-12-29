import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * Eulen's admin (docs/design/56-admin.md): a single-page app for the staff, served on its own origin
 * with the console service behind `/api`. In development and in a local preview this server stands
 * where the admin's web server will: it serves the page and passes `/api` on to the console, keeping
 * one origin, which the console's session cookie and its `Origin` check rest on. The console must be
 * told this address (`CONSOLE_PUBLIC_URL=http://localhost:5190`).
 */
const CONSOLE = process.env["CONSOLE_URL"] ?? "http://127.0.0.1:8100";
const server = {
  host: "localhost",
  port: 5190,
  strictPort: true,
  proxy: { "/api": { target: CONSOLE } },
};

export default defineConfig({
  // The router plugin runs before React's: it generates the route tree and gives each route a chunk.
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react()],
  // The app's shared components find the router in its context, which two copies of it would not share.
  resolve: { dedupe: ["@tanstack/react-router"] },
  server,
  preview: server,
  build: {
    // As the app's (its vite.config.ts): the first versions that read `:dir()`, and fonts always files.
    cssTarget: ["chrome120", "edge120", "firefox114", "safari16.4", "ios16.4"],
    assetsInlineLimit: (file) => (/\.(?:woff2?|ttf|otf|eot)$/i.test(file) ? false : undefined),
  },
});
