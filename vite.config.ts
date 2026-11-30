import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const require = createRequire(import.meta.url);

/**
 * Third-party notices that must ship with what the app delivers: the MIT notice of Cuelume, which
 * synthesizes the interface sounds (docs/design/15-sound.md §7), the MIT notice of the button's loading indicator
 * (docs/design/components/Button.md), and the SIL Open Font License texts of the fonts
 * (docs/design/04-type.md §5). Each is read from its source at build time, so there is one copy.
 */
const THIRD_PARTY_NOTICES: Record<string, string> = {
  "third-party/cuelume-NOTICE.txt": fileURLToPath(
    new URL("./src/lib/sound/cuelume-NOTICE", import.meta.url),
  ),
  "third-party/loading-spinner-NOTICE.txt": fileURLToPath(
    new URL("./src/components/button/spinner-NOTICE", import.meta.url),
  ),
  "third-party/ibm-plex-sans-LICENSE.txt": require.resolve("@ibm/plex-sans/LICENSE.txt"),
  "third-party/ibm-plex-sans-arabic-LICENSE.txt":
    require.resolve("@ibm/plex-sans-arabic/LICENSE.txt"),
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

export default defineConfig(({ command, mode }) => ({
  // The router plugin must run before the React plugin: it generates the route tree and splits each
  // route into its own chunk (FRONTEND_TECH_STACK.md §3.2).
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    thirdPartyNotices(),
  ],
  define: {
    // Design previews (src/preview) render in the development server and in `--mode design-preview`
    // builds only; a production build compiles them out.
    "import.meta.env.VITE_DESIGN_PREVIEW": JSON.stringify(
      command === "serve" || mode === "design-preview" || mode === "test" ? "true" : "false",
    ),
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/routeTree.gen.ts", "src/test/**", "src/**/*.test.{ts,tsx}"],
    },
  },
}));
