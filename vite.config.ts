import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig(({ command, mode }) => ({
  // The router plugin must run before the React plugin: it generates the route tree and splits each
  // route into its own chunk (FRONTEND_TECH_STACK.md §3.2).
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react()],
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
