import { readFileSync } from "node:fs";

/**
 * The byte budgets of FRONTEND_TECH_STACK.md §8.1 D, brotli-compressed, against the production build.
 * The build lists which files each budget covers (`server/generated/initial-assets.json`, written by
 * `vite.config.ts`), following the real import graph: the entry, every chunk it imports statically,
 * and the chunks of the first signed-in route (the signed-in frame and home). Run `pnpm build` first.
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
const assets = {
  initialJs: listOf(listed, "initialJs"),
  initialCss: listOf(listed, "initialCss"),
  otherJs: listOf(listed, "otherJs"),
};

const dist = (files: string[]) => files.map((file) => `dist/${file}`);

export default [
  {
    name: "Initial JavaScript: the entry and the first signed-in route (§8.1 D)",
    path: dist(assets.initialJs),
    limit: "250 kB",
    brotli: true,
  },
  {
    name: "Initial CSS (§8.1 D)",
    path: dist(assets.initialCss),
    limit: "40 kB",
    brotli: true,
  },
  ...assets.otherJs.map((file) => ({
    name: `Route chunk ${file} (§8.1 D: any other route chunk)`,
    path: dist([file]),
    limit: "120 kB",
    brotli: true,
  })),
];
