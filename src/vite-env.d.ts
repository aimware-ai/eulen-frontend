/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" in the development server and in `--mode design-preview` builds (vite.config.ts). */
  readonly VITE_DESIGN_PREVIEW: "true" | "false";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
