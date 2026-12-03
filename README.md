# eulen-frontend

The web frontend of Eulen, a bilingual (English and Arabic) study and research assistant. The backend, `eulen-backend`, is the source of truth for product behavior and the API.

Read these before changing anything:

- `CLAUDE.md`: how work is done in this repository.
- `FRONTEND_TECH_STACK.md`: what the frontend is built with. §2.3 records the project foundation and which tools join later.
- `docs/design/`: the design system, start with `docs/design/00-index.md`.

## Requirements

- Node.js 26 (the version in `.node-version`).
- pnpm 12, at the exact version in `package.json` `packageManager`.

## Setup

```sh
pnpm install
```

The lockfile is committed; CI installs with `--frozen-lockfile`. pnpm holds back versions published less than three days ago and runs no dependency install scripts unless they are listed in `allowBuilds` (`pnpm-workspace.yaml`).

## Run

| Command | What it does |
|---|---|
| `pnpm dev` | Start the development server. |
| `pnpm build` | Build for production into `dist/`. It also regenerates `src/routeTree.gen.ts`. |
| `pnpm preview` | Serve the production build locally. |

The app has no screens yet: it renders an empty page at every address until screens are built.

**Design playground.** Run `pnpm dev` and open `/preview` for the design playground: the Toast, the button family (Button, IconButton, ButtonLink, ButtonGroup, SplitButton, Link Button), the Dropdown, the Select, the form controls (Input, Textarea, Number field, Checkbox, Radio, Switch, Slider, Date Picker), the surfaces (Badge, Chip, Avatar, Card, Announcement, Action Card), the Data Table, the Modal, Tabs, the Bar Chart, the Usage Meter, the Split Bar and the sound library, every variant, size, state and cue, live, in English and Arabic, in light (Ivory) or dark with standard or high contrast, with full or reduced motion and sounds on or off. It opens in light whatever the device prefers. Previews exist only in the development server and in `pnpm build --mode design-preview` builds (the end-to-end tests use one); a production build compiles them out.

## Check and test

| Command | What it checks |
|---|---|
| `pnpm typecheck` | TypeScript 7 in strict mode, for the app (`tsconfig.app.json`) and for config and end-to-end files (`tsconfig.node.json`). |
| `pnpm lint` | Oxlint with type-aware rules; warnings fail. It also enforces the stack's import rules (`FRONTEND_TECH_STACK.md` §2.1). |
| `pnpm format:check` | Prettier. `pnpm format` fixes formatting. Markdown and `docs/` are not formatted. |
| `pnpm test` | Unit and component tests (Vitest, jsdom, Testing Library). `pnpm test:watch` reruns on change; `pnpm test:coverage` adds a coverage report. |
| `pnpm test:e2e` | End-to-end and accessibility tests (Playwright with axe) against the production build in Chromium, Firefox and WebKit. Install the browsers once with `pnpm exec playwright install`; add `--project=chromium` to run one browser. |
| `pnpm size` | The initial-JavaScript budget (250 kB brotli, `FRONTEND_TECH_STACK.md` §8.1). Run `pnpm build` first. |

## Project layout

| Path | Holds |
|---|---|
| `src/main.tsx` | The entry point: mounts the router. |
| `src/router.tsx` | Creates the router. |
| `src/routes/` | One file per route (TanStack Router file-based routing). |
| `src/routeTree.gen.ts` | Generated from `src/routes/` by the build. Committed; CI fails if it is out of date. |
| `src/components/` | Components; one folder each, with its styles and tests. |
| `src/lib/i18n/` | Locales, the English and Arabic message catalogs, and the provider. |
| `src/lib/sound/` | Interface sounds: the fourteen cues (Cuelume), their timing rules, the on/off setting, and `cue()`. |
| `src/styles/` | Fonts, and the design values in use until the token module replaces them. |
| `src/preview/` | Design previews (development and `design-preview` builds only). |
| `src/test/setup.ts` | Shared setup for unit tests. |
| `e2e/` | Playwright tests. |
| `docs/` | Design and engineering documents. |

Tests sit next to the code they test, named `*.test.ts` or `*.test.tsx`.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`:

- **Checks:** type check, lint, format check, unit tests with coverage, build, the generated route tree is current, and the bundle budget.
- **End-to-end:** the Playwright tests, once per browser (Chromium, Firefox, WebKit).

A change merges only when every job passes (`CLAUDE.md` §10).
