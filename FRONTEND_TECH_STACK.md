# FRONTEND_TECH_STACK.md — eulen-frontend

The official technology standard for the Eulen web frontend: what the stack is, why each part was chosen, and the constraints that keep it compatible with `eulen-backend`.

- **Status:** Adopted by founder instruction on 2026-11-20 and formally approved by the founders on 2026-11-21. Permanent until the founders change it.
- **Authority:** This document is the primary source of technical truth for technology choices in this repository. `CLAUDE.md` governs how work is done (process, UX principles, copy, accessibility, verification). This document governs **what it is built with**. `eulen-backend` remains the source of truth for the API contract (`CLAUDE.md` §1.1). If this document and the backend disagree about the contract, the backend wins and this document gets corrected.
- **Changing it:** Adding, replacing or removing anything in §2 is an architecture decision. It needs `engineering-judgment:designing-architecture`, founder approval, and an edit to this document in the same change. Do not let a decision live only in code, a PR description or `CLAUDE.md`.

---

## 1. Inputs this stack was derived from

| Input | What it contributed |
|---|---|
| `eulen-backend/AIMWARE_CONCEPT.md` §4.12–4.13 | Founder decisions that predate this document: TypeScript + Vite, shadcn/ui as the exclusive component library, web first, Tauri desktop later. The shadcn/ui line is superseded by D32 (2026-12-04, §3.3). |
| `eulen-backend` source (§4 below) | Bearer-only auth, SSE-only streaming with `Last-Event-ID` resume, typed error envelope, CORS header allowlist. |
| An independent investigation of the competitor Anara's production frontend (November 2026) | A real production stack, used as a practical reference for patterns, not for visual identity. The findings this standard relies on are stated where they are used, and summarized in §6.1. |
| Review of 14 component and effect libraries | Which sources may feed components and effects, and which fail the accessibility or RTL floor (§6.2). |

---

## 2. The stack

Version lines were checked on npm on 2026-11-20; the sign-in, logging, monitoring and icon lines, and the tooling in §2.2, on 2026-11-21; the font packages on 2026-11-22. Exact versions are pinned by the lockfile, not by this table. Moving to a new **major** line is a change to this document.

| Layer | Choice | Line | Role |
|---|---|---|---|
| Language | TypeScript (strict) | 7.x | All source code. TypeScript 7 support across the toolchain was confirmed on 2026-11-21 (§3.14). |
| UI runtime | React | 19.x | Rendering. |
| Build | Vite | 8.x | Dev server and production build. |
| Routing | TanStack Router, SPA mode | 1.x | Type-safe routes, search-param state, route loaders, code splitting. |
| Marketing site | TanStack Start (`@tanstack/react-start`), every page pre-rendered to static HTML (`site/`) | 1.x | The public site at `eulen.ai`, on the same React and TanStack Router, in the app's design system; served as files, never rendered per request (§3.2, founder decision 2026-12-18). |
| Staff admin | The app's own stack (React, TanStack Router and Query, Vite), built as a static single-page app of its own (`admin/`) | as the app | Eulen's staff dashboard at `admin.eulen.ai`: its own package, image and service, with no library the app does not have (§3.2, founder decision 2026-12-29). |
| Styling | Plain CSS over CSS custom-property tokens (`src/styles/`) | — | Each component's stylesheet beside it, reading semantic tokens by role; container queries in CSS. No Tailwind (D32, §3.3). |
| Components | Eulen's own (`src/components/`) | — | **The** component library: React components on Base UI, styled with the plain CSS above, each specified in `docs/design/components/`. shadcn/ui's official registry is a source to port from, not installed (D32, §3.3). |
| Primitives | Base UI (`@base-ui/react`) | 1.x | **The only** headless primitive layer: focus, keyboard, ARIA, positioning. |
| Animation | Motion (`motion`) | 14.x | **The only** animation engine. |
| Server state | TanStack Query | 5.x | Fetching, caching, invalidation, optimistic updates for REST calls. |
| Client state | Zustand | 5.x | Cross-component UI state that is not server data. |
| Validation | Zod | 4.x | Runtime validation of every backend response and every form. |
| AI streaming render | Streamdown, with KaTeX (`remark-math`, `rehype-katex`) and Shiki's core | 2.x; 0.18.x; 4.x | Renders model markdown incrementally while it streams; formulas and code highlighting load only when an answer needs them (§3.6). |
| Tables | TanStack Table + TanStack Virtual | 9.x / 3.x | Headless tables, virtualized rows. |
| PDF | Lector (`@anaralabs/lector`) on PDF.js (`pdfjs-dist`) | 3.x on **5.x** | Document viewing, selection, highlighting. |
| Rich text | Plate (`platejs`), with jsdiff (`diff`) for comparing versions | 53.x; 9.x | The Writer's document editor, on Plate's core alone, and its tracked changes (§3.9). |
| Spreadsheet formulas | formulajs (`@formulajs/formulajs`), under a parser and evaluator of ours | 4.6.x | The numeric functions of the Writer's formula engine; Excel's grammar and meaning are ours, held to a 78-case corpus (`31-writer-architecture.md` §17.11). |
| Notifications | Base UI Toast (part of `@base-ui/react`) | 1.x | Toasts on the same primitive layer as every other component (D1, §3.10). |
| i18n | FormatJS / react-intl | 12.x | ICU MessageFormat, CLDR plurals, locale-aware formatting. |
| Sign-in client | Supabase Auth JS client (`@supabase/auth-js`), used on its own | 2.x | Sign-in, sign-up, password recovery, session storage and token refresh against the self-hosted auth server (§3.15). |
| Logging | LogTape (`@logtape/logtape`, `@logtape/redaction`, `@logtape/sentry`) | 2.x | **The** logging facility: leveled, structured and redacted (§3.16). |
| Error and field-performance monitoring | Sentry (`@sentry/react`) | 11.x | Error reports and real-user Web Vitals, under the backend's privacy rules (§3.16, §8.1). |
| Icons | Lucide (`lucide-react`) | 1.x | **The only** icon set (§3.17). |
| Fonts | Inter (`@fontsource/inter`) for English and Rubik (`@fontsource/rubik`) for Arabic; Newsreader (`@fontsource/newsreader`) for the brand's own lines alone, in Latin: the name beside the mark and Eulen's line under its character; all OFL-1.1 | 5.x / 5.x / 5.x | **The only** typefaces, self-hosted from unmodified published files; chosen by the founders (`docs/design/04-type.md`). |

### 2.1 Rules that keep the stack coherent

1. **One primitive layer.** Every interactive component sits on Base UI. A component taken from a Radix-based source is ported to Base UI before it is committed. Mixing Radix and Base UI gives two focus-management systems in one app. Anara's production frontend is the cautionary example: it was observed partway through a migration from Radix to Base UI, with Radix still behind its Slot and AlertDialog components.
2. **One animation engine.** Motion only. GSAP, react-spring, anime.js and per-library engines are not added. CSS transitions and keyframes are allowed for simple state changes and are subject to the same reduced-motion rules.
3. **One component library.** Eulen's own, in `src/components/`. Registries, shadcn/ui's official one included, are sources to port from (§6.2), never a second library installed alongside; a component taken from one replaces a hand-built one only when it matches its quality (D32, §3.3).
4. **No hand-rolled replacements** for anything in §2, and no second library doing the same job (no second toast, table, router, state, form-validation, logging or icon library).
5. **Every backend response is parsed with Zod** at the client-layer boundary. Components never see unvalidated JSON.
6. **Vendors stay behind one module each.** Only `src/lib/auth` imports the sign-in client, and only `src/lib/log` imports LogTape and Sentry. The rest of the app calls those modules, so replacing a vendor rewrites one module, the same principle the backend applies to its identity provider (`EULEN_BACKEND_ARCHITECTURE.md` §32.67). Lint enforces it (§3.14).

### 2.2 Tooling

Development tools, not shipped to users. Checked on npm on 2026-11-21.

| Job | Choice | Line | License |
|---|---|---|---|
| Runtime for the toolchain | Node.js LTS ("Lithium") | 26.x | MIT |
| Package manager | pnpm | 12.x | MIT |
| Unit and component tests | Vitest with jsdom, Testing Library (`@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`) and `@vitest/coverage-v8` | Vitest 5.x; jsdom 31.x; React Testing Library 16.x, user-event 14.x, jest-dom 8.x | MIT |
| End-to-end, visual, accessibility and interaction-performance tests | Playwright Test (`@playwright/test`) with `@axe-core/playwright` | 1.x; 4.x | Apache-2.0; MPL-2.0 (a test tool, used unmodified, never shipped) |
| Type checking | `tsc --noEmit` from TypeScript 7 | 7.x | Apache-2.0 |
| Linting | Oxlint with `oxlint-tsgolint` for type-aware rules, plus two ESLint plugins run through Oxlint: `eslint-plugin-react-hooks`, `eslint-plugin-formatjs`; Stylelint for the stylesheets (§3.14) | Oxlint 1.x; tsgolint 7.x; plugins 7.x, 8.x; Stylelint 18.x | MIT |
| Formatting | Prettier | 3.x | MIT |
| Bundle budgets | size-limit with `@size-limit/file` | 14.x | MIT |
| Font fallback metrics | Capsize: `@capsizecss/core`, `@capsizecss/unpack`, `@capsizecss/metrics` (read at build time and in tests, never shipped) | 4.x | MIT |
| Lab performance | Lighthouse CI (`@lhci/cli`) | 0.16.x | Apache-2.0 |
| Readable error reports | `@sentry/vite-plugin` (uploads source maps at build) | 11.x | MIT |
| Hosting | Railway, Pro plan, EU West (Amsterdam), with its CDN on (§8.3) | — | Service |
| Web server in the image | Caddy (`caddy:2`, pinned by digest) | 2.x | Apache-2.0 |
| Uptime monitoring | Sentry uptime monitors (§8.3) | — | Part of Sentry |

These tools run as GitHub Actions jobs (`.github/workflows/ci.yml`, §2.3): type check, lint, format check, unit tests, build, the bundle budgets and the Playwright browsers; since the application spine (2026-12-04), also the whole app against a real sign-in server in the production image, and Lighthouse CI's lab budgets (§8.1).

### 2.3 Project foundation (2026-11-28)

The project was scaffolded on 2026-11-28 at the founders' instruction, as the first step of the application foundation; how to run and test it is in `README.md`. No screen, component or design-system code is part of it.

**In place:** React, React DOM and TanStack Router (file-based routes, with each route split into its own chunk) on Vite 8 and TypeScript 7 in strict mode; pnpm 12 with `minimumReleaseAge` and an empty `allowBuilds` list (no installed package needs an install script); Vitest with jsdom and Testing Library; Playwright with axe in Chromium, Firefox and WebKit; Oxlint with type-aware rules; Prettier; size-limit with the initial-JavaScript budget. Installed versions are pinned by `pnpm-lock.yaml`. **Baseline of the bare stack:** 81.47 kB brotli of initial JavaScript, against the 250 kB budget (§8.1), measured by `pnpm size` at scaffolding.

**Added with the step that first needs them**, so nothing is installed that no code uses (pnpm's strict graph would otherwise hide it):

| Tool or library | Added with |
|---|---|
| Base UI, Motion, the fonts | the design system (`docs/design/12-design-system.md`). Tailwind CSS, shadcn/ui, `eslint-plugin-better-tailwindcss` and `prettier-plugin-tailwindcss` were never added (D32); Stylelint carries the logical-direction and tokens-only rules (§3.14) |
| FormatJS / react-intl and `eslint-plugin-formatjs` (and with it the translated-text lint rule) | the first user-visible string |
| LogTape, Sentry and `@sentry/vite-plugin` | `src/lib/log` |
| `@supabase/auth-js` | `src/lib/auth` |
| TanStack Query, Zustand, Zod, Streamdown, TanStack Table and Virtual, Lector, Lucide | the first feature that uses each |
| `@testing-library/user-event` | the first interaction test |
| Lighthouse CI | the first screen, so there is a page to measure |

**Added with the Toast preview (2026-11-29, founder instruction):** Base UI, FormatJS / react-intl with `eslint-plugin-formatjs` (the translated-text rule `formatjs/no-literal-string-in-jsx` is on), Lucide, the fonts (Inter and Rubik, `src/styles/fonts.css`), and `@testing-library/user-event`. The Toast is styled with plain CSS over the approved values in `src/styles/tokens.css`, as every later component is (D32), and its motion uses CSS transitions and keyframes (§2.1 rule 2; Motion joined with the button family, below). No dependency runs an install script (`pnpm-workspace.yaml`). The design playground (`src/preview/`, route `/preview`) exists in the development server and in `--mode design-preview` builds, which the end-to-end tests use; a production build compiles it out.

**Sound:** Cuelume (`cuelume`, 0.2.x, MIT), the library that synthesizes Eulen's fourteen cues live with Web Audio (`docs/design/15-sound.md`). Only `src/lib/sound/` imports it; components call `cue()`. A build step ships its MIT notice and the fonts' licences under `third-party/`.

**Added with the button family (2026-11-30, founder instruction):** Motion (`motion`, 14.x), the stack's one animation engine, which animates a button's content change; everything else still uses CSS transitions and keyframes. The playground shows the Toast, the button family, the Dropdown and the Select (Base UI Menu and Select, no new dependency, 2026-11-30), the Input, Textarea, Checkbox and Radio (Base UI Input, Checkbox, CheckboxGroup, Radio and RadioGroup, and a native textarea; no new dependency, 2026-12-01), the Number field (Base UI NumberField; no new dependency, 2026-12-02), the Switch, Slider and Date Picker (Base UI Switch, Slider and Popover, with a month grid written on `Intl.DateTimeFormat` because Base UI has no calendar; no new dependency, 2026-12-02), the Badge, Chip and Avatar (plain elements and Base UI's `useRender`; no new dependency, 2026-12-02), the Card, Announcement and Action Card (plain elements, Base UI's `useRender` and Menu through the Dropdown; no new dependency, 2026-12-03), the Tabs and the Bar Chart (Base UI Tabs, and a chart drawn in HTML and CSS under D30; no new dependency, 2026-12-03) and the sound library.

**Added with profile pictures and presence (2026-12-03, founder instruction):** Zustand (`zustand`, 5.1.x, MIT), the stack's client-state library (§3.5), for the presence store the SSE client feeds; no install script and no runtime dependency of its own beyond React. The SSE client of §4.2 is built (`src/lib/api/sse.ts`, §4.5). Profile pictures need no change to the content security policy: they are fetched through the API with the bearer token and shown from `blob:` addresses, which `img-src 'self' data: blob:` already admits (§8.2).

**Added with the Data Table (2026-12-03, founder instruction):** TanStack Table (`@tanstack/react-table`, 9.3.1, MIT), the stack's table library (§3.7), for the Data Table's sorting, search, filters, selection, column visibility and pagination; it brings `@tanstack/table-core` and `@tanstack/react-store`, and no install script. Its API was verified against the installed 9.3 source and types: `useTable` with `tableFeatures`, the row-model factories and named sort and filter functions. TanStack Virtual is not added yet: every table so far is paged or height-capped, and it joins with the first unbounded list (§3.7). Motion also drives the table's row glide (`docs/design/components/DataTable.md` §Motion). The playground shows the Data Table and the Modal (Base UI Dialog and AlertDialog; no new dependency, 2026-12-03).

**Added with remembering an Announcement's dismissal (2026-12-03, founder instruction; D28):** TanStack Query (`@tanstack/react-query`, 5.108), Zod (`zod`, 4.6), and LogTape (`@logtape/logtape` and `@logtape/redaction`, 2.4), with no install script. They are the API client layer (`src/lib/api/`, §4.5), the first feature module on it (`src/features/announcements/`), and the logging facility (`src/lib/log/`, §3.16), configured in `src/main.tsx`. Sentry and its LogTape sink joined with the application spine (below). Each API was verified against the installed version's types: TanStack Query's `useMutationState`, `onlineManager` and retryer (it pauses retries while offline or hidden), Zod 4's `z.uuid()` and `z.iso.datetime()`, and LogTape's `configureSync`, `redactByField` and `redactByPattern` with `JWT_PATTERN`.

**Added with the application spine (2026-12-04, founder instruction):** `@supabase/auth-js` (2.120), behind `src/lib/auth` (§3.15); `@sentry/react` and `@logtape/sentry` (11.21 and 2.4), behind `src/lib/log` (§3.16), with `@sentry/vite-plugin` (11.21) for source maps; and Lighthouse CI (`@lhci/cli`, 0.16) for the lab budgets (§8.1). None runs an install script. With them: the composition root (`src/main.tsx`, `src/routes/__root.tsx`), the public and signed-in route trees and their guards, the boot script and skeleton (§7.2), the production image (`Dockerfile`, `server/Caddyfile`, §8.3) and its CSP (§8.2), the whole app tested against a real sign-in server (`e2e/auth-server`, `e2e/app`), and the screens of `docs/design/03-ia-map.md` and `18-sign-in.md`. Each API was verified against the installed version's source: auth-js's `AuthClient` options, PKCE storage of the code verifier, `refreshSession`'s handling of a refresh that a tab discards because another tab refreshed first, `signOut({ scope: 'local' })` removing the session before the network call, and the `BroadcastChannel` it signs every tab out through; Sentry 11's `dataCollection` options and `tanstackRouterBrowserTracingIntegration`; LogTape's `getSentrySink` and `withFilter`.

**Decided with the application spine (2026-12-04), under the founders' instruction to deliver it complete:**
- **The account's language is the interface's** while signed in, and the device keeps it for the next visit (`src/lib/i18n/preference.ts`); changing it in Settings saves `preferred_language` to the account, optimistically, as the switches do.
- **Appearance and contrast** can be chosen in Settings for this browser (light, dark or the device's; standard, high or the device's), stored on the device and set before the first paint (§7.2).
- **What the first screen does not need waits for the page to be idle:** Sentry and the toast stack each load once the page has loaded, its first screen has rendered (the router's first `onRendered`, `src/main.tsx`) and the main thread is idle (`src/lib/idle.ts`), so they do not compete with the first screen's code, fonts or LCP (§8.1 B); a first screen that never renders holds them back 5 s at most. Errors and records are held for Sentry until it arrives; toasts are held by the toast manager until a toaster listens (`components/toast/toast.ts`), so neither is lost. The captcha waits longer still: it loads on the student's first touch, click or key press on the page, or when a submit asks for a token (`features/auth/useCaptcha.tsx`, 2026-12-05); loaded at idle, its third-party script, challenge page and widget were most of the sign-in page's lab Total Blocking Time.
- **Start-up runs in several tasks** (`src/main.tsx`, 2026-12-05): after the one-time redirect capture and logging, the sign-in client, the router and the first render each run in a task of their own, and the first render is a React transition, rendered in slices. Run as one task after the static skeleton's first paint, they were most of the first screens' lab Total Blocking Time (§8.1 B): interleaved Lighthouse runs on `/sign-in`, median 117 ms before and 55 ms after, with LCP unchanged. Since 2026-12-13 the first use of the browser's locale data has a task of its own before the first render (`loadLocaleData`, `src/lib/i18n/locales.ts`): the message formatter's first call loads it, about a third of the render's task. And the schemas of modules every page loads first (the route tree's address checks, the API client's error envelope) are built when first used (`lazySchema`, `src/lib/api/zod.ts`), not during module evaluation, where they were the first use of Zod's code and a quarter of that task.
- **Interface sounds start on a click or a key press,** not on the press itself (`lib/sound/sound.tsx`): starting audio builds Cuelume's output and room at once, and on `pointerdown` that would hold back the press's first frame (§8.1 C).
- **Zod parses without compiled parsers** (`src/lib/api/zod.ts`, `jitless`): its compiled parsers need `new Function`, which the CSP refuses (§8.2). Every module takes `z` from there; lint enforces it.
- **The playground's connected specimens use the browser's real sign-in session** (`src/preview/Connection.tsx`), ending §8.2's one exception.

**Added with the foundations (2026-12-04, founder instruction; D32):** Stylelint (`stylelint` 18.1, MIT, dev only, no install script), which enforces the logical-direction and tokens-only rules the plain-CSS components were found not to be held to (§3.14); and Capsize (`@capsizecss/core` 4.1, `@capsizecss/unpack` 4.0, `@capsizecss/metrics` 4.5, MIT, dev only), which computes the metric-matched font fallbacks of §5.3 from the shipped font files (`build-tools/font-fallbacks.ts`, `docs/design/04-type.md` §4). The token module the design system planned is not built: the tokens stay CSS custom properties (§3.3). The root sets `font-synthesis: none` (`04-type.md` §4). A first-paint preload of the language's Regular font was built and withdrawn the same day: measured on Linux Chromium, it gave no LCP gain and, with the fallbacks, doubled the sign-in page's Total Blocking Time (`04-type.md` §4).

**Added with model output's renderer (2026-12-05, founder instruction):** Streamdown (`streamdown` 2.8.1, Apache-2.0), KaTeX (`katex` 0.16.47, `remark-math` 6.0.0, `rehype-katex` 7.0.1, MIT), Shiki's core (`shiki` and `@shikijs/langs` 4.6.0, MIT), `rehype-harden` (1.1.9, MIT) and `mdast-util-from-markdown` (2.1.0, MIT), with `@types/hast` and `@types/mdast` for development; every one already in Streamdown's or its plugins' graph except Shiki's language modules, and none runs an install script. Only `src/features/answer` imports them (and `remark-math` and `rehype-katex`); lint enforces it, and bans `dangerouslySetInnerHTML` everywhere (§3.14). Each API was verified against the installed source: Streamdown's components, plugin order (a plugin's rehype step runs after the given rehype plugins), `useIsCodeFenceIncomplete` and its streaming mode; `rehype-harden`'s URL policy; Shiki's `createHighlighterCore`, `codeToTokens` with `grammarState`, and theme `colorReplacements`. With it: the renderer (§3.6), its playground section and a page of its own for the streaming budget (`/preview/answer-stream`, design-preview builds only), the message-rendering byte budget measured in CI (§8.1 D), and the build's CSS target (§8).

**Added with the chat's components (2026-12-05, founder instruction):** TanStack Virtual (`@tanstack/react-virtual` 3.14.31, with `@tanstack/virtual-core` 3.19.16, MIT), the stack's list virtualizer (§3.7), for the conversation, the first unbounded list (`src/components/message-list/`); no install script and no runtime dependency beyond React. 3.14.32, published on 2026-12-03, was inside `minimumReleaseAge` and was not taken. Its API was verified against the installed source: `useVirtualizer` with `getItemKey` and `measureElement` (each message measured with a `ResizeObserver`, so an answer that grows as it streams is re-measured), `anchorTo: "end"` (prepending earlier messages keeps the message at the reader's scroll offset where it was, and growth while the reader is at the end keeps the end in view), `followOnAppend`, `scrollEndThreshold`, `getDistanceFromEnd`, `scrollToEnd` and `scrollToIndex`. The React Compiler lint marks its hook as incompatible with memoization; the app does not run the compiler, and nothing is memoized around the list. With it, in `src/components/` and the playground, specified in `docs/design/components/`: the Composer, the message parts, attachments, sources, the run status card for Deep research and Council (with the working light, D8) and the Banner. No screen uses them yet.

**Added with the real-backend harness (2026-12-05):** no dependency. A Compose stack that runs `eulen-backend` with a scripted model provider, the conversation engine's test-only driver page (`/preview/engine`, compiled out of production builds) and its tests (`pnpm test:backend`), and a workflow that runs them where the backend's repository can be read (§3.13).

**KaTeX moved to the 0.18 line (2026-12-05, founder decision):** `katex` 0.18.11, past GHSA-238p-pmpm-9mq7 (low; fixed in 0.18.2: an existing prototype pollution could bypass `trust`, which Eulen keeps off). `rehype-katex` 7.0.1, the latest, still declares `katex ^0.16`, so a pnpm override in `pnpm-workspace.yaml` holds its copy to the same version; the tree has one KaTeX. 0.17 changed only an internal API Eulen does not call; 0.18 prefixes KaTeX's internal classes (`rule` is now `katex-rule`). Eulen's styles and sanitizing name only `katex`, `katex-display` and `katex-error`, which are unchanged, so only a test's selector moved. Remove the override once `rehype-katex` declares 0.18.

**Added with the Writer (2026-12-10, founder instruction to deliver the Writer; `docs/design/31-writer-architecture.md`):** Plate (`platejs` 53.5.8, MIT), the stack's rich-text editor (§3.9), which brings `@platejs/core`, `@platejs/slate`, `@platejs/utils`, `@udecode/*` and Slate, and no install script; and jsdiff (`diff` 9.0.0, BSD-3-Clause, no dependencies, no install script), which compares a document's versions block by block and the words inside a rewritten block (`diffArrays`, `diffWords` with `Intl.Segmenter`). jsdiff is a new library for a job nothing in §2 did, **approved by the founder on 2026-12-10**; a hand-written diff would have been a second, untested implementation of a well-solved problem (`CLAUDE.md` §7.3). Only `src/features/writer` imports either. Each API was verified against the installed version's types and source: Plate's `usePlateEditor`, `createPlatePlugin` with `node.isElement`/`isLeaf`/`isInline`/`isVoid`, `render.as`, `rules.break` and `rules.delete`, `overrideEditor` for the normalizer, `useEditorSelector`, and the editor's `api` (`nodes`, `above`, `parent`, `marks`, `isCollapsed`) and `tf` (`toggleMark`, `setNodes`, `wrapNodes`, `unwrapNodes`, `liftNodes`, `mergeNodes`, `withoutNormalizing`, `undo`, `redo`); a leaf plugin renders for any truthy mark value, which is what lets a citation be a mark carrying its passage. jsdiff's `diffWordsWithSpace` ignores `intlSegmenter` and tokenises each Arabic letter as a word (found by `diff.test.ts`), so `diffWords` with the segmenter is used, and a block is shown whole where `Intl.Segmenter` is absent. The API client gained `If-Match` (`RequestOptions.ifMatch`), which the backend allows (§4.1) and a Writer save carries (§4.5).

**Added with the Writer's spreadsheet and slide editors (2026-12-10, founder decision that they come next, before launch; `docs/design/31-writer-architecture.md` §17):** no dependency. The grid's rows and columns are virtualized with TanStack Virtual (§3.7), already in the stack; everything else is Base UI, the house components and plain CSS. The three editors share the document route's chunk: measured by `pnpm size` on the production build, the Writer loaded on demand is 144.38 kB brotli of its 250 kB (§8.1 D), and the first signed-in route 389.94 kB of 400 kB, measured on main with the Reader (#82, #84), Institutions (#83) and the Dashboard (#81). Formula engines under a permissive licence were evaluated on 2026-12-11 at the founder's instruction (`docs/design/research/2026-12-11-formula-engines.md`). None was adopted as it stood: the one maintained, correct pure-JavaScript engine is 117 KB brotli with a single maintainer; the WebAssembly engines need `'wasm-unsafe-eval'`, which the CSP (§8.2) does not allow, and weigh 530 KB or more; HyperFormula, GPL or commercial, is excluded. The founders chose an engine of our own on formulajs (31 §17.9, E1, option C; below).

**Added with the Writer's formulas (2026-12-11, founder decision on E1, option C; `docs/design/31-writer-architecture.md` §17.11):**
- **The dependency.** formulajs (`@formulajs/formulajs` 4.6.1, MIT), pinned exactly. It brings jStat (`jstat` 1.9.6, MIT by its LICENSE file; its package metadata names none) and `bessel` (1.0.2, Apache-2.0). None runs an install script, and 4.6.1 was outside `minimumReleaseAge` when installed.
- **What it does, and what it does not.** It computes only percentiles and quartiles, correlation and regression (`CORREL`, `SLOPE`, `INTERCEPT`), combinatorics (`FACT`, `COMBIN`, `PERMUT`), rounding to a multiple (`CEILING`, `FLOOR`), `ATAN2` and `PROPER`, given clean numbers and text. The statistics over long lists are ours: formulajs takes them as spread arguments, which overflows the call stack for a whole column. The grammar, coercion, comparison, errors, ranges, lookups, conditions, text and dates are ours (`src/features/writer/formulas/`). Its own `SUM` reads numeric text inside a range as a number, which Excel does not, so no collection is left to it. Only `src/features/writer/formulas/functions.ts` imports it.
- **Size.** The engine with formulajs is a chunk of its own, loaded only when the open spreadsheet holds a formula: 33.52 kB brotli (117 kB raw), under the 120 kB of any other chunk (§8.1 D). formulajs declares no `sideEffects`, so its whole module graph, jStat and `bessel` included, is in that chunk and in no other. The Writer's chunk is 145.68 kB of its 250 kB, and the first signed-in route 389.87 kB of 400 kB, measured by `pnpm size` on this change.
- **Security.** The built chunk contains no `eval` or `Function`, so the CSP (§8.2) is unchanged.
- **Verification of the API.** Each function was verified against the installed 4.6.1 source and its results against the corpus. Two behaviours were found this way: `TODAY` returns a `Date`, not a serial, so ours computes the serial; and `SUM` and the statistics coerce text inside ranges, so ours collects their numbers first.

**Added with the workspace's frame (2026-12-16, founder instruction; D41):** Newsreader (`@fontsource/newsreader` 5.3.1, OFL-1.1, pinned exactly, no install script, outside `minimumReleaseAge` when installed), the face of the name "Eulen" beside the mark (`docs/design/16-brand.md` §2.1). **Widened the same day** at the founders' instruction (#111's later work, landed 2026-12-18): Newsreader is the brand's typeface for its own lines alone, the name beside the mark, in the rail and in the public pages' bar, and Eulen's line under its character (the new chat's greeting, a State message's heading beside the character), in Latin only (Arabic keeps Rubik), never interface or reading text (`04-type.md` §1). One file is shipped, its Latin Medium (`latin-500`), 23.6 KB of WOFF2, loaded with the brand's parts (`src/components/brand/brand.css`: the mark, the name, the State message) and swapped in over a system serif, so no text waits for it; its licence ships under `third-party/`. It is not a first-paint font (the interface's faces, unchanged, are what the first paint waits on), but since the public pages' bar shows the name it is fetched there too: measured 2026-12-18 on `/sign-in`, the fonts fetched total 87.1 KB in English (4 files) and 118.1 KB in Arabic (6 files), Newsreader's 23.1 KB among them, within §8.1's 150 KB. With the first signed-in screen the fonts fetched measured 107.2 KB in English and 168.4 KB in Arabic before the widening. The founders keep it as a font, not as drawn outlines, and keep Arabic's sizes as they are (2026-12-16). No other dependency: the rail's collapse, the focus trace (`src/styles/focus-trace.css`, the working light's technique) and the scroll rule are plain CSS and React.

**Added with the marketing site's foundation (2026-12-18, founder decision; §3.2):** TanStack Start (`@tanstack/react-start` 1.170.1, MIT), with the TanStack Router line it is released with (`@tanstack/react-router` 1.171.0) in the site's own package (`site/package.json`, a pnpm workspace package beside the app, which stays the root package). Its tree is MIT apart from build-time tools already in the stack's licences (lightningcss, MPL-2.0, through Vite); nothing in it runs an install script. With it: the site's routes and root document (`site/src/`), English at `/` and Arabic at `/ar`, both pre-rendered; its stylesheet, which imports the app's typefaces and tokens (`site/src/styles/site.css`); its production image and server (`site/Dockerfile`, `site/server/Caddyfile`); its policy and compressed files, written after the build by the app's own build tools (`site/build-tools/server-artifacts.ts`, §8.2); and its tests in Chromium, Firefox and WebKit against that image (`e2e/site`, `pnpm test:site`). Its pages have had their content since 2026-12-26 (`docs/design/38-site-structure.md`); it is not deployed until the conditions in `docs/design/53-site-privacy-and-security.md` §6 and `54-site-legal-texts.md` §6 are met. Measured on that foundation: the one script every page loads (React, the router and Start's client) is 94.0 KB brotli; the site's byte and lab budgets are set with its first page (§9.2).

**Added for the site's hand-drawn ink (2026-12-19, founder instruction, which allowed a dependency for the result):** perfect-freehand (`perfect-freehand` 1.2.3, MIT, pinned exactly, no dependencies, no install script) in the site's package only. It turns a line's points into the outline of an ink stroke whose width eases like a pen's (`site/src/components/ink/ink.ts`), for the pen's marks and the closing's two lines. No other part of the stack draws strokes: an SVG stroke has one fixed width, and hand-rolling the outline would duplicate the library.

**Added with the device check (2026-12-25, founder decision; eulen-backend `EULEN_BACKEND_ARCHITECTURE.md` §32.148):** FingerprintJS (`@fingerprintjs/fingerprintjs` 5.3.0, MIT, pinned exactly, no dependencies, no install script, outside `minimumReleaseAge` when installed). It works out, on the device alone, a value that stays the same for one browser on one device (`src/lib/device-signal.ts`), and is loaded only on an account's first visit to a device, in a chunk of its own (12.9 kB brotli). The parts of it used are the ones it exports without a version promise, hence the exact pin: its own `load` opens a page and sets a handler from strings, which Trusted Types refuse and report, and now and then tells its maker's server that it ran. Checked in Chromium, Firefox and WebKit under this build's own policy: no violation, no request outside, and the same value on a second visit. Its maker's commercial service tells devices apart better, but reads them on its own servers, so it is not used.

**Recorded deviations:**
- Oxlint reserves the plugin name `react-hooks` for its native rules, so `rules-of-hooks` and `exhaustive-deps` run natively and `eslint-plugin-react-hooks` loads under the alias `react-compiler` for the React Compiler rules. It loads and reports under Oxlint (checked on 2026-11-28), so the ESLint fallback in §3.14 is not needed for it.
- Prettier does not format Markdown or `docs/`: those documents keep their hand-maintained tables, and reformatting them would rewrite every table in the repository.
- The router's built-in not-found fallback renders untranslated English, so an unknown address renders nothing until the not-found screen is designed (`src/router.tsx`).

---

## 3. Decisions and rationale

### 3.1 React 19 + TypeScript + Vite 8

TypeScript and Vite are founder decisions (`AIMWARE_CONCEPT.md` §4.13). React is what shadcn/ui, Base UI, Streamdown, Lector, Plate and TanStack all target, so it is the only runtime that lets every other choice below stand. Vite 8 is the current line and is the build TanStack's tooling expects.

### 3.2 TanStack Router as an SPA, not a server-rendered framework

- Eulen is a signed-in workspace authenticated by a bearer token held in the client (§4.1). Server rendering cannot render a user's data without that token, so SSR buys little for the product surface. Anara reached the same conclusion: in its production frontend, the signed-in workspace runs with `ssr: false` behind a server-rendered shell.
- The desktop app is planned on Tauri (`AIMWARE_CONCEPT.md` §4.12), which serves a static bundle. An SPA ships there unchanged.
- TanStack Router gives typed routes, typed search params (URL state for filters, open panels and selected sources survives reload and deep links) and route loaders that prefetch through TanStack Query.
- **The marketing site is TanStack Start, pre-rendered (founder decision, 2026-12-18).** Public pages must be readable by search engines and fast on a first visit, which an SPA's empty document is not. The site lives in the same repository as its own workspace package (`site/`), built and deployed as its own service (§8.3), so the app's build, budgets and releases are untouched by it. Start was chosen over a second framework because it is the same React and the same router (no second router or i18n library, §2.1), and it renders every page to a static file at build time (`prerender`), so the site needs no server-side rendering at request time and Caddy serves it as the app's files are served. Every language has its own address, English at `/` and Arabic at `/ar` (`site/src/locales.ts`), so each can be indexed and shared; the document's `lang` and `dir` are in the pre-rendered HTML. The site is drawn in the app's design system by importing the app's typefaces and tokens (`site/src/styles/site.css`), so the two cannot drift. Prices on the site are never written into it: they come from the backend when a page loads (§4.4).
- **The staff admin is its own single-page app (founder decision, 2026-12-29).** Eulen's staff work at `admin.eulen.ai`, kept apart from the student's app and from Aimware's admin in deployment, session, staff list and secrets. It is a workspace package (`admin/`) on the app's own stack, importing the app's shared components, tokens and typefaces and none of its data or session code, so the app's build, budgets and releases are untouched by it. It has no bearer token: its API is `eulen-backend`'s console service (`eulen/console/`), on the same origin, with a cookie the page cannot read and a token for each change. English only, by the founders' choice (`docs/design/56-admin.md` §8).

**Rejected:** Next.js (server-first model fights bearer auth and Tauri), React Router framework mode (weaker type safety for search params), TanStack Start for the app (SSR cost with no consumer: the signed-in workspace cannot be rendered without the student's token). For the marketing site (2026-12-18): a separate repository (a second copy of the tokens, typefaces, brand and the rules in `CLAUDE.md`, which drift), pre-rendering inside the app's build (it would put public pages behind the app's budgets and releases, and the app's `/` is the new chat), and Astro or another site framework (a second router and component model beside the app's).

### 3.3 Components: Eulen's own, on Base UI, in plain CSS (D32)

**What was built, and is kept (founder instruction, 2026-12-04).** Every component in `src/components/` is Eulen's own React component, specified first in `docs/design/components/` from a measured study of a reference, then built to that spec. Where a component needs focus management, keyboard behavior, ARIA or positioning, it sits on Base UI (menus, selects, dialogs, drawers for the side sheets, tabs, popovers, tooltips, collapsibles for disclosures, checkboxes, radios, switches, sliders, the number field, toasts); where it needs none, it is plain elements (badges, avatars, the field parts, the textarea, the Data Table), with Base UI's `useRender` where a part may render as another element. Each component's stylesheet sits beside it, in plain CSS that reads the design tokens by role.

- **Base UI** stays the only primitive layer (§2.1 rule 1). It was chosen because shadcn/ui's official registry had made it its default primitive layer, with native RTL support (`DirectionProvider`); that reason still holds for anything ported from there.
- **shadcn/ui is not installed** (no `components.json`, no `cn` or `cva`). The founders' earlier decision that it be the exclusive component library, with no native elements (`AIMWARE_CONCEPT.md` §4.13), is superseded: native elements are used wherever they carry the right semantics, as Base UI's own parts do. The official registry remains a source a component may be generated or ported from (§6.2). A generated component replaces a hand-built one only when it demonstrably matches it: the same states, motion, sounds, sliding highlight (D31), both languages and directions, every appearance and both motion settings, judged in the design playground against the component it would replace. Until one does, the hand-built component stands.
- **Tailwind CSS is not used.** About 8,600 lines of component CSS already express every state, appearance, direction and motion setting through tokens and `data-*` attributes, and the parts Tailwind would have added are covered without it: logical properties are plain CSS, container queries are native `@container`, and the logical-direction and tokens-only rules it would have carried are enforced by Stylelint (§3.14). Adding it would give the same components a second way of writing styles, in a codebase whose quality comes from each component's stylesheet reading as one designed whole.
- **Tokens:** colors, type, spacing, radii, elevation, targets and motion are semantic tokens written once as CSS custom properties (`src/styles/tokens.css`, `tokens-color.css`), with light, dark, increased-contrast and forced-colors variants; colors in OKLCH. Every length but the spacing scale is in `rem` from one root ratio (the spacing scale is the same 90% in px, so space holds still as text grows), the root's font size at 90% of the reader's default text size, so the interface scales as one and follows the reader's text-size setting; viewport media queries are written already scaled, and the few `px` values are deliberate (`docs/design/05-layout.md` §1.1). Components use role names (`--color-text-secondary`, `--motion-enter`), never raw colors, durations or easings. There is no generated token module (`docs/design/12-design-system.md` §6). The token **values** come from the founder-approved design direction (`CLAUDE.md` §4.1); this document fixes the mechanism, not the look.

### 3.4 Motion as the only animation engine

Motion covers layout animation, shared-element transitions, gestures, springs and exit animation, and exposes `useReducedMotion`. Animate UI, Sileo and UIArc already build on it, so porting from them does not introduce a second engine. Every animation has a reduced-motion alternative (cross-fade or none), and no animation blocks input.

### 3.5 TanStack Query + Zustand + Zod

- **TanStack Query** owns everything that comes from a REST call: caching, background refresh, invalidation after mutations, optimistic updates with rollback.
- **Zustand** owns client-only state that crosses components (panel layout, composer drafts, the active streaming turn's buffer). Server data is never copied into Zustand.
- **Zod** validates responses and forms. Schemas mirror the backend's Pydantic models and are written from the backend source, never guessed (`CLAUDE.md` §1.1).
- Streaming state (§4.2) lives in a dedicated store fed by the SSE client. When a turn ends, the affected Query caches are invalidated so REST state and streamed state converge.

### 3.6 Streamdown for model output

**As built (2026-12-05, `src/features/answer/`, `docs/design/components/Answer.md`).** Verified against the installed source and in Chromium, Firefox and WebKit under the production policy (`e2e/answer.spec.ts`):
- **Streamdown 2.8** renders blocks through `unified` and `hast-util-to-jsx-runtime` into React elements; its only HTML sink is its Mermaid component, which Eulen never renders (diagrams are the server's pictures). Its own components are styled for Tailwind (a bold run is a `span` that only Tailwind makes bold), so the renderer gives every element its own plain, semantic component; its controls, link-safety modal, caret and animation are off.
- **Sanitizing** is a fixed chain: Streamdown's `raw` (raw HTML parsed into the tree, never passed through), `sanitize` (GitHub's safe schema), `rehype-harden` with pictures shown as their descriptions and blocked links as their words (`text-only`; its default leaves English stubs such as "[blocked]"), then Eulen's own rule, which keeps only absolute `https:`, `http:` and `mailto:` links, since `rehype-harden` also lets `irc:`, `xmpp:`, `blob:` and relative addresses through. Citation markers become their controls after all of it (`sanitize.ts`).
- **Formulas:** `remark-math` and `rehype-katex`, `$$…$$` only, as Streamdown's math plugin (`math.ts`). `@streamdown/math` was dropped in review: it sets no limit on the sizes a formula writes itself, so `\rule{100em}{100em}` or a large negative `\kern` could paint over the interface. KaTeX's `maxSize` holds them to 10 em, and the answer clips what it draws at its own edge (`answer.css`). In the browser, `rehype-katex` parses KaTeX's markup with `hast-util-from-html-isomorphic`, whose browser build writes `template.innerHTML`, an HTML sink the policy's Trusted Types refuse. The build resolves that package to its default build, the same parse5 parser `rehype-raw` already ships, which never touches the DOM (`vite.config.ts`, `withoutHtmlSinks`; a layout it does not know fails the build). KaTeX's fonts are always files, never inlined as `data:` addresses, which `font-src 'self'` refuses (found by the CSP test).
- **Code highlighting:** Shiki's core with its JavaScript regular-expression engine (no WebAssembly, no `eval`), an explicit set of 45 languages (`highlight.ts`), each its own chunk loaded on first use; any other language is plain code. `@streamdown/code` was evaluated and not used: it imports Shiki's full bundle, whose grammars include two over the per-chunk budget (§8.1 D: emacs-lisp 170 KB, wasm 158 KB brotli). A block still arriving is read only at its new lines, from the grammar's state after the last complete one. The theme is Eulen's own: each kind of token is a color role token (`06-color.md` §5.8).
- **Citations:** `MessageResponse.citation_markers` (eulen-backend PR #150) places each marker in `content` in UTF-16 units with the verified citations it names; the renderer swaps each for a sentinel the parser leaves alone, and back into a control after sanitizing, or into its words inside code, a formula or a link. An answer can never forge a sentinel: the private-use characters are replaced in its text first.
- **Direction:** every block is `dir="auto"`; code, formulas and code blocks are `dir="ltr"`; a block's family and sizes follow its resolved direction (`04-type.md` §3).

Streamdown renders markdown that is still arriving (unterminated code fences, half-written tables) without re-parsing the whole message on every delta. It ships sanitization (`rehype-sanitize` / `rehype-harden`), which `CLAUDE.md` §7.4 requires for untrusted model output. Its configuration must keep raw HTML disabled or sanitized, and every rendered block resolves its own direction (§5.2). Code and math rendering added to it must keep code and formulas LTR inside Arabic text. **The client never draws a diagram or a chart inside an answer** (founder decision, 2026-11-23; scope set by D30, 2026-12-03): Streamdown's Mermaid rendering is not used, and a block fenced `mermaid` or `chart` that the backend judges valid shows the two pictures `eulen-backend` draws for it (`POST /v1/diagrams/preview`; light and dark, `docs/design/06-color.md` §5.4), as images, and shows as code until they arrive or where none can be drawn. Interface charts are another matter (D30): a general component such as the Bar Chart, filled with values a page passes in (a usage limit, study activity), is drawn by the client in HTML and CSS with the chart tokens (`docs/design/06-color.md` §5.7), with no chart library and no assumption about what the backend sends.

### 3.7 TanStack Table + TanStack Virtual

Headless, so markup and styling stay ours and RTL is handled by our logical classes. Virtualization is required for any list that can grow without a fixed bound (Library items, sources, usage history). The conversation was the first such list (2026-12-05, §2.3): its virtualizer anchors at the end, as a chat reads, and measures each message as it grows. Shad Table was reviewed and is a pattern reference only: it mixes Table v8 and v9 and has no virtualization.

### 3.8 Lector on PDF.js

Lector is a React layer over PDF.js for viewing, text selection, search and highlights; Anara uses it in production. **`pdfjs-dist` is pinned to the 5.x line** because Lector 3.x declares `pdfjs-dist ^5.5.207` as a peer, while PDF.js itself has moved to 6.x. Consequences:

- Watch PDF.js security advisories. A fix released only on 6.x is an escalation (`CLAUDE.md` §8.1), not something to defer.
- Move to PDF.js 6 only when Lector supports it, as a change to this document.

**As built (2026-12-10, the reader: `docs/design/34-reader-architecture.md`).**

- **Versions:** `@anaralabs/lector` 3.17.2 and `pdfjs-dist` **5.5.207**, both exact. GHSA-hq66-cqwq-w95j (CVE-2026-16633, high, published 2026-08-06: script execution from a malicious PDF) affects `>= 5.6.83, < 6.2.108`, fixed only on 6.x; 5.5.207 is outside its range, and its conditions (PDF.js's scripting enabled, no content policy) do not hold here either. **Founder decision, 2026-12-10 (F1): stay on 5.5.207 until Lector supports 6.x**; moving to 6.x is then a change to this section. Lector's releases are watched for it. Lector 3.17.3 was not taken: it was published within the three-day release age (`pnpm-workspace.yaml`).
- **The build Lector loads:** `pdfjs-dist/legacy/build` (its main-thread code and its worker), which supports every browser of §8's baseline.
- **Configuration** (`src/features/reader/pdfjs.ts`): each document's worker is created through the Trusted Types policy and given to PDF.js with that document, then ended with it (a worker shared through `GlobalWorkerOptions.workerPort` is ended by PDF.js with its first document); `isEvalSupported: false`; `enableXfa: false`; forms are not rendered; `useWasm: false`, because the policy does not allow compiling WebAssembly (PDF.js decodes JBIG2, CCITT and JPEG 2000 in JavaScript instead); CMaps, standard fonts and the JavaScript JPEG 2000 decoder are served from this origin under `/assets/pdfjs-<version>/` (`vite.config.ts`, `pdfjsAssets`), never Lector's default CDN. The content policy is unchanged.
- **Lector is patched** (`patches/@anaralabs__lector@3.17.2.patch`, `pnpm-workspace.yaml` `patchedDependencies`): two `innerHTML = ""` (refused by Trusted Types, which left the text layer unbuilt) become `replaceChildren()`, and two injected `<style>` elements (refused by `style-src`) are removed, their rules shipped in `reader.css`. The patch is version-bound: a Lector upgrade carries it forward or drops it, in the same change.
- **Not used:** Lector's `SelectionTooltip` (it brings `@floating-ui/react`; the reader's selection actions are docked), its dark recolouring of pages, `pdfjs-dist/web/pdf_viewer.css` (255 KB; the text and link layers' rules are in `reader.css`).
- **Measured:** the viewer loads on demand at 157.58 KB brotli of its 200 KB (§8.1 D), and the PDF.js worker (off the main thread) is its own file.
- PDFCN was reviewed and rejected: it generates PDFs rather than displaying them and has no RTL or Arabic support.

### 3.9 Plate, for the Writer

Plate is the Writer's editor (Anara's production frontend migrated to it from TipTap). **As built (2026-12-10, `src/features/writer/`, `docs/design/31-writer-architecture.md` §10):** Plate's core alone (`platejs`), no plugin package: the backend's document model is a flat list of headings, paragraphs, one-level lists and diagrams (and, since 2026-12-23, tables, code, formulas and a bibliography, `docs/design/32-writer.md` §4.9–§4.10), with bold, italic, links and citations on runs (`eulen/workspace/writer_content.py`), and each of those is a few lines of plugin and a semantic element (`schema.tsx`), where the plugin packages' own nodes (indent lists, their marks) would each need translating back. One module (`content.ts`) translates the editor's tree to the backend's content and back, tested both ways; a normalizer holds the tree to the model after any change or paste; every block is `dir="auto"`. It loads with the document route alone, never with the first signed-in route, and is measured against its own budget (§8.1 D).

### 3.10 Base UI Toast (founder decision D1, 2026-11-21)

Toasts use Base UI Toast, from the primitive layer every other component already uses (§2.1 rule 1). It replaces Sonner, which was originally listed here, so the app keeps one primitive layer and one focus-management system.

What it provides, as observed in use and stated in the Base UI Toast documentation (v1.9.0):
- a toast manager callable from anywhere, including outside React;
- one labeled live region, with `priority: 'high'` for urgent announcements;
- in-place updates (`update`, or `add` with an existing id) and promise toasts;
- `timeout` per toast, where `0` means it never closes on a timer (failure toasts, D9);
- `limit` on visible toasts (default 3); older toasts stay mounted and inert rather than removed;
- swipe to dismiss, and F6 to move focus to the stack.

Pausing timers while the stack is hovered or focused is Eulen's requirement (`components/Toast.md`); whether Base UI does it by default is confirmed against the installed version at implementation.

Eulen's behavior, motion and styling on top of it are specified in `docs/design/components/Toast.md`. Sileo was reviewed and rejected: it has no `aria-live` or `role`, so screen readers never announce its toasts, and it uses physical `left`/`right` positioning.

### 3.11 FormatJS / react-intl

ICU MessageFormat is the standard that handles Arabic's six CLDR plural categories (`zero`, `one`, `two`, `few`, `many`, `other`) and named placeholders, which `CLAUDE.md` §5 requires. Formatting goes through `Intl` (numbers, dates, times, relative time, lists). Anara's choice, General Translation, is a hosted service that needs API keys and is rejected.

### How §3.12–§3.17 and §8.1 were decided

Decided on 2026-11-21 by the agent under the founders' explicit delegation ("based on your best engineering and professional judgment"), presented to them for review, and approved by them the same day. The criteria were:
- reliable, actively maintained and production-ready, with a proven track record;
- compatible with this stack and with `eulen-backend`;
- flexible and scalable;
- no unnecessary complexity or dependencies.

Versions, licenses, release dates and weekly downloads come from the npm registry on that date. Behavior claims come from each project's own documentation, cited inline.

### 3.12 Node.js 26 LTS and pnpm 12

**Node.js 26.x ("Lithium")** is the active LTS line (26.13.1, released 2026-11-10, per `nodejs.org/dist/index.json`); 24.x and 22.x are in maintenance. Every tool below accepts it, including Vite 8 (≥ 22.12), Vitest 5, jsdom 31, size-limit 14 and Lighthouse CI (≥ 22.19). It is pinned in `package.json` `engines` and a `.node-version` file that CI reads.

**pnpm 12.x** (MIT; 12.21.0 released 2026-11-21) is the package manager.
- **Strict dependency graph.** Only declared dependencies are linked at the top of `node_modules`, so an import of an undeclared package fails at once instead of working by accident (`pnpm.io/motivation`). Rule 4 above depends on knowing exactly what is installed.
- **Supply-chain controls.** Dependencies' install scripts are disallowed unless listed in `allowBuilds`, and with `strictDepBuilds` (on by default) an unreviewed script fails the install. `minimumReleaseAge` holds back versions published too recently (`pnpm.io/settings/build`, `pnpm.io/settings/dependency-resolution`).
- **Fast, reproducible installs** from a content-addressable store, with workspaces ready for the Tauri app package later.

Required configuration:
- `packageManager` pins the exact pnpm version, and the lockfile is committed. CI installs with a frozen lockfile.
- `minimumReleaseAge: 4320` (three days). Setting it explicitly makes it strict. `minimumReleaseAgeExclude` names a package only for an urgent security fix, recorded in that PR.
- `allowBuilds` lists every package allowed to run an install script. Each addition is reviewed in its PR.

| Alternative | Why not |
|---|---|
| npm 11 (ships with Node) | Hoists every package to the top of `node_modules`, so undeclared imports work silently, and it runs dependency install scripts by default. |
| Yarn 4 | Plug'n'Play breaks tools that expect `node_modules`; in `node_modules` mode most of its advantage is gone. Much smaller adoption (1.4 million weekly downloads of its CLI, against pnpm's 358 million). |
| Bun 1.4 | Fast, but it is a second JavaScript runtime beside the Node the toolchain still needs. |

**Trade-off:** pnpm's symlinked layout occasionally trips a tool that assumes a flat `node_modules`. The documented fallback, `nodeLinker: hoisted`, is used only if a required tool fails, and is recorded here if it is.

### 3.13 Testing: Vitest and Playwright

**Vitest 5.x** (MIT; 5.1.1, released 2026-11-18) runs unit and component tests on Vite's own configuration and transforms, so tests compile exactly like the app, with native ESM and TypeScript.
- **jsdom 31.x** is the test environment.
- **Testing Library** queries by role and accessible name, which doubles as an accessibility check. user-event simulates real input sequences, and jest-dom 8 supplies the matchers (it declares Vitest 5 as its peer).
- **Coverage** comes from `@vitest/coverage-v8`.

Vitest covers:
- the SSE parser against the WHATWG rules (§4.2), reconnection, backoff and `Idempotency-Key` reuse;
- Zod schemas against payloads recorded from the real backend;
- locale formatting: Arabic-Indic digits, the six plural forms and month names (§5.4);
- hooks, and component states, keyboard behavior and ARIA.

Unit tests stub `fetch` directly with Vitest, using a `ReadableStream` body for streams, which gives exact control over chunk boundaries and dropped connections. No mocking library is added.

**Playwright Test 1.x** (Apache-2.0; 1.65.1, released 2026-11-21) is one runner for Chromium, Firefox and WebKit, which gives the WebKit coverage `CLAUDE.md` §9 requires. It runs:
- end-to-end flows against a real `eulen-backend` (`CLAUDE.md` §9);
- the `visual-qa` matrix through screenshot comparison: viewports, light and dark, increased contrast, forced colors where the browser can emulate it, reduced motion, 200% text and RTL;
- accessibility scans with `@axe-core/playwright` 4.x;
- the interaction-performance checks in §8.1.

**The real-backend harness (2026-12-05).** `e2e/backend-stack/compose.yaml` runs a real `eulen-backend`, built from a sibling checkout at the commit the tests are pinned to (`e2e/backend-stack/backend-commit.txt`): its migrations, its API and the `interactive` worker every chat turn runs on, on Postgres with pgvector and Redis (the images and digests `eulen-backend`'s own CI runs), beside the sign-in stack of `e2e/auth-server`. **The model provider is the one test double**, at the external boundary: a scripted provider (`provider/server.mjs`) that speaks the OpenAI-compatible HTTP and SSE shape `eulen/inference/client.py` sends, including the `usage` block the backend meters from and the router's structured call, and streams a known answer of numbered tokens at a fixed pace. With `INFERENCE_API_KEY` set, the same stack calls a real provider instead. `pnpm test:backend` (`playwright.backend.config.ts`, `e2e/backend`) drives the conversation engine through a test-only page (`/preview/engine`, design-preview builds only) and checks sending, streaming, stopping, resuming after a dropped connection, and re-sending a queued submission, against what the backend stores and what it asked the provider for. A dropped connection is a cut link between the page and the API (`e2e/backend/api-link.mjs`), because Playwright's offline emulation leaves an open stream running. A test that needs a second turn puts its account on a paid plan through the backend's own subscription transition (`e2e/backend-stack/plan.py`), since Idle's free session is one turn. CI runs it from its own workflow (`.github/workflows/real-backend.yml`), which needs a read token for the private `eulen-backend` (`EULEN_BACKEND_READ_TOKEN`) and reports itself skipped without one.

| Alternative | Why not |
|---|---|
| Jest | A transform pipeline separate from Vite's, with ESM friction, so tests would compile differently from the app. |
| Vitest Browser Mode | Real-browser component tests, but a second real-browser harness beside Playwright. Revisit if jsdom misses component-level layout bugs. |
| happy-dom | Faster, but jsdom is the more complete implementation of the DOM and focus behavior that accessibility tests depend on. |
| Cypress | No advantage for this stack. Playwright already drives all three engines from one runner, with built-in screenshot comparison. |
| MSW 3 | A stubbed `fetch` covers unit tests with finer control over stream timing, and Playwright's own request routing covers browser tests. |
| Storybook | A second rendering environment to maintain. Component states are tested in Vitest and screenshotted in the real app with Playwright. |

### 3.14 Linting and formatting: Oxlint, Stylelint and Prettier

**The deciding fact.** This stack uses TypeScript 7. typescript-eslint, the type-aware layer under ESLint, supports only `typescript >=4.8.4 <6.1.0` and publishes no plan for 7 (`typescript-eslint.io/users/dependency-versions`, v8.73.0). Oxlint's type-aware linting runs on TypeScript 7 itself ("tsgolint uses the Go implementation of TypeScript 7.0") and supports 60 of typescript-eslint's 62 type-aware rules (`oxc.rs/docs/guide/usage/linter/type-aware.html`).

**Oxlint 1.x** (MIT; 1.94.0, released 2026-11-16; 54 million weekly downloads) is the linter.
- It has 872 rules, including the React hooks rules (`rules-of-hooks`, `exhaustive-deps`), 36 jsx-a11y rules and `no-restricted-imports`, implemented natively (`oxc.rs/docs/guide/usage/linter/rules.html`).
- It is fast enough to run on every save and in every CI job.
- Two ESLint plugins run through its JavaScript plugin support:
  - `eslint-plugin-react-hooks`, which Oxlint lists as known to work, for the React Compiler rules;
  - `eslint-plugin-formatjs`.

**Stylelint 18.x** (MIT; 18.1.0, released 2026-11-20) lints the stylesheets, with built-in rules, no shared preset, and one local plugin for the physical sides a shorthand or a position keyword hides (`stylelint.config.mjs`, `build-tools/stylelint-logical.ts`; `build-tools/stylelint.test.ts` holds every rule to cases it must refuse and allow): formatting is Prettier's, and the rest is held by the browsers and the end-to-end tests. It runs in `pnpm lint`, after Oxlint. A deliberate exception is disabled for its one line with its reason after `--`; a disable without a reason, or one that disables nothing, fails. It joined on 2026-12-04, when the logical-direction and tokens-only rules were found unenforced: they had been assigned to `eslint-plugin-better-tailwindcss`, which reads Tailwind class names and was never added (D32).

What lint enforces:
- **Logical direction only** (Stylelint). No property or value naming a physical side (`margin-left`, `left`, `border-right`, `border-top-left-radius`, `text-align: right`, a transition of `left`, `transform-origin: left`), no shorthand setting the left and right sides differently (`margin: 0 4px 0 8px`, a `border-radius` that does not mirror), and a logical side never takes one physical safe-area inset alone (§5.1; `docs/design/05-layout.md` §6, §9).
- **Tokens only** (Stylelint). No raw color (hex, a named color outside `color-mix()`, a color function), no duration other than zero (custom properties included) and no easing curve (`cubic-bezier()`, `steps()`, `linear()`) in a component's stylesheet; CSS's easing keywords (`linear`, `ease-out`) may be named where a spec names them; only `src/styles/tokens.css` and `tokens-color.css` write them (`docs/design/12-design-system.md` §6). Sizes follow `docs/design/05-layout.md` §2.
- **Translated text only.** No user-visible string literals in JSX, and ICU placeholders and plural rules are checked (`CLAUDE.md` §5).
- **Restricted imports.** No Radix, GSAP, react-spring or Sonner, and no second toast, state, router, table, logging or icon library (rules 1, 2 and 4). The sign-in client is allowed only in `src/lib/auth`, and LogTape and Sentry only in `src/lib/log` (rule 6).
- **Correctness and accessibility.** The jsx-a11y and React hooks rules, and type-aware rules such as `no-floating-promises` and `no-misused-promises`.

**Risk and its containment.** Oxlint's JavaScript plugins are in alpha ("JS plugins are currently in alpha", `oxc.rs/docs/guide/usage/linter/js-plugins.html`). Only the two plugins above depend on them, and none needs type information, which those plugins cannot use yet. Each is confirmed to load when it is installed; `eslint-plugin-react-hooks` was confirmed at scaffolding (§2.3). If one does not, that plugin alone runs under ESLint 10 in a minimal flat config with no type-aware rules until Oxlint supports it, and the exception is recorded here.

**Prettier 3.x** (MIT; 3.10.1) formats TypeScript, CSS and JSON.

| Alternative | Why not |
|---|---|
| ESLint 10 with typescript-eslint | No TypeScript 7 support. Type-aware rules would need a second, older TypeScript installed beside 7, and two compilers can disagree. `eslint-plugin-jsx-a11y` also declares support only up to ESLint 9. |
| Biome 2.6 | One fast tool for both jobs, but its type-aware rules such as `noFloatingPromises` are experimental "nursery" rules, its GritQL plugins cannot see the semantic model, and nothing replaces the FormatJS rules (`biomejs.dev`). |
| Oxfmt 0.79 instead of Prettier | Matches Prettier's output by design, but it is still pre-1.0. Because the output matches, switching later costs almost nothing; revisit at 1.0. |

**TypeScript 7 confirmed.** Type checking uses TypeScript 7's own `tsc`. Oxlint lints types with TypeScript 7. Prettier, Vite, Vitest and Playwright bring their own parsers or transpilers, and `@formatjs/cli` declares no TypeScript dependency. The fallback line in §2 is therefore not needed.

### 3.15 Sign-in: the Supabase Auth JS client, on its own

**What the backend expects** (`eulen/accounts/identity.py`; `vendors/supabase_auth/config/auth.env.example`; `EULEN_BACKEND_ARCHITECTURE.md` §5.2–§6.2):
- **The provider** is self-hosted Supabase Auth, the open-source GoTrue server, at its own auth host. It offers email and password, Google and Facebook sign-in. **Facebook is off in production** until Meta approves the app (founder, 2026-12-27): `VITE_FACEBOOK_SIGN_IN=false` on `web`, with `GOTRUE_EXTERNAL_FACEBOOK_ENABLED=false` on the sign-in server.
- **CAPTCHA:** the auth server itself requires a Turnstile token on sign-up and on password sign-in.
- **Mail links:** email confirmation and recovery land on the client's `/verify` route.
- **Account emails:** the auth server hands every account email to the backend, which sends it with Eulen's own design and words in the student's language (`docs/design/components/AuthEmail.md`, D20). At sign-up the client sends the interface language as `options.data.locale` (`"ar"` or `"en"`); the backend uses it for emails sent before the account exists and saves it as the account's language when the account is created (D23). Real delivery waits for the go-live sequence and acceptance tests in that spec (D24).
- **Tokens:** access tokens last 3,600 s. A refresh token works once and returns a new pair; reusing one outside a 10 s window revokes the whole session (`supabase.com/docs/guides/auth/sessions`).
- **The backend** only verifies RS256 or ES256 tokens against the JWKS endpoint. It never sees the client library.

**`@supabase/auth-js` 2.x** (MIT; 2.119.2, released 2026-11-19; 71 million weekly downloads) is the sign-in client. It is used on its own (`new AuthClient({ url })`, as its README documents), not through `@supabase/supabase-js`.
- **It speaks the auth server's own API:** password sign-up and sign-in with `captchaToken` (present in its type definitions for both calls), OAuth with PKCE, email-link verification and password recovery.
- **It refreshes tokens before they expire**, coordinating refreshes itself and relying on the server's reuse window for races between tabs. Its custom `lock` option is deprecated and will be removed in v3, so it is not used.
- **It accepts a custom asynchronous storage adapter**, which the Tauri app will need for the operating-system keychain.
- **It is small:** about 24 KB gzip for the whole package, tree-shakable, with one runtime dependency (`tslib`).

Required configuration:
- **`flowType: 'pkce'`.** An OAuth redirect returns a one-time code, valid for 5 minutes and exchangeable once, in the same browser (`supabase.com/docs/guides/auth/sessions/pkce-flow`). Tokens never appear in a URL (§4.1).
- **`autoRefreshToken: true`** (the default). Automatic refresh pauses in hidden tabs, so `src/lib/auth` also refreshes on demand whenever a stale token is requested.
- **`persistSession: true`**, with the provider's default browser storage (§4.1). No cookies: the backend's CORS forbids credentials.

Integration rules:
1. **One module.** Only `src/lib/auth` imports the library (rule 6, enforced by lint). It exposes a fresh access token, session state, sign-up, sign-in (password, Google, Facebook), sign-out and recovery.
2. **Token use and failure.** The API client asks for a fresh token on every request.
   - On a `401`: one forced refresh, then one retry.
   - If the refresh fails: the signed-out state, back to sign-in with the current location kept.
   - SSE reconnects refresh first (§4.2).
   - There is never a retry loop on an authentication failure.
3. **CAPTCHA.** The Turnstile token is passed as `captchaToken` on sign-up and password sign-in.
4. **Business rules come from the backend.** For example, the email-verification gate arrives as its `email_unverified` error code. The client never decodes the token to apply one (§4.4).
5. **Tokens are never logged.** LogTape redaction and Sentry's data-collection settings both exclude them (§3.16), under the mandatory token-protection requirements in §8.2.

**Security trade-off.** Browser storage is readable by any script running on the origin, so a cross-site scripting bug could steal a refresh token. The stack already requires the mitigations:
- a strict CSP and sanitized rendering of model and user content (§3.6, `CLAUDE.md` §7.4);
- 1-hour access tokens;
- single-use refresh tokens, whose reuse revokes the session.

The two alternatives are worse. Memory-only storage would sign students out on every reload, and cookie sessions are ruled out by the backend.

| Alternative | Why not |
|---|---|
| `@supabase/supabase-js` | The same auth code, plus database, storage, realtime and functions clients. The backend's architecture forbids the client from using those: all data goes through the backend (`EULEN_BACKEND_ARCHITECTURE.md` §32.3). It adds weight and a misuse path. |
| `oidc-client-ts` 3.5 with `react-oidc-context` | Standard OIDC code-and-PKCE against Supabase Auth's OAuth 2.1 / OIDC server. First-party password sign-in with Turnstile, sign-up, recovery and email verification are not OIDC flows, so auth-js would still be needed. Last release March 2026. |
| `oauth4webapi` 3.8 | Excellent standards primitives, but session storage, refresh scheduling and multi-tab handling would be hand-rolled (rule 4). |
| `@axa-fr/react-oidc` | Low adoption (36,000 weekly downloads). |

**Vendor coupling.** auth-js is specific to Supabase Auth. Rule 6 contains that coupling: if the backend changes provider (three configuration values on its side), the frontend rewrites `src/lib/auth` only.

### 3.16 Logging and error monitoring: LogTape and Sentry

**Requirements:**
- one logging facility (`CLAUDE.md` §7.3);
- tokens and credentials are never logged (`CLAUDE.md` §7.4);
- unknown stream events are reported through it (§4.2);
- Sentry is Eulen's single error-monitoring system, with personal-data and credential scrubbing (`EULEN_BACKEND_ARCHITECTURE.md` §32.17; the backend runs `sentry-sdk` with `send_default_pii=False`, no request bodies and a denylist scrubber, `eulen/observability/sentry.py`).

**LogTape 2.x** (MIT; 2.4.2; zero dependencies; about 20 KB gzip whole, tree-shakable) is the logging facility. It provides hierarchical categories (`["eulen", "api"]`, `["eulen", "stream"]`), levels, structured fields, sinks and filters, plus an official redaction package (`@logtape/redaction`) and Sentry sink (`@logtape/sentry`). `src/lib/log` wraps it, and the rest of the app logs only through that module.
- **Sinks:** in development, the console from debug up. In production, the console from warning up, and errors to Sentry through `@logtape/sentry`.
- **Correlation:** every failure log carries the failing response's `X-Correlation-ID`, so a report leads straight to the backend's log lines for the same request.
- **Redaction:** fields named like tokens, authorization, passwords, emails or cookies are removed. Message text, document content and model output are never passed to the logger at all.

**Sentry, `@sentry/react` 11.x** (MIT; 11.16.0), with this required configuration:
- **Data collection off.** Every `dataCollection` category is turned off: user information, cookies, HTTP headers and HTTP bodies. Sentry 11 collects all of them by default (`docs.sentry.io/platforms/javascript/guides/react/configuration/options/`), and headers carry the bearer token.
- **No Session Replay.**
- **`tracePropagationTargets: []`.** The backend's CORS allowlist (§4.1) has no `sentry-trace` or `baggage` header, so any propagation would break API requests. Sentry's documentation states the default inconsistently, so it is set explicitly.
- **Scrubbing.** `beforeSend` and `beforeBreadcrumb` apply the same denylist as the backend. Breadcrumbs keep route names and request methods and paths only, with no query strings, bodies or headers.
- **Sampling.** `tracesSampleRate` is 0.1 in production, for the field Web Vitals in §8.1, and is set through configuration. Route names are parameterized, so no IDs appear.
- **DSN, release and source maps.** The DSN comes from the build environment, and no DSN disables reporting, as on the backend. Release and environment match the backend's naming. `@sentry/vite-plugin` uploads source maps at build so stack traces are readable.
- **CSP.** `connect-src` allows the Sentry ingest host.
- **Cost.** Frontend events count toward the existing Sentry plan, under the spike protection and spend cap already configured for the backend (`EULEN_BACKEND_ARCHITECTURE.md`, cost table). Lowering the sample rate needs no code change.

| Alternative | Why not |
|---|---|
| pino | Server-first; its browser build is a reduced API. |
| loglevel | No structured fields; last release September 2024. |
| consola | Built around console formatting; last release March 2025. |
| A hand-written console wrapper | `CLAUDE.md` §7.3 prefers maintained dependencies, and it would re-implement levels, sinks and redaction. |
| Sentry's own logging API only | Ties every log call to one vendor's API and quota. LogTape keeps logging vendor-neutral, with Sentry as one sink. |
| A new backend endpoint for client errors | Duplicates what Sentry, already chosen by the backend, does. |

### 3.17 Icons: Lucide

**`lucide-react` 1.x** (ISC; 1.77.0, released 2026-11-20; 144 million weekly downloads) is the only icon set.
- **Consistent drawing.** It uses one 24 px grid and one stroke style, and the stroke width is a prop, so a design token can match it to the type weight.
- **Only what's used ships.** Icons are imported one by one.
- **It fits shadcn/ui.** It is shadcn/ui's default icon library: the CLI's icon migration supports Lucide, Tabler, Hugeicons, Phosphor and Remix Icon (`ui.shadcn.com/docs/cli`), and Lucide needs no conversion.

Rules:
- **Imports and sizing.** Icons are imported individually, with size and stroke from tokens.
- **Direction.** Directional icons (back, forward, chevrons, progress) mirror in RTL from one shared list (§5.1).
- **Accessibility.** Decorative icons are hidden from assistive technology, and icon-only buttons carry a label.
- **Brand marks.** The Google and Facebook marks on sign-in buttons use those providers' official assets under their brand rules, not the icon set.

**Trade-off:** Lucide has no filled style, so a selected state is shown by color, weight or a background instead. That suits the restraint of "Quiet Editorial".

| Alternative | Why not |
|---|---|
| Tabler (MIT) | The strongest alternative: a larger set with filled variants. Lucide wins on shadcn/ui's defaults and a far larger ecosystem (144 million weekly downloads against 5.5 million). |
| Phosphor (MIT) | Six weights, but its last release was in May 2025. |
| Hugeicons (free set, MIT) | The free set is a subset; the full library is paid. |
| Radix Icons | Legacy in shadcn/ui, with a small 15 px set. |

---

## 4. Backend compatibility constraints

These are read from the `eulen-backend` source on 2026-11-20. Re-read the source before building on them (`CLAUDE.md` §1.1, §7.1).

### 4.1 Authentication: bearer token, never cookies

- Every route except a short public list requires `Authorization: Bearer <token>` (`eulen/accounts/dependencies.py:147`, `PUBLIC_PATHS` at line 79).
- The token is a short-lived access token issued by the identity provider and refreshed by the client against that provider. The backend mints no session credential of its own (`dependencies.py:151–153`). The launch provider is Supabase Auth, reached as a generic OIDC issuer; the backend has no Supabase SDK (`eulen/accounts/identity.py:135–140`).
- CORS has `allow_credentials=False` (`eulen/security/headers.py:169`). Cookies are not used and must not be introduced.
- Requests may only send the headers in `ALLOWED_HEADERS` (`headers.py:79–87`): `Authorization`, `Content-Type`, `Idempotency-Key`, `If-Match`, `Last-Event-ID`, `X-Device-Signal`, `X-Turnstile-Token`, plus CORS-safelisted headers such as `Accept-Language`. A new header needs a backend change first.
- The exposed response headers are `X-Correlation-ID`, `Retry-After` and `Content-Language` (`headers.py`, `cors_middleware`). Show the correlation id as a copyable reference in error states (`CLAUDE.md` §4.3); the client waits as long as a `429`'s `Retry-After` asks (§4.5). `Content-Language` names the language of the text a response resolved (the account's, or `Accept-Language` before the account is known, so not necessarily the interface's), and only on responses that hold such text (eulen-backend `eulen/accounts/content_language.py`); the client marks that text's language and direction from it, never from its letters.
- Token storage and refresh follow the identity provider's mechanism. Tokens are never logged, never written into URLs and never persisted anywhere else (`CLAUDE.md` §7.4).
- The client that obtains and refreshes tokens is `@supabase/auth-js`, used on its own with the PKCE flow and wrapped by `src/lib/auth` (§3.15).

### 4.2 Streaming: a custom fetch-based SSE client

The backend streams over **SSE only, never WebSocket** (`eulen/chat/router.py:695–697`).

**Why not `EventSource`:**
1. It cannot send an `Authorization` header, and auth is bearer-only.
2. It only issues `GET`. Sending a turn (`POST /threads/{thread_id}/messages`, `router.py:363`), editing a message (`PATCH /messages/{message_id}`, `router.py:422`) and regenerating (`POST /messages/{message_id}/regenerate`, `router.py:452`) return their SSE stream as the response to a `POST` or `PATCH`.

**Why not the Vercel AI SDK's `useChat`:** it expects its own stream protocol. Eulen's stream has its own event vocabulary (below), queueing (`accepted`, `waiting`), shared-thread activity and a separate notification channel, none of which that protocol models.

**Wire format** (`eulen/chat/streaming.py:286–296`): each event is

```
event: <kind>
id: <redis stream id>      (present once the event has been stored)
data: <JSON, UTF-8, not ASCII-escaped>

```

Idle periods carry the comment `: keep-alive` every 15 seconds (`streaming.py:304–311`).

**Event kinds** (`EventKind`, `streaming.py:64–269`): `queued`, `grounding`, `attachments_pending`, `delta`, `reasoning`, `course_context_missing`, `deep_research_suggested`, `skills`, `usage`, `budget`, `research_progress`, `research_trail`, `research_trail_reset`, `council_trail`, `council_progress` (both since D40, which retired `council_stage`), `notification`, `accepted`, `waiting`, `stopped`, `withdrawn`, `turns`, `follow_ups`, `presence`, `presence_snapshot`, `picture`, `presence_refresh` (internal to the backend's presence inboxes, never sent to a client), `diagrams`, `done`, `error`. **Terminal** kinds: `done`, `error`, `stopped`, `withdrawn` (`streaming.py:299–301`).

**SSE routes:**

| Route | Method | Purpose |
|---|---|---|
| `/threads/{thread_id}/messages` | POST | Send a turn; the response is that turn's stream. |
| `/messages/{message_id}` | PATCH | Edit a message: forks the thread and streams a new answer, same stream shape (`router.py:422–449`). |
| `/messages/{message_id}/regenerate` | POST | Another answer; same stream shape. |
| `/generations/{generation_id}/stream` | GET | Reattach to a generation, exclusive of `Last-Event-ID` (`router.py:629–654`). |
| `/threads/{thread_id}/activity` | GET | A thread's running and queued turns; first event is a `turns` snapshot (`router.py:570–598`). |
| `/events` | GET | The user's notification stream, resumable (`router.py:685–727`). |
| `/deep-research/{run_id}/stream` | GET | A Deep research run, for its student alone (eulen-backend #195, `agent/router.py`): its activity trail (`research_trail`, `research_trail_reset`), `research_progress` once a round, then the delivered report as `delta`s and `done`, `stopped` or `error`. Followed as a turn's stream is (`turnStream`, a terminal event ends it); a page opening on a running run reads `GET /v1/deep-research/{id}/trail` first and follows this from its beginning, ignoring every step at or below the read's `last_seq`, applying only the next position and reading the trail again on a jump (`src/features/research/`, 2026-12-15). On `done` the message it names is the report: the `delta`s before it may be missing or partial. |
| `/presence/stream` | GET | The presence of everyone the student may see (`eulen-backend` §16.6, `agent/router.py`): a `presence_snapshot` first unless resuming, then each `presence` change, and a fresh `presence_snapshot` whenever who the student may see changes (a group gains or loses a member, the plan starts or stops including study groups), which replaces the last, and `picture` when an operator removes a person's picture; resumable. Holding it open is what makes the student present. |

Send, edit and regenerate all take an `Idempotency-Key` header. A repeated key is the same submission, never a second one (`router.py:375–377`, `conductor.py:451–452`).

**Required client behavior:**

1. Use `fetch` with `Authorization`, `Accept: text/event-stream` and an `AbortController`. Parse the body with a `TextDecoderStream` according to the WHATWG event-stream rules: multi-line `data:`, `id:`, `event:`, comment lines, CR/LF/CRLF line endings, and chunks that split anywhere.
2. Record the last `id:` seen per stream.
3. On a dropped connection:
   - **Once a generation exists**, reconnect to `GET /generations/{generation_id}/stream` with `Last-Event-ID: <last id>`.
   - **While a submission is still queued** (`accepted`, `waiting`; these events carry no `id:` and there is no generation yet), re-send the same `POST` or `PATCH` **with the same `Idempotency-Key`**. The backend returns the existing submission and follows it again from `accepted`.
   - **Never re-send without the key, or with a new key**: that submits a new turn.
   - For `/threads/{thread_id}/activity`, `/events` and `/presence/stream`, reconnect to the same `GET` route with `Last-Event-ID`. The presence stream resumes exactly after it while the backend's inbox still holds it, and otherwise opens with a fresh `presence_snapshot`, so the client always ends with the current state.
4. Validate each event's `data` with a Zod schema per kind. An unknown kind is ignored and reported through the logging facility; it must not crash the stream, since the backend may add kinds.
5. On a terminal kind, a **turn or generation stream** (send, edit, regenerate, `/generations/{generation_id}/stream`) is finished: stop and do not reconnect. The **`/events`** stream also closes after a terminal event so the client "reconnects on its own terms" (`router.py:703–704`, `722–723`): reconnect it with `Last-Event-ID`, because it is the user's long-lived notification channel.
6. Treat keep-alive comments as liveness. A connection silent well beyond the 15-second keep-alive interval is considered dead and reconnected.
7. Reconnect with bounded exponential backoff and jitter. Refresh the access token before reconnecting after a `401`. Cancelling a generation is `POST /generations/{generation_id}/cancel` (`router.py:657`); aborting the fetch only closes our connection and does not stop the turn.
8. Stream `error` events carry `code` and optional `details`, **no copy** (`streaming.py:770–781`). The client's message catalog must hold user-facing text for every stream error code, in both languages.

**Where the `generation_id` comes from** (read from the backend's source with the conversation engine, 2026-12-05): no event of an answer's stream carries it. A turn's stream opens with `accepted { request }`, a `TurnRequestResponse` whose `generation_id` is set once the turn has started: at once, or, for a queued submission, in a second `accepted` as it starts. One that starts while the connection is down is read from `GET /v1/turn-requests/{request_id}` (or `turns.running` on `GET /v1/threads/{id}` and the activity stream). With it come `question_message_id` and `answer_message_id`, the messages the turn wrote (eulen-backend #241): the client matches a live turn to its stored messages by these alone, never by their words or times. A regeneration's question is a new message with the same words. `accepted` and `waiting` carry no `id:`; every event of the answer does, and those ids resume `GET /v1/generations/{generation_id}/stream`. Re-sending the same key while the answer runs replays it from its start (the submitting routes ignore `Last-Event-ID`), so once any answer event has been seen the client reattaches rather than re-sends. A reconnection after a terminal event is never made: the backend would hold it open with keep-alives.

### 4.3 HTTP errors

Every typed failure has the envelope `{ "error": { "code", "message", "details" } }` (`eulen/accounts/errors.py:359–387`).

- `code` is stable. Branch on it.
- `message` is authored copy already resolved to the user's language, or `null` where there deliberately is none (for example a bare `429`). Show it when present. When it is `null`, use the client's own catalog entry for the code, never a raw code.
- `details` holds machine facts such as a limit window and its reset instant. Render instants in the user's time zone with `Intl`; never parse `message` for data.
- The backend resolves error language from `users.preferred_language`, falling back to `Accept-Language` before the account is known (`errors.py:434–450`). The client sends `Accept-Language` matching the active UI locale.

### 4.4 Business rules stay on the server

Plans (Idle, Plus, Pro, Max), entitlements, usage limits and capability availability are rendered from what the backend reports. The client never recomputes them (`CLAUDE.md` §1.1).

**Public prices (2026-12-18, eulen-backend #201).** A page with no session (the marketing site's pricing) reads `GET /v1/plans`: no credential, the plan-level half of `GET /v1/capabilities` built by the same function (`PlansResponse`: `plans`, `default_interval`, `reasoning`, `costs`, `tiers`, `tier_limits`, `deep_research_runs_per_5d`), so the two can never describe a plan differently. Prices come from Stripe and are never written into the site; the page reads them when it loads. The backend asks Stripe at most once per process a minute, sends `Cache-Control: public, max-age=60` to match, and counts each address (`429 rate_limited` with `Retry-After`); a broker it cannot reach answers `503 billing_unavailable`. A plan Stripe could not price is left out of `plans` rather than guessed, as on `/v1/capabilities`, so a page must hold a plan whose matrix is listed but whose price is not. Verified against a running backend from the site's origin on 2026-12-18. No client reads it yet: its schema and query arrive with the pricing page.

### 4.5 The client layer, as built (2026-12-03)

`src/lib/api/` implements §4.1–§4.3: REST calls, bytes, uploads and the §4.2 SSE client. Its public surface, from `src/lib/api/index.ts`:

- **`createApiClient({ baseUrl, tokens, language, deviceSignal? })`** returns an `ApiClient` with four methods, all under the rules below:
  - `request({ method, path, body?, schema, idempotencyKey?, signal? })` resolves with the body parsed by `schema` (a `z.undefined()` for a `204`) or rejects with an `ApiError`, or with the caller's abort reason;
  - `untilAnswered(send, { patienceMs })` (`untilAnswered.ts`, 2026-12-31) sends a request whose answer a model writes again, under the same `Idempotency-Key`, while the backend is still at work on it (our time limit passed, `too_many_actions`, or `rate_limited`, waiting as long as its `Retry-After` asks): making cards, feedback, a suggestion. Such a request also names its own `timeoutMs` where the student waits for it, since 15 s is shorter than the work;
  - `requestPage(…)` is `request` for a list the backend pages by header (`eulen/services/pagination.py`, the Library first): it resolves with `{ body, nextCursor }`, the opaque cursor of the next page from `X-Next-Cursor` (exposed to browsers by the backend's CORS), or `null` on the last page (2026-12-08, `docs/design/25-library-architecture.md` §6);
  - `requestBytes({ path, accept, signal? })` resolves with the body as a `Blob` of the server's type — a profile picture, which a feature turns into a `blob:` address (§8.2). It uses the browser's HTTP cache as the server directs; pictures are `private, no-cache` with an `ETag`, so a kept copy is revalidated (`304`) and a removed one is `not_found`;
  - `upload({ method, path, body, schema, onProgress?, idempotencyKey?, signal? })` sends a file as the request body over `XMLHttpRequest`, the one browser API that reports upload progress, and parses the JSON answer; an attempt is abandoned only after 15 s without progress, so a slow link is not a timeout;
  - `stream({ path, onEvent, onStatus?, lastEventId?, idleTimeoutMs? })` follows a long-lived SSE stream (`sse.ts`, below) and returns `{ close(), lastEventId }`;
  - `turnStream({ target, onEvent, onStatus?, isTerminal, idleTimeoutMs? })` follows a turn's stream (2026-12-05): `target()` is asked before every connection and names its method, path, body and `Idempotency-Key` (a `POST` or `PATCH` that submits, or a `GET` that resumes, the only kind sent `Last-Event-ID`); a rejection of `target()` is a failed connection, closed only by an `ApiError` no retry can clear; the event `isTerminal` names is delivered, and the stream then reports `closed` with no error and never reconnects.
- **`AccessTokenSource`** is the seam to sign-in: `getAccessToken()` (a current token, or `null` when signed out) and `refreshAccessToken()` (after a `401`; `null` when the session ended). `src/lib/auth` implements it (§3.15); the client asks for a token on every request and keeps none. After a `401` it refreshes once and tries once more; a second `401`, or a failed refresh, is `signed_out`, never a loop.
- **Headers:** `Authorization`, `Accept` and `Accept-Language` on every request, `Content-Type` with a body, `Idempotency-Key` when given (kept on every retry), `X-Turnstile-Token` when a security check's token is given (`turnstileToken`, the proof the backend asks for before it creates an account from a connection it is wary of, `captcha_required`; `docs/design/23-settings-account.md` §6, 2026-12-07), `X-Device-Signal` with a `request` while the client's `deviceSignal` gives one (the same §6, 2026-12-25), `Last-Event-ID` on a stream that has seen one; nothing outside `ALLOWED_HEADERS` and the safelisted ones, and `credentials: "omit"`.
- **`If-Match`** (2026-12-10): `request({ ifMatch })` sends the version a write was made against; a Writer save names its document's `version`, refused `409 version_conflict` once another write moved past it (`docs/design/31-writer-architecture.md` §7.4).
- **`ApiError`** has a `kind` (`http`, `network`, `timeout`, `invalid_response`, `signed_out`), the `status`, the backend's `code`, `serverMessage` (with `serverMessageLanguage`, from `Content-Language`) and `details` when the body is the §4.3 envelope (`null` otherwise, as for a validation `422`), the `correlationId` from `X-Correlation-ID`, and `retryable`. `isRetryable` and `isAbortError` classify a rejection.
- **Retries** (`retry.ts`): three attempts per request with full-jitter backoff (up to 400 ms, then 800 ms, capped at 5 s) and a 15 s limit per attempt — the body's arrival included — for network failures, timeouts, `408`, `500`, `502`, `503` (not `billing_unavailable`), `504`, and `429` only as the bare `rate_limited`. A `GET`, `PUT` or `DELETE`, or a `POST`/`PATCH` with an `Idempotency-Key`, is retried; a rate-limited request of any method is, since it was refused before any work. `Retry-After` is honoured up to 30 s (the backend exposes it to browsers, eulen-backend #138); a longer wait ends the retries. Work that keeps trying in the background spaces further rounds with `backgroundDelay` (5 s doubling to five minutes, `BACKGROUND_ROUNDS` = 6).
- **The token source** is `src/lib/auth` (2026-12-04): `getAccessToken` returns the stored session's token, refreshed first if it is within the library's expiry margin; `refreshAccessToken` forces a refresh, takes another tab's fresh pair when that tab refreshed first, and signs this device out when the server refuses. When the sign-in server cannot be reached, both reject with an `ApiError` of kind `network`: the session stands, a request fails as a connection failure, and a stream waits and tries again (below).
- **The SSE client** (`sse.ts`), built with presence (2026-12-03), implements §4.2 for the long-lived `GET` streams: `fetch` with the bearer token and `Accept: text/event-stream`; the WHATWG event-stream rules (CR, LF and CRLF endings split anywhere, comments, multi-line `data`, `id` without NUL, `retry` with digits only, unknown fields ignored, an unfinished event discarded); the last `id` sent back as `Last-Event-ID` on every reconnection; a connection silent for 45 s, keep-alives included, replaced; reconnection after a drop, a stall or the server ending the stream with full-jitter backoff from 1 s doubling to 30 s (or the server's `retry:`, or its `Retry-After`), sooner when the device comes back online; one forced token refresh after a `401`, tried again after a backoff when the sign-in server cannot be reached; and a stop, reported through `onStatus` as `closed` with the error, on a refusal no retry can clear. It does not interpret events: each feature parses its own with Zod and ignores kinds it does not know (§4.2 item 4). The turn streams' reconnection rules (§4.2 item 3) are the conversation engine's (below), on `turnStream`.
- **Logging:** a request that finally fails is logged once, at warning, through `src/lib/log` with its method, path, kind, status, code, attempts and correlation id; a stream that stops, likewise; never a token, header map, body or response object.
- **`ApiProvider` and `createQueryClient`:** the React context for the client and the TanStack Query cache. Queries and mutations default to no TanStack retry, because the client already retries; a feature that keeps trying in the background opts in, as `useDismissAnnouncement` does.

Feature modules on it: `src/features/announcements/` (a dismissal written in the background), `src/features/preferences/` (the account's Sounds and Reduce motion, written optimistically and undone with a failure toast, `09-motion.md` §5), `src/features/people/` (pictures fetched into `blob:` addresses and freed with the cache, the account's own picture uploaded with progress and removed, and presence followed live in a Zustand store; `docs/design/components/Avatar.md`) `src/features/study-groups/` (the members a student is shown beside), `src/features/exports/` (a report's file asked for, followed by the workspace until it is ready, then downloaded), `src/features/writer/` (documents saved against their version with `If-Match`, Eulen's suggestions, revisions; `docs/design/31-writer-architecture.md`) and `src/features/conversation/` (below).

**The conversation engine** (`src/features/conversation/`, 2026-12-05, founder approval) is chat's functional layer, built before its screens:
- **Contract** (`api.ts`): Zod schemas for threads, the active path of messages (with each answer's `citation_markers`: where each citation marker stands in its text and the verified citations it names, added by eulen-backend PR #150 for the renderer, §3.6; a response without them parses as none), turn requests and the `turns` snapshot, and one discriminated union for every event a turn's stream carries; an unknown kind is ignored and logged, data in the wrong shape is logged and dropped. Requests for listing (cursor pages), reading, opening, renaming and deleting threads, reading and withdrawing a submission, and cancelling an answer.
- **A live turn** (`turn.ts`): a pure reducer from events to state (`submitting`, `waiting`, `preparing`, `answering`, then `done`, `stopped`, `withdrawn` or `failed`; a length-capped answer, `error { code: "output_truncated" }`, is `done` and `truncated`), and `followTurn`, which decides each reconnection: the answer's stream after the last event once its `generation_id` is known; else, once `accepted` named the submission, its record (`GET /v1/turn-requests/{id}`) to learn whether its answer started; else the same submission with the same key. No submission is sent twice and no word is shown twice. Stopping cancels a started answer (`POST /v1/generations/{id}/cancel`), withdraws a waiting submission (`DELETE /v1/turn-requests/{id}`, and cancels instead if it started in between), and a stop asked for before `accepted` is carried out once it arrives.
- **React** (`conversation.tsx`): `ConversationProvider` keeps the live turns in a Zustand store and closes every stream when it unmounts (leaving stops following, never the turn). The chat screens mount it at their own layout route, inside `SignedInScope`, so the engine and its schemas load with chat's route chunk and never with the first screen: mounted in `SignedInScope` itself, it added 4 kB of brotli JavaScript and its schema construction to `/sign-in`'s first paint, and that page's Total Blocking Time went over its 200 ms budget once on `main` (205 ms, 2026-12-05). `useConversation()` sends, edits, regenerates (named by the student's own message, as the backend requires), stops and dismisses; each submission gets its own `crypto.randomUUID()` key. `useThread(id)` reads the thread, follows its activity stream into the cached `turns`, and follows every running turn live, including one started in another tab or by a study group member. Each submission is followed once: the activity stream can name a turn this tab sent before its own stream's `accepted` does (the backend publishes the snapshot inside the submission), so while a submission of this tab is still unnamed in a thread, a running turn the thread names is held, not followed; once the submission is named, the held turn is dropped if it is that submission and followed if it is another (and still running), and if the submission ends unnamed it is followed then. No second stream replays the answer, and no turn shows twice (found by the real-backend tests, 2026-12-05). A turn that finished here is not followed again while the thread still names it running for a moment. A finished turn hands over to its thread, which is read again; one with something to tell (a failure, an answer cut at its length limit, a message removed by someone else) stays, with why, until dismissed.
- **Copy** (`failures.ts`): `turnNotice` gives the backend's own message where an HTTP refusal carried one, and otherwise the catalog's words for every code a turn's stream can end with (§4.2 item 8) and every refusal sent without copy, naming when the student can go on from `reset_at`, in both languages.
- **Deep research's trail** (2026-12-15, `docs/design/20-chat.md` §20): `src/features/research/trail.ts` reads the trail's steps per kind with Zod, dropping kinds and states it does not know, and holds them by position (positions are contiguous: only the next one is applied, one at or below the highest applied is ignored, which is both the resume protocol and the defence against a replay or a replaced executor's late copy, and a skipped one has the trail read again, holding what arrives meanwhile and applying it after the read by the same rule; the trail is read once more when the run ends, so a last step lost in a gap is never missing); `follow.ts` follows the student's own runs (the read, then the stream) into a Zustand store outside the virtualized rows, and reveals the report; `ResearchRun.tsx` draws them. All of it loads on demand with the first thread that shows a run or a report (`React.lazy`), never with the first route; only the store's state (`follow-store.ts`) is in the conversation's chunk. `MessageResponse.research_run_id` and `research_query` (eulen-backend #196) name a report's run and its question to its student. No dependency added.
- **Added for finding conversations, memory and the studies nudge** (2026-12-09, `docs/design/20-chat.md` §15–§17): `MessageResponse.memories` on the engine's message schema; the search (`GET /v1/threads/search`) and the archived list (`GET /v1/threads?archived=true`) in `src/features/history/api.ts`, loaded with those pages only; and, in the engine, each finished answer's stream signals (`deep_research_suggested`, `course_context_missing`), kept after the turn hands over to its thread (`useAnswerSignals`). No dependency added.
- **Added to the contract for the chat screen** (eulen-backend #152, 2026-12-06): reading and continuing an older branch (`through_message_id`, `branch_previous_id`, `branch_next_id`), a message's attachments, and restoring an archived thread. Then (2026-12-07, at the founders' decision): deleting a student's message with Eulen's answers to it and restoring it (`DELETE /v1/messages/{id}`, `POST /v1/messages/{id}/restore`), and `MessageResponse.report`, which names the messages `POST /v1/exports` accepts (`src/features/exports/`).

Tests: `src/lib/api/client.test.ts` stubs `fetch` and `XMLHttpRequest` (§3.13) for the headers, the envelope, schema failures, backoff, attempt limits, idempotency keys, `Retry-After`, network failures, timeouts, aborts, the `401` refresh, bytes and uploads with their progress; `src/lib/api/sse.test.ts` holds the parser to the WHATWG rules and the stream to its resumption, its idle limit, its backoff, its token refresh and its stops, with `ReadableStream` bodies whose chunks and drops the test controls.
---

## 5. Arabic and RTL from day one

### 5.1 Direction

- `<html lang dir>` is set from the active locale **before first paint** (§7), so there is no flash of the wrong direction.
- Base UI's `DirectionProvider` wraps the app with the locale's direction (`src/lib/i18n/I18nProvider.tsx`).
- Only logical properties: `margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`, `border-inline-start`, `border-start-end-radius` and the rest. Physical `left`/`right` sides are not used. Stylelint refuses them (§3.14); the few deliberate exceptions, positions measured with the physical `offsetLeft`, are each disabled for their one line with the reason (`docs/design/05-layout.md` §9). Safe-area insets, which are physical, are taken as `05-layout.md` §6 states.
- Directional icons (back, forward, chevrons, progress) mirror with `rtl:` variants. Non-directional icons (check, clock, media playback, logos) do not mirror.
- Motion that travels horizontally reads its direction from the document direction, never a hard-coded sign.

### 5.2 Mixed-direction content

- Each message, paragraph, list item and input resolves direction from its own content: `dir="auto"` on blocks, `<bdi>` around interpolated values and names.
- **Empty, it follows the page.** A field or a block with `dir="auto"` and nothing in it has nothing to resolve from, and Chromium, Firefox and WebKit all lay it out left to right (measured 2026-12-14), so in Arabic a placeholder, the caret and the first letter started at the left. A field showing its placeholder takes the page's direction (`src/styles/text-direction.css`); the Writer's empty blocks carry no `dir` until they hold text (`src/features/writer/schema.tsx`). Never fix one field's placeholder by hand.
- Code blocks, inline code, formulas and URLs are `dir="ltr"` inside Arabic text.
- Streamdown output follows the same rules, and every block has its own `dir="auto"`.

### 5.3 Arabic typography

- No `letter-spacing` on Arabic text. It breaks letter joining. Anara's `letter-spacing: -.02rem` on body text is not copied.
- No synthetic italics, no `text-transform`.
- Arabic gets its own type tokens: larger size and line-height than Latin at the same role, verified visually. The Arabic typeface is Rubik, for the interface and for Arabic reading text; Arabic sizes and leading per role are in `docs/design/04-type.md` §2.
- Fonts load with `font-display: swap` and size-adjusted fallbacks so text does not shift when the font arrives (`src/styles/font-fallbacks.css`, generated from the shipped files; `docs/design/04-type.md` §4).

### 5.4 Strings, plurals and numbers

- Whole-message keys with named placeholders in ICU MessageFormat. No concatenated fragments, no `count === 1` logic.
- Arabic plurals use all six CLDR categories.
- Numbers, dates, times, relative times and lists use `Intl` via react-intl. Locales are built in **one** module that sets the numbering system **explicitly** (`numberingSystem` / the `-u-nu-` extension), so output never depends on which CLDR version a browser ships.

**Founder decision, 2026-11-21: digits and register.**

- **Arabic UI uses Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) throughout.** The Arabic locale is built as `ar-u-nu-arab`. This covers every number the interface formats: counts, prices, dates, times, reset instants, queue positions, interface page indicators (for example the PDF viewer's current page), percentages and plural-bearing messages. Separators and signs come from CLDR for that locale; verify them visually.
- **Content keeps its own digits.** The UI never rewrites digits inside user-authored content (messages, documents, notes), model output, quoted source text, code, formulas, URLs, DOIs, file names, reference identifiers (such as `X-Correlation-ID`) or bibliographic data, including the page locators in citations and exported reference lists (founder ruling, 2026-11-21). These are content, not interface.
- **Numeric form fields accept both digit systems** and normalize them (`CLAUDE.md` §4.2 input tolerance), then show the value in Arabic-Indic digits. `NumberField` does this (`docs/design/components/NumberField.md`), reading either form of comma and point as the locale's thousands separator and decimal mark.
- **Calendar:** Gregorian (`ca-gregory`), set explicitly, matching the ISO 8601 instants the backend sends and the academic calendar students work to.
- **Month names:** CLDR-standard Arabic month names (for example "سبتمبر"), never regional variants such as "أيلول" (founder decision, 2026-11-21). These are what `Intl` and the backend's `babel` produce for `ar`.
- **Register:** simple, clear, direct and approachable Modern Standard Arabic for every authored UI string. Use terms a student actually reaches for. Translate for meaning and context, never word for word. This matches `eulen-backend/EULEN_VOICE.md` §6. It governs authored UI copy only; the model's chat replies follow the backend's own language behaviour. **One exception** (founder, 2026-12-27): the marketing site's Home page is written in Jordanian Arabic, as a student there talks (`docs/design/51-site-home-still-up.md` §4). Every other page of the site, and the app, stay in simple MSA. **Second person** (decided 2026-12-02 under the founders' delegation of open decisions, recording the convention the catalog already follows): MSA's grammatically unmarked second person (for example "اكتب", "لتبدأ"), the generic address a skilled localizer uses. It addresses the reader, not a gender, so it is not demographic address (`CLAUDE.md` §6). Where an impersonal phrasing reads just as naturally (a verbal noun, the passive), it may be used, but a sentence is never bent out of plain MSA to avoid the second person.
- **Prices** go through one formatter, `src/lib/i18n/money.ts` (`formatMoney`): CLDR's currency form for the interface's language. In Arabic it ends with a left-to-right mark (U+200E), because CLDR's Arabic dollar form ends in the Latin `US$`, whose `$` is a bidi neutral that an Arabic sentence would otherwise draw before the letters (`$US`, seen in Chromium, Firefox and WebKit). The mark is UAX #9's own remedy (rule N1), and `eulen-backend` writes the same form in its Arabic emails (`eulen/accounts/copy.py`, `price_text`). Never format a price with `Intl.NumberFormat` directly (2026-12-09).
- **RTL and Arabic shaping** follow §5.1–5.3 without exception.

### 5.5 Parity

Every string exists in English and Arabic before a feature ships. A missing key fails the build.

---

## 6. Using Anara and the researched libraries

### 6.1 From Anara: patterns yes, identity no

**Adopted patterns:** slot composition on Base UI (`useRender`, a `render` prop); Lector on PDF.js; Streamdown for streaming markdown; Plate for rich text; container queries for components that live in resizable panels; a boot skeleton shown before JavaScript runs; route-level code splitting.

**Not adopted:** Anara's colors, typography, iconography, layout signatures and copy; Tailwind v3.4; a mixed Radix and Base UI primitive layer; debug probes and `REMOVE_BEFORE_MERGE_*` code in production bundles; `letter-spacing` on body text; General Translation.

Eulen's visual identity comes only from the founder-approved design direction (`CLAUDE.md` §4.1), recorded in `docs/design/02-direction.md`. No user-facing UI is built while that document's status is not `accepted`.

### 6.2 The researched libraries

These are **sources to port from**, not dependencies, unless a row says otherwise. Anything ported is rewritten onto Base UI, logical properties, our tokens and Motion, and must meet the `CLAUDE.md` §4.4 accessibility floor before commit. Check the license of every source before copying code.

| Library | Use |
|---|---|
| shadcn/ui (official) | A source to port from or generate with its CLI, not installed. A component taken from it is rewritten onto Eulen's tokens, plain CSS, motion and sounds, and replaces a hand-built one only when it demonstrably matches its visual, sensory and experiential quality (D32, §3.3). |
| Dashral | Main source for component breadth (data table, tree view, pickers, command, heatmap, gauge). Its RTL handling is the strongest of those reviewed. Port from Radix to Base UI. |
| Animate UI | Animated primitives, Base UI variant. License is MIT with Commons Clause: commercial use allowed, reselling the components is not. Convert physical classes to logical ones. |
| Gradient Deck | **Code may not be used.** No licence grants rights to its components (§6.3). It may be looked at as a general interaction reference only; no code, markup, styles or distinctive visual expression is copied or adapted. |
| MDXCN | Help, docs and changelog pages written in MDX. |
| Detent | Only if a wheel-picker need appears (it is a picker, not a visual system). |
| UIArc, Vanta UI, shadcnstudio, Shad Table, and the toast library studied as Reference A | References only (CSS Modules, closed source, Radix-only, mixed Table versions, or GSAP respectively). |
| shadcn.io | Not used. It is an unofficial site whose individual license does not allow commercial use. |
| Sileo | Not used (fails the accessibility floor, §3.10). |
| PDFCN | Not used (§3.8). |
| Border Beam (`border-beam`), Gooey (`liquid-gooey`) | Pre-cleared accent **techniques**, not packages: both are MIT and honor reduced motion, but `liquid-gooey` ships its own spring engine, which §2.1 rule 2 forbids. The effects are ported onto our stack: Border Beam's conic-mask `@property` animation as CSS, Gooey's SVG blur-and-threshold layer driven by Motion. Each port keeps the source's MIT notice. They are used only where the design direction calls for them, sparingly (at most one beam per view; gooey for a morphing indicator), hidden under `forced-colors`, with their rendering cost measured in Chromium, Firefox and WebKit before shipping. |

### 6.3 Gradient Deck licence findings (researched 2026-11-21)

**Verdict: not permitted.** No component from `gradientdeck.com/ai-components` may be installed, copied, modified or redistributed in Eulen until the owner grants a written licence that covers commercial use and modification.

What was checked:

| Source | Finding |
|---|---|
| `gradientdeck.com/ai-components` and its Markdown version | Says "Free components for AI apps" and "Copy one, or add it with the shadcn CLI." No licence, terms or permission statement. |
| Site footer, `/about`, `/privacy-policy` | Only "© 2026 GradientDeck". No terms of use, no operating legal entity, no contact address. |
| `/license`, `/terms`, `/legal`, `/ai-components/license` | All return 404. `sitemap.xml` lists no licence or terms page. |
| Registry index `ai-components/r/registry.json` and item files (for example `mention-menu.json`) | No `license` field and no licence header in the component source. |
| `gradientdeck.com/skill`, GitHub `VenoM9078/gradientdeck-skill`, npm `gradientdeck` 0.2.0 | MIT licensed, "Copyright (c) 2026 GradientDeck". **This licence covers the coding-agent skill package only, not the component library.** |
| The owner's public GitHub repositories (36 listed) | None contains the component library. |

Why "free" is not enough: copyright applies by default. A statement that components are free to copy is not a licence. It does not say whether commercial use, modification or redistribution are allowed, or on what conditions. Relying on it would be a legal risk with no written basis.

**To unblock:** the founders (not an agent, since this is an outward-facing request) can ask the owner through `gradientdeck.com/contact` for a written licence, ideally MIT or similar, covering the AI components. Until a reply is recorded here, the verdict stands.

---

## 7. Container queries and initial loading

### 7.1 Container queries

Components that live in panels whose width the user controls (chat column, document viewer, sources, Library) size themselves with CSS container queries (`container-type` and `@container`), not viewport media queries (`docs/design/05-layout.md` §5). Viewport media queries remain for page-level layout and safe areas.

### 7.2 Initial loading structure

As an SPA, the first paint comes from static `index.html`:

1. **Before any bundle loads**, a small inline script reads the stored locale and appearance preferences and sets `lang`, `dir`, the theme and the contrast attribute on `<html>` (built 2026-12-04: `index.html`; `src/boot.test.ts` holds it to the app's own choices). No flash of the wrong theme or direction. If the hosting CSP disallows inline scripts, the script is allowed by hash, never by `unsafe-inline`.
2. **A static boot skeleton** in `index.html`, styled by inline critical CSS that uses the same tokens, mirrors the app frame (navigation, main column) so the swap to the live app causes no layout shift. It respects reduced motion and is announced as loading to assistive technology.
3. **Route-level code splitting** through TanStack Router. Heavy modules (PDF.js and its worker, Plate, syntax highlighting, math rendering) load only on routes that use them.
4. **Route loaders** prefetch data through TanStack Query (`ensureQueryData`). Pending UI appears only after a short delay so fast loads do not flash a spinner; once shown, it stays long enough not to flicker.
5. **Streaming answers render as they arrive** (`CLAUDE.md` §4.2's response-time budget); the skeleton is never used to hide a stream.

---

## 8. Platform and quality baseline

- **Browsers:** current Chromium, Firefox and Safari/WebKit, desktop and mobile. Features used must exist in all of them, or have a fallback.
  - **The CSS is built for them** (2026-12-05, `vite.config.ts`, `cssTarget`): Vite's "baseline widely available" targets with Chromium and Edge at 120 instead of 111, the first versions that read `:dir()`. Below them, the CSS minifier rewrote every `:dir(rtl)` as a list of right-to-left languages, so the components' direction rules followed the page's language rather than the direction an element resolves; with model output, whose language no one states and whose blocks take `dir="auto"`, that is wrong (`docs/design/04-type.md` §3). Every component's `:dir()` rule now follows real direction.
- **Desktop:** the same SPA bundle runs in Tauri.
- **Accessibility:** WCAG 2.2 AA minimum (`CLAUDE.md` §4.4). Base UI supplies primitive semantics; we remain responsible for composition, labels, focus order and live regions.
- **Security:** model output, user input and attachment content are untrusted (`CLAUDE.md` §7.4). No raw HTML rendering without sanitization. No secrets in the bundle. Token protection is mandatory (§8.2).
- **Tooling, logging and icons:** chosen on 2026-11-21 (§2, §2.2, §3.12–§3.17).
- **Performance:** the budgets in §8.1.
- **Hosting:** Railway, EU West (§8.3).

### 8.1 Performance budgets

Measurable limits for production, checked automatically, so that a slow phone on a weak network gets a fast Eulen and a regression is caught before it ships. Decided on 2026-11-21 under the founders' delegation (see "How §3.12–§3.17 and §8.1 were decided" in §3), and approved by them the same day.

**Device and network profiles**

| Profile | Definition | What it stands for |
|---|---|---|
| Constrained (the gate) | Lighthouse's default mobile profile: simulated Slow 4G (150 ms RTT, 1,638.4 Kbps) and a 4× CPU slowdown | Roughly the 85th-percentile mobile connection on a mid-tier phone (`github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md`) |
| Desktop | Lighthouse's desktop profile: 40 ms RTT, 10,240 Kbps, no CPU slowdown | A typical laptop on broadband |
| Field | Real students, measured in production and split into mobile and desktop | What students actually experience |

**A. Field budgets: what students experience.** These are measured at the 75th percentile, separately for mobile and desktop, over a rolling 28 days. The thresholds are the "good" values of Google's Core Web Vitals and their companion metrics, which are judged at the 75th percentile (`web.dev/articles/vitals`, `web.dev/articles/defining-core-web-vitals-thresholds`, `web.dev/articles/ttfb`).

| Metric | Budget | What it protects |
|---|---|---|
| Largest Contentful Paint (LCP) | ≤ 2.5 s | The main content appears quickly. |
| Interaction to Next Paint (INP) | ≤ 200 ms | Every tap and keypress answers quickly. |
| Cumulative Layout Shift (CLS) | ≤ 0.1 | Nothing jumps while the student reads or taps. |
| Time to First Byte (TTFB) | ≤ 0.8 s | Static files arrive quickly from the edge. |

**B. Lab budgets: every pull request, before release.** These use the constrained profile (desktop values in brackets) and take the median of five runs on the constrained profile and of three on desktop. The constrained profile went from three runs to five on 2026-12-05 (founder decision): on CI runners the same build's Total Blocking Time on `/sign-in` ranged from 86 to 205 ms, with single runs near 950 ms, so a median of three put the 200 ms budget inside the runner's noise. The budgets themselves are unchanged. On the constrained profile, Total Blocking Time is asserted on the **median of its five values** (`aggregationMethod: "median"`) rather than on one representative run (`median-run`, which the other audits keep), since 2026-12-06 (founder decision): the representative run is chosen by paint and interactivity timing, not by blocking time, so a single outlying run could carry the assertion. On PR #60 the five runs on `/verify` measured 123, 134, 150, 170 and 213 ms, and the representative run was the 213 ms one. The 200 ms budget is unchanged; desktop keeps `median-run` over its three runs.

| Metric | Budget | Why this value |
|---|---|---|
| First Contentful Paint (FCP) | ≤ 1.8 s [≤ 0.8 s] | The boot skeleton in `index.html` paints before any JavaScript (§7.2). 1.8 s is the web's "good" FCP (`web.dev/articles/fcp`). |
| LCP | ≤ 3.0 s [≤ 1.2 s] | The lab profile is slower than the field's 75th percentile and always starts with an empty cache, so its ceiling sits above the field budget of 2.5 s. |
| Total Blocking Time (TBT) | ≤ 200 ms [≤ 100 ms] | The lab stand-in for INP: keeps the main thread free during load. |
| CLS | ≤ 0.05 | Stricter than the field budget: the swap from boot skeleton to app is designed to cause no shift, so any shift is a regression. |

**When the lab budget fails in CI (2026-12-09, founder instruction).** The budgets above stay the gate. This is how a failing Total Blocking Time is read, so a false failure can be passed by measuring again and a real one never is.

*Why a CI failure can be the runner.* GitHub's hosted runners are not one machine. Lighthouse measures each runner's CPU as it starts (`environment.benchmarkIndex`), and its simulation multiplies what it observes by 4 whatever the runner. Over 36 CI jobs on 2026-12-08 and 2026-12-09 (the `lighthouse` artifacts), the jobs fell into three tiers by the median benchmark index over all of a job's reports (one job is one machine: 2,218–2,436, 2,569–2,919 and 3,300–4,194), and the same code measured very differently on each:

| Runner tier (job's median benchmark index) | Jobs | `/sign-in` median TBT | `/verify` median TBT | Jobs over 200 ms |
|---|---|---|---|---|
| Fast (from 3,100) | 15 | 26–72 ms | 16–76 ms | 0 |
| Middle (2,500 to 3,100) | 12 | 94–165 ms | 57–140 ms | 0 |
| Slow (below 2,500) | 9 | 176–251 ms | 140–225 ms | 4, unchanged `main` among them |

Every failure was on the slow tier. There, the budget sits inside the runner's own spread, so a failure says nothing about the change. On the other tiers no run of the same code came near the budget, so a failure there is the change. The production image measured locally (`pnpm lighthouse`, on the developer machine of 2026-12-09) gives `/sign-in` 63–96 ms. A single quiet run cannot separate these cases: in the failing slow-tier jobs even the fastest of the five runs was slow (134–180 ms against a typical 53 ms), because the whole job ran on a slow machine.

*The procedure.* The CI job writes a table to its summary (`build-tools/lighthouse-tiers.ts`, "Read the blocking time against the runner's tier"): the job's benchmark index and tier, and for each page its runs, median (as Lighthouse CI computes it), what the same page measured before on that tier, and a reading. A job within 100 of a tier's edge is read against the slower of the two tiers: one job's reports spread about that much (2,429–2,598 around 2,502 in run 48236520770, which measured like a slow runner), so a pass is never flagged against a history it was not measured against, and a failure is never called a regression on a runner that may be slow. Replayed over the 37 jobs, the table reads the 5 failing results as inconclusive and the other 69 as passes, with no false "regression" or "above this tier's history".

1. **"Regression"** (over the budget on a middle or fast runner) is a real failure. Never rerun it away. Reproduce it locally against `main` on the same machine (step 3), find the cause, and fix it.
2. **"Inconclusive"** (over the budget on a slow runner) is no evidence either way. Rerun the failed job (`gh run rerun <run id> --failed`); a rerun usually lands on another runner. Read the new result by the same table: "within the budget and this tier's history" is a pass. **"Above this tier's history"** (within the budget, but above anything that tier measured before, for example 150 ms on a fast runner whose history is 26–72 ms) is not: a cost that a slow runner pushed over the budget shows there, so it takes step 3.
3. **The local comparison**, for two inconclusive results in a row, any "above this tier's history", and step 4. On one machine, measure `main` and the change on the production image (`pnpm lighthouse`, its stack running), each from an empty `lighthouse/report/` (Lighthouse CI adds to that directory and never clears it), then read each with `node build-tools/lighthouse-tiers.ts lighthouse/report/mobile`. Record both medians in the PR. The change passes only if its median is within 10% of `main`'s, or below the fast tier's ceiling of 72 ms, and under the budget.
4. **A change that touches the public pages' code** (the entry chunk, the `_public` routes, `src/main.tsx`, the boot script) never moves on from an inconclusive result by rerunning alone. It always takes step 3's local comparison, so a real cost cannot hide behind a slow runner.
5. **The budget and the assertion are never changed to pass a run.** The tier table is evidence about the runners, not part of the gate. Refresh it from the `lighthouse` artifacts when GitHub's runners change (a cluster moves or a fourth appears), in the same change as `build-tools/lighthouse-tiers.ts`.

**C. Interaction budgets: Eulen's own moments.** These run in the lab in Chromium with a 4× CPU slowdown, against the production build.

| Moment | Budget | Why |
|---|---|---|
| A primary action (send, open a thread, open a panel, toggle) shows its first feedback | ≤ 100 ms from input to paint | `CLAUDE.md` §4.2: acknowledge every action within about 100 ms. |
| Typing in the composer while an answer streams at a recorded real rate | INP ≤ 200 ms, and no long animation frame over 100 ms | Streaming is Eulen's most frequent heavy moment, and the student keeps working during it. |
| Moving between signed-in routes whose data is already cached | New route painted ≤ 300 ms | Navigation feels immediate; uncached data shows pending UI (§7.2). |
| Any route, however much data the student has | ≤ 3,000 DOM elements | Enforces virtualization of unbounded lists (§3.7). |

**D. Byte budgets: every pull request.** These are compressed sizes (brotli) of the production build.

| What | Budget |
|---|---|
| Initial JavaScript: the entry plus every chunk needed to render the first signed-in route | ≤ 420 KB (raised from 250 KB to 340 KB by founder decision, 2026-12-06, when the first signed-in route became the new chat; to 400 KB by founder decision, 2026-12-08, as Chat, Study groups and Library completed it; and to 420 KB by founder decision, 2026-12-16, as Eulen's character joined it: see "Measured with the Chat screen", "Raised to 400 KB" and "Raised to 420 KB") |
| Initial CSS | ≤ 40 KB |
| Any other route chunk | ≤ 120 KB |
| PDF viewer, loaded on demand (Lector and PDF.js's main-thread code; the PDF.js worker loads off the main thread and is tracked, not gated) | ≤ 200 KB |
| Message rendering, loaded on demand (Streamdown and its default plugins; code highlighting and math load only when a message needs them) | ≤ 200 KB |
| The Writer (Plate and the document editor, loaded with its route) | ≤ 250 KB |
| Fonts needed for first paint, per locale (WOFF2) | ≤ 150 KB, with `font-display: swap` and metric-matched fallbacks (§5.3). The chosen typefaces measure 83.6 KB for English and 144.8 KB for Arabic (`docs/design/04-type.md` §4). |

**Why 250 KB of initial JavaScript.** On the constrained profile, 250 KB takes about 1.25 s to arrive at 1.6 Mbps. Connection setup and the HTML add about 0.75 s, and parsing and running the code on a 4×-slowed phone about 0.6–0.8 s. The first route therefore renders at about 2.6–2.8 s, inside the 3.0 s lab LCP.

Whole-package sizes on 2026-11-21 (`bundlephobia.com`, gzip, before tree-shaking) show what the budget demands:
- Streamdown (158 KB), PDF.js (119 KB) and Plate cannot be in the initial load; §7.2 already loads them on demand.
- Motion (63 KB) and Sentry (148 KB) fit only in their tree-shaken forms.

The first scaffold commit measures the real baseline of the bare stack. If even that exceeds a budget, the overage goes to the founders with options; a budget is never raised silently.

**Measured with the first screens (2026-12-04).** D: the initial JavaScript, the entry and the first signed-in route (frame and home), 238 KB brotli of 250; initial CSS 13.4 KB of 40; every other chunk under 120 KB (`pnpm size`, which follows the build's import graph: `.size-limit.ts`, `server/generated/initial-assets.json`). B, against the production image behind a TLS and HTTP/2 edge as Railway serves it (`e2e/auth-server/compose.yaml`, `edge`; over plain HTTP/1.1 the page's 40 requests queue six at a time, which adds about a second to the simulated LCP and is no user's experience), seven runs each: constrained mobile, `/sign-in` FCP 0.78–1.10 s, LCP 2.37–2.40 s, TBT 30–98 ms (median 64), CLS 0.002; `/verify` FCP 0.78–1.10 s, LCP up to 2.40 s, TBT 45–74 ms (median 52), CLS 0; desktop, both pages FCP 0.21 s, LCP 0.21–0.48 s, TBT 0 ms, CLS under 0.001 (`pnpm lighthouse`). Lighthouse's simulation reports LCP equal to FCP in runs where the heading is also the first paint, so single runs under 1 s are not the page's LCP: the 2.4 s is. Monitoring's code took one 100–150 ms task to evaluate (at 4× slowdown), which pushed CI's TBT to 170–272 ms. It now loads 10 s after the first screen, or at once on any error (`src/lib/log/log.ts`, founder decision 2026-12-04). It still reports the page's LCP, FCP, TTFB, CLS and INP, verified against the image. A visit that ends within 10 s without an error sends nothing. C, Chromium at 4× slowdown: a press shows within 19–63 ms; the busy label that follows it on the click, 190–420 ms (reported, not gated: the budget is the first feedback); moving from home to Settings with both cached, 80–200 ms; no route over 3,000 elements (`e2e/app/performance.spec.ts`). Getting there took: the playground's 1,209 strings moved out of the app's catalog; Sentry, the captcha, the toast stack and the account menu loaded once the first screen has rendered and the page is idle (`src/lib/idle.ts`: the page's `load` event comes before a route's own code, so waiting for `load` alone let them compete with it); the router's 500 ms minimum for a pending screen turned off where the pending screen is the boot skeleton itself.

**Measured with model output's renderer (2026-12-05).** D: message rendering, the renderer's chunk with what it alone imports, 142.7 KB brotli of 200; formulas 68.5 KB and the highlighter 43.9 KB, each loaded only when an answer needs it, and every language's grammar 24.8 KB or less, all under the 120 KB of any other chunk; the production build's initial JavaScript is unchanged at 240.17 KB (the renderer is not in it). The renderer has no production consumer until the chat screens use it, so CI measures it in the design-preview build, held to that budget and its on-demand chunks alone (`.size-limit.ts`). C, typing in a field while an answer streams: a real recorded answer (eulen-backend `eval/gold/v2/answers.jsonl`, `en-025`) replayed in the server's 100 ms batches (`STREAM_BATCH_WINDOW`) at 40 characters a batch, faster than the model was measured writing (42.8 tokens a second at the median, 31–49 across providers, eulen-backend `eval/launch/capacity_sim/REPORT.md`; at four characters a token, 49 tokens a second is 20 characters a batch, doubled here because characters per token was not measured), on a page of its own (`/preview/answer-stream`) in Chromium at 4× slowdown, after one earlier press has started the sound engine: the slowest interaction 40–72 ms, and no long animation frame over 62 ms, in three runs of the final code (`e2e/answer.spec.ts`). Getting there took keeping every option handed to Streamdown the same from one update to the next (a new one redraws every block, not only the one that grew: 109 long frames became 1) and measuring away from the playground, whose many sections and their animations were most of the work.

**Measured with the Chat screen (2026-12-06).** The first signed-in route is now the workspace and the new chat every sign-in lands on (`19-workspace-architecture.md` W1), no longer the frame and home. Its initial JavaScript measured 357 KB brotli as first built; deferring what the first paint does not need brought it to 331 KB: the rail's thread list and account menu (`src/features/chat/RailParts.tsx`), the thread header's actions (`ThreadTitle.tsx`), the source panel, the conversation (loaded with the first thread opened), the composer's capability controls (`ComposerCapabilities.tsx`) and the side sheets (`WorkspaceFrame`, fetched once the layout is narrow). What remains is the frame, the rail's shell, the composer with its send-mode and attachment controls, the drafts store and the conversation engine, against main's 244 KB for the frame and home. **Founder decision, 2026-12-06:** the budget for the first signed-in route is 340 KB; every other budget is unchanged, and the public pages' budgets (Lighthouse on `/sign-in` and `/verify`) are unaffected, since `_app` and its chunks load only for a signed-in address. The measurement also now follows the real first route (`vite.config.ts`, `FIRST_SIGNED_IN_ROUTE`, which named the old home route) and lists the chunks as written (Vite drops a chunk that holds only CSS after the point the list used to be made).

**Raised to 400 KB (founder decision, 2026-12-08).** Finishing the workspace's surfaces took the first signed-in route past 340 KB: Chat's delete-with-Undo and report export (#64) measured 340.73 KB brotli, Study groups on top of it (#66) 349.6 KB, Settings and the account (#65) 356.4 KB, and Library on top of all three (#67) 363.9 KB. The founders set the budget for the first signed-in route to 400 KB, decided through the Library work and final; every other budget is unchanged, and the public pages' budgets are unaffected, since `_app` and its chunks load only for a signed-in address. A signed-in chunk can still change what a public page loads, through how the bundler shares code: the Library's first layout route, a chunk importing `react-intl` and none of the shared components, moved `react-intl` from the shared `Button` chunk into the entry, and `/sign-in`'s Total Blocking Time went over its 200 ms budget (medians 212 and 266 ms against main's 188 ms, 2026-12-08; `25-library-architecture.md` §3). A feature's words are therefore merged inside its screens (`BillingI18n`, `LibraryI18n`), never in a layout route of their own. The cost is real: on the constrained profile, 400 KB takes about 2.0 s to arrive at 1.6 Mbps, against about 1.25 s for 250 KB, so the signed-in first route sits closer to the 3.0 s lab LCP than the reasoning above planned for. The budget still stops any growth past it, and deferring what the first paint does not need stays the first answer to growth.

**Raised to 420 KB (founder decision, 2026-12-16).** Eulen's character (`docs/design/17-character.md`) stands on the new chat, the first signed-in route, so its code loads with it: the route measured 398.4 KB brotli of 400 KB with the character and the 90% scale (#111), against 394.17 KB before them (#110), leaving no room for the next addition. The founders set the budget for the first signed-in route to 420 KB; every other budget is unchanged. The rules above stand: a feature's words are merged inside its screens, `/sign-in`'s Total Blocking Time is measured whenever the route tree changes, and deferring what the first paint does not need stays the first answer to growth.

**How the budgets are measured and enforced**

| Mechanism | Measures | When | On failure |
|---|---|---|---|
| size-limit with `@size-limit/file` | D | Every pull request | The check fails and shows the size difference. |
| Lighthouse CI (`@lhci/cli`) | B, on the public routes (sign-in, `/verify`) on both profiles | Every pull request | The check fails. |
| Playwright performance tests (Event Timing, Long Animation Frames, LCP and layout-shift observers; CPU and network throttling) | C, and B on signed-in routes | Every pull request | The check fails. |
| Sentry browser tracing (LCP, INP, CLS and TTFB from 10% of page loads, by route and device class) | A | Continuously in production, reviewed weekly | A metric over budget for a week becomes an issue that is fixed or escalated (`CLAUDE.md` §8.1). |
| Real devices: a mid-tier Android phone (Chrome), an iPhone (Safari) and the Tauri desktop app | The core flows end to end | Before each major release | Findings are fixed before release. |

The Playwright performance tests route the network to responses recorded from the real backend. Doubles live in tests only; the production build is unchanged (`CLAUDE.md` §7.3).

**Measurement limits:**
- CLS is reported only by Chromium-based browsers. LCP, INP and TTFB are also reported by Firefox and Safari (`github.com/GoogleChrome/web-vitals`).
- Long Animation Frames and CPU throttling exist only in Chromium, so section C runs there.
- The Tauri app loads from disk, so its network metrics do not apply. Its CPU-bound budgets (INP, TBT, section C) do.

### 8.2 Token protection (mandatory)

**The founders' requirement, 2026-11-21:** authentication tokens are protected by a Content Security Policy, content sanitization and session controls, and never leak into logs or monitoring tools. This is a release blocker: sign-in is not complete until every check under "Verification" passes.

**Covered:**
- access tokens and refresh tokens;
- the stored session;
- the one-time values in auth links and redirects (`code`, `token_hash`).

**1. Content Security Policy.** The CSP is what stops injected script from reaching a token.
- **Delivery.** The host serving the app (§8.3) sends it as an HTTP response header, because `frame-ancestors`, violation reporting and report-only mode do not work from a `<meta>` element (MDN, "frame-ancestors", "report-to", "report-uri"). The Tauri app sets the equivalent policy in its own configuration.
- **Starting policy.** Each source has a stated reason, and adding any other source is a reviewed change to this section.
  - `default-src 'self'`.
  - `script-src 'self'`, plus the hash of the inline boot script (§7.2) and `https://challenges.cloudflare.com` for Turnstile (Cloudflare's Turnstile CSP reference). Never `'unsafe-inline'` or `'unsafe-eval'`.
  - `style-src 'self'`, plus the hash of the inline critical CSS (§7.2).
  - `media-src 'self'` and the object storage origin (2026-12-23), because a recording in the Library plays where it is stored, at an address the backend signed, a part at a time; reading it whole into a `blob:` first would make an hour's lecture wait for its last byte. It is the origin `connect-src` already allows, and nothing else may play. Captions are cues the page adds itself, so no `<track>` file is fetched.
  - `img-src 'self' data: blob:`, because every chart and diagram inside an answer is a picture `eulen-backend` draws (founder decision, 2026-11-23; interface charts the client draws need no image source, D30), and every profile picture is fetched through the API with the bearer token and shown from a `blob:` address (`src/features/people`, 2026-12-03; no other image source is added, and a picture is never linked from its identity provider): `POST /v1/diagrams/preview` returns each one's light and dark PNGs as `data:` URLs, which the client shows in an `<img>` as they are or after turning them into `blob:` URLs. Nothing else in the policy changes for it: a picture needs no inline style, no script and no HTML sink, so `style-src`, `script-src` and Trusted Types stay exactly as they are.
  - `connect-src 'self'`, plus the API origin, the auth server's origin, the object storage origin (attachments go straight to storage at addresses the backend signs, and a ready one is read back from there; `VITE_STORAGE_URL`, added 2026-12-06) and the Sentry ingest origin.
  - `frame-src https://challenges.cloudflare.com`, for Turnstile's iframe.
  - `worker-src 'self'`, for the PDF.js worker.
  - `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`.
  - `require-trusted-types-for 'script'`, with one named policy (`trusted-types eulen`; `src/lib/security/trusted-types.ts`), which allows the script addresses it names (Turnstile's and the app's own workers) and, since 2027-01-01, HTML only to be read: `inertDocument` parses what is pasted into Writer in a document where no script runs, no handler is live and nothing is fetched, and the trusted value never leaves the module. Model output needs no rule in it (2026-12-05): its renderer turns it into elements, never into an HTML string, and the one library on its path that would parse markup through the DOM is given a parser that does not (§3.6). Trusted Types have worked across the latest browsers since February 2026 (MDN, "Trusted Types API"). A library that writes strings into HTML sinks goes through that policy; one that cannot is replaced or escalated.
- **Reporting.** `report-to` (with a `Reporting-Endpoints` header) and `report-uri` both point to the Sentry project's security-report endpoint, derived at build from the DSN and the environment's name (`build-tools/csp.ts`; a recorded deviation from reading it from Caddy's environment, which keeps one source for it). Sentry accepts both (`docs.sentry.io/platforms/javascript/security-policy-reporting/`).
- **Rollout.** Staging runs the policy in report-only mode first. Production enforces it from the first release.
- **Referrer.** `Referrer-Policy: strict-origin-when-cross-origin`, so no path or query string leaves the origin in a `Referer` header.

- **The marketing site's policy** (2026-12-18). The site's pages carry the router's inline scripts, which differ from page to page and from build to build, so the site's build allows exactly the ones it wrote, by their SHA-256 hashes, read from every pre-rendered page (`site/build-tools/server-artifacts.ts`, with the app's `inlineCode`). It is the app's policy without what only the app needs: no Turnstile, no auth or storage origin, no workers, no named Trusted Types policy (`trusted-types 'none'`, with `require-trusted-types-for 'script'`), and `connect-src 'self'` until a page needs the API. It is sent as the app's is, under `CSP_HEADER`. Verified in Chromium, Firefox and WebKit against the image with no violation, and shown to catch one: the same image with the hashes removed fails the test (`e2e/site/site.spec.ts`). It has no report endpoint until the site has monitoring.
- **The admin's policy** (2026-12-29). Everything it uses is its own origin's, so its policy is the smallest of the three: `default-src 'none'`, its own scripts, styles, fonts, pictures and `/api`, its inline code by hash, `form-action 'none'`, and Trusted Types with no policy allowed at all (`admin/build-tools/server-artifacts.ts`). Its pages also carry `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow`. The console's own answers keep the headers the console gives them. Verified against the image in Chromium, Firefox and WebKit (`e2e/admin/admin.spec.ts`).

**2. Content sanitization.** Sanitization keeps hostile content from becoming script.
- **Model output** renders through Streamdown, its raw HTML parsed into a tree and sanitized to GitHub's safe set, its pictures shown as their descriptions (`src/features/answer/sanitize.ts`, §3.6).
- **User-authored text** renders as text, never as HTML.
- **Raw HTML injection.** `dangerouslySetInnerHTML` appears nowhere: model output's renderer needs none, and lint forbids it everywhere (`react/no-danger`, enforced from 2026-12-05; until then this line stated a rule the lint configuration did not hold).
- **Links** from model output or user content keep only the `https:`, `http:` and `mailto:` schemes. Anything else renders as plain text.
- **PDF.js** runs with `eval` disabled, which the CSP also blocks. Uploaded SVG and HTML files are never rendered inline.

**3. Session controls** (§3.15)
- **Lifetimes.** PKCE only. Access tokens last one hour, and refresh tokens are single-use, with the server revoking a session on reuse.
- **Where tokens live.** Only in the auth library's storage and in memory inside `src/lib/auth`. They are never copied into Zustand, the TanStack Query cache, a URL, a log or monitoring.
  - **No exception remains** (2026-12-04). The design playground's connected specimens took a pasted access token until `src/lib/auth` existed (recorded 2026-12-03); they now run with the account signed in to Eulen in the browser, through `src/lib/auth`'s token source and the build's API address (`src/preview/Connection.tsx`), and offer sign-in when no one is.
- **One-time parameters.** The values that arrive at the client's auth redirect routes (`/verify` and the OAuth callback), such as `code`, `token_hash` and `type`, are consumed once. They are removed from the address bar with `history.replaceState` before the route renders, logs or reports anything (`captureAuthRedirect`, the first thing `src/main.tsx` does), so they never reach browser history, monitored page URLs or a `Referer`. The browser fetches a page's files before any script runs, and would name the full address in their `Referer` under `strict-origin-when-cross-origin`; so the two pages a redirect lands on are sent with `Referrer-Policy: no-referrer` (`server/Caddyfile`, added 2026-12-04, found by the leak test).
- **Sign-out.** It ends this device's session with `signOut({ scope: 'local' })`. This is set explicitly because the library's default, `global`, signs the student out of every device (`supabase.com/docs/reference/javascript/auth-signout`).
  - Sign-out also clears every Query cache and Zustand store, including the streaming store, aborts open streams and resets Sentry's scope.
  - The signed-out state reaches every open tab in that browser. The library's documentation does not describe cross-tab behavior, so the mechanism is confirmed, or added, at implementation.
- **Failure.** A failed refresh or a revoked session leads to the signed-out state everywhere, with the current location kept for the return.
- **Expiry.** An access token cannot be revoked before it expires (Supabase documentation). The client discards it at sign-out, and the one-hour lifetime bounds the exposure.

**4. Tokens never reach logs or monitoring**
- **Requests.** Tokens travel only in the `Authorization` header to the API and in the auth server's own token calls. Never in a URL: streams use `fetch` with the header, never `EventSource` with a token in the query (§4.2).
- **LogTape.** Redaction removes token-named fields and any JWT-shaped string (three base64url segments beginning `eyJ`). Request and response objects, header maps and auth-library objects are never passed to the logger.
- **Sentry.**
  - Every data-collection category is off, there is no Session Replay, and `tracePropagationTargets` is `[]`.
  - `beforeSend`, `beforeSendTransaction` and `beforeBreadcrumb` drop `Authorization` values, `access_token`, `refresh_token`, `token_hash`, auth-link `code` values and JWT-shaped strings anywhere in an event.
  - Page URLs are reported without query strings.
  - Source maps go to Sentry and are not served publicly.

**Verification** (all must pass before sign-in ships)
1. **Leak test.** A Playwright test runs sign-up, sign-in, refresh, the OAuth callback, email-link verification and sign-out against a real auth server in the test environment. It captures every outgoing Sentry payload, LogTape record, console message, request URL and `Referer`. It fails if an access token, refresh token, one-time value or JWT-shaped string appears anywhere except the requests that legitimately carry it.
2. **CSP test.** Playwright checks the header on every route, and checks that an injected inline script, and a string passed to an HTML sink, are both blocked. Model output is rendered under this build's own production policy in Chromium, Firefox and WebKit, every kind (Markdown, raw HTML, code, formulas, citations, streaming, both languages), with no violation (`e2e/answer.spec.ts`), and a hostile corpus renders inert in unit tests and in the browsers.
3. **Unit tests** cover the LogTape redaction and the Sentry scrubbers, using token-shaped fixtures.
4. **Lint** enforces the restricted imports and the raw-HTML ban (§3.14), and keeps the renderer's libraries inside `src/features/answer`.
5. **Review.** The auth, logging and sanitizer modules (`src/features/answer/sanitize.ts` and `citations.ts`) are critical paths (`CLAUDE.md` §7.5). A founder reviews them before merge.

### 8.3 Hosting: Railway (founder decision, 2026-11-21)

**Decision.**
- **Platform:** the production frontend runs on Railway, on the Pro plan.
- **Domains (founder decision, 2026-12-18):** the marketing site at `eulen.ai` (staging `staging.eulen.ai`), the app at `app.eulen.ai` (staging `app-staging.eulen.ai`). Before then the app was to be served at `eulen.ai`; nothing had been deployed, so the move changed configuration and documents only.
- **Region:** EU West (Amsterdam, `europe-west4-drams3a`). It is the nearest suitable European region, as the founders instructed, and the only European region Railway offers (`docs.railway.com/deployments/regions`).
- **Fallback:** Cloudflare Workers static assets is the recorded alternative, under the switch conditions below.
- **Evidence:** the investigation of 2026-11-21: Railway's documentation and pricing, the Railpack source, and live probes of Railway's and Cloudflare's edges.

**Why Railway.**
- **The required headers are fully controllable.** Our own server configuration sets every header §8.2 needs, and Railway's edge passed a live Vite site's CSP through intact on HTML and on cached assets.
- **The backend dominates latency.** The API, the auth server and the database are to run on Railway, so every signed-in request and every stream goes there whatever hosts the static files. A Railway outage stops sign-in regardless. (All of them run there, in Amsterdam, since 2026-12-28.)
- **One platform** is less to operate.
- **The budgets already assume this distance.** The lab budgets (§8.1) model a 150 ms round trip, which covers the distance to Railway's European edge from regions it has no edge location in.

**Shape**
- **Project and environments.** A Railway project for the frontend, in the same Pro workspace as the backend, with three kinds of environment:
  - `production`;
  - `staging`;
  - pull-request environments based on `staging`.
- **Services.** Three, from this repository. `web`, the app, built from the repository's `Dockerfile` (Railway uses a root `Dockerfile` when present), with 2 replicas and a health check on `/health`. `site`, the marketing site, built from `site/Dockerfile` with the repository's root as its context (it imports the app's typefaces, tokens and build tools), with the same pinned images, the same health check and replica count, and watch paths so it rebuilds only for `site/`, `src/` (its pages draw the app's components, features and library code), `build-tools/`, the lockfile and the workspace files. `admin`, the staff's dashboard, built from `admin/Dockerfile` in the same way, with one replica, the same health check, and one variable of its own, `CONSOLE_URL`: the private address of `eulen-backend`'s `console` service.
- **Why a Dockerfile and not Railpack's automatic build.** Railpack installs Caddy "latest" for Vite apps, unpinned. The Dockerfile pins the build image (`node:26`) and the server image (`caddy:2`) by digest, so every deploy is reproducible and the exact image can be tested locally.
- **Build stage.** pnpm with a frozen lockfile runs the production build. The build also:
  - writes a `.br` and a `.gz` copy beside every text file, using Node's built-in zlib (no added dependency);
  - computes the SHA-256 hashes of the inline boot script and the critical CSS into the CSP (§8.2). A test fails if `index.html`'s inline code and the hashes disagree.
- **Serving stage.** Caddy serves `/srv`.
- **Variables.** `VITE_*` values reach the build as Docker build arguments from Railway service variables (Railway passes variables to a Dockerfile through `ARG`): the API origin, the auth server origin, the object storage origin, the Turnstile site key, the Sentry DSN and the environment name. Caddy reads the CSP header's name from the environment at run time (`CSP_HEADER`: enforcing by default, report-only where set); the policy itself, its hashes and its report endpoint are written by the build into `/etc/caddy/csp.caddy` (`build-tools/csp.ts`). Built and tested with the image on 2026-12-04 (`e2e/app/csp.spec.ts`).

**Caddy configuration**
- **Port and health.** Caddy listens on Railway's `$PORT`, and `/health` answers `200`.
- **Routing.**
  - Files under `/assets/` are served only if they exist. A missing one returns `404`, never the app's HTML, which a stale chunk request would otherwise try to parse as JavaScript.
  - Every other path that is not a file returns `index.html` (the SPA fallback).
  - An error response (a missing file) is sent with `Cache-Control: no-store`, so a file briefly missing during a deploy is never cached at the edge (added 2026-12-04).
  - `www.eulen.ai` redirects permanently to `eulen.ai`: the site's server does it since 2026-12-18 (`site/server/Caddyfile`), and the app's no longer names any host.
  - **The site** serves files only: a page's address is its pre-rendered HTML, a trailing slash leads to the address without it, and an address with no page is a `404` carrying the site's Not found page in the address's language (`site/server/Caddyfile`; `docs/design/45-site-not-found.md` §3). Its headers, compression and caching are the app's, below.
  - **The admin** is a single-page app served as the app is, and passes `/api/*`, path unchanged, to the console (`admin/server/Caddyfile`). The console is reached over the private network and has no address of its own on the internet.
- **Compression.** Files are served pre-compressed: Brotli where the browser accepts it, gzip otherwise, with `Vary: Accept-Encoding`. Nothing is compressed on the fly. Railway's CDN forwards an origin-compressed response "as-is" (`docs.railway.com/networking/cdn`), so the browser gets exactly the variant the origin chose.
- **Caching.**
  - Hashed files under `/assets/` are sent with `Cache-Control: public, max-age=31536000, immutable`.
  - `index.html`, including SPA-fallback responses, is sent with `Cache-Control: no-cache` and revalidated by ETag on every load, so a deploy or a rollback takes effect on the next navigation.
  - Other root files (the icon, `robots.txt`, the web manifest) are sent with `public, max-age=3600`.
- **Headers on every response:**
  - **The CSP of §8.2.** It is sent as `Content-Security-Policy-Report-Only` in staging and pull-request environments, and as `Content-Security-Policy` in production, with `report-to csp-endpoint` and `report-uri` pointing at the Sentry security endpoint.
  - **`Reporting-Endpoints: csp-endpoint="…"`**, with that endpoint and its `sentry_environment` parameter.
  - **`Strict-Transport-Security: max-age=31536000`.** `includeSubDomains` is added once every `eulen.ai` subdomain is confirmed to serve HTTPS only. The domain is not submitted to the browsers' preload list, a commitment that is hard to reverse.
  - **`Referrer-Policy: strict-origin-when-cross-origin`.**
  - **`X-Content-Type-Options: nosniff`.**
  - **`Permissions-Policy`.** Camera, microphone, geolocation, payment, USB and similar features are disabled (`=()`); a feature that needs one enables it here, in a reviewed change.
  - **`Cross-Origin-Opener-Policy: same-origin`.** Sign-in uses redirects, not pop-ups.
  - **No `Server` header.**
- **Logging.** Caddy writes no access log, so the one-time values that pass through the auth redirect routes (§8.2) never enter our logs.
  - Railway's own request logs are outside our control and may record those URLs. That residual risk is low:
    - an OAuth `code` is useless without the PKCE verifier, which stays in the browser;
    - each one-time value is single-use and is consumed seconds after it arrives;
    - only members of the Railway workspace can read those logs.

**Railway settings**
- **CDN caching:** on (free, per service), in Auto mode. `index.html` is not cached because it is sent with `no-cache`, `/assets/` is cached, and cached HTML is purged on each deploy (Railway's default).
- **Deploys:** the old deployment keeps serving until the new one passes its health check.
- **Auto-deploy:**
  - `production` deploys `main` once every GitHub Actions check has passed (Railway waits for CI);
  - `staging` deploys `main` against the backend's staging environment;
  - pull-request environments are enabled, based on `staging`, and deleted on merge or close.
- **Domains:**
  - `site` on production: `eulen.ai`, the apex, through the DNS provider's CNAME flattening or ALIAS, both of which Railway supports, plus `www.eulen.ai`; on staging, `staging.eulen.ai`;
  - `web` on production: `app.eulen.ai`; on staging, `app-staging.eulen.ai` (one level under `eulen.ai`, so any certificate for `*.eulen.ai` covers it);
  - That is five of the Pro plan's 20 custom domains. Railway issues the TLS certificates (Let's Encrypt, renewed automatically, TLS 1.2 and 1.3).
- **Incidents:** the WAF's Under Attack mode is available.

**Changes other systems need**
- **Where the values live.** Each environment's values are recorded in `eulen-backend`'s `OPERATIONS.md` §1 ("Browser origins"), and its tests prove the staging pattern (`aimware-ai/eulen-backend#136`). They are applied when the backend's environments are provisioned: on 2026-12-03 no Eulen environment exists on Railway, so none is set yet.
- **Backend CORS** (eulen-backend #201, 2026-12-18). The production `cors_allowed_origins` is `["https://app.eulen.ai", "https://eulen.ai"]`: the app's origin, and the site's for the public `GET /v1/plans` (§4.4). Starlette's CORS policy is one for the whole API, and the API takes bearer tokens only with `allow_credentials` off, so the site's origin can read exactly what any client without a token can. Staging's is `["https://app.eulen.ai", "https://app-staging.eulen.ai", "https://eulen.ai", "https://staging.eulen.ai"]`, keeping the earlier shape in which each production origin is also admitted by staging (no record says why).
- **Preview origins.** Pull-request environments get generated hostnames, so the backend has `cors_allowed_origin_regex` (`config/base.py`), made by a subagent (`CLAUDE.md` §1.3):
  - it passes to Starlette's CORS middleware as `allow_origin_regex`, beside the exact list, and is matched against the whole `Origin`;
  - it is set only in staging, and production leaves it unset;
  - staging's value is `^https://(web|site)-eulen-frontend-pr-[1-9][0-9]{0,3}\.up\.railway\.app$`: only the `web` and `site` services' previews, pull requests 1–9999 (`site` added 2026-12-18);
  - the backend refuses to start with a pattern that does not compile or that matches an unrelated origin.
  - The API uses bearer tokens and no credentialed requests, so CORS is not what protects user data, but the pattern is kept exact anyway.
- **The preview hostname.** Railway names a pull request's environment `<repository>-pr-<number>` and serves a service at `<service>-<environment>.up.railway.app`, so pull request 24's preview would be `https://web-eulen-frontend-pr-24.up.railway.app`. This shape comes from Railway's GitHub bot comments on the example repository of Railway's own PR-environments guide, because Railway's documentation does not state it. It has not yet been observed on an `eulen-frontend` preview; confirm it against the first one. A different hostname fails closed: the preview cannot call the API or finish signing in.
- **Auth server.** Production's `GOTRUE_SITE_URL` is `https://app.eulen.ai`, and staging's is `https://app-staging.eulen.ai`, the app's origins only: the site never signs anyone in. The backend's `CLIENT_ORIGIN`, from which every email's link is made (`/verify`, a notification's page, the reference managers' return), is the same origin. Staging's `GOTRUE_URI_ALLOW_LIST` adds the preview hostnames in GoTrue's glob syntax, one entry per length of the pull-request number (`https://web-eulen-frontend-pr-[1-9][0-9].up.railway.app` and its `/**` form, and so on), because `*` would match any label. Production allows no preview hostname.
- **Residual risk in staging, accepted.** A `*.up.railway.app` hostname belongs to whichever Railway project claims it first. While no preview holds one of these names, someone else can claim it, and a staging sign-in link that names it would send that sign-in's result there. Production is not exposed. Decided 2026-12-03 by the lead, under the founder's instruction to add the preview pattern to staging's allow list: the preview entries are accepted, and staging holds only the team's test accounts, never real student data or real credentials. The decision is revisited if staging ever holds real users or if previews move to custom domains under `eulen.ai`.
- **Billing.** Stripe's return URLs are the backend's own `BILLING_*` settings, and point at the app: `https://app.eulen.ai/…` (eulen-backend #201).
- **Turnstile.** The widget is the app's alone, so Cloudflare's hostname list for it names `app.eulen.ai` in production and `app-staging.eulen.ai` in staging, never the apex (eulen-backend `OPERATIONS.md`, "The Turnstile widget's hostnames"). Neither the backend nor GoTrue checks the token's hostname. A pull-request preview's `*.up.railway.app` host cannot be listed ahead of time (Cloudflare takes no wildcard, and ten hostnames a widget), so **each preview that needs sign-up or password sign-in has its exact hostname added to staging's widget by hand while it is open, and removed when it closes** (founder decision, 2026-12-18); production's widget never lists a preview. Until its hostname is added, a preview's captcha fails and those steps are refused.

**Monitoring.** Railway checks health only while it deploys. Sentry uptime monitors check `https://app.eulen.ai/health`, `https://app.eulen.ai/`, `https://eulen.ai/health` and `https://eulen.ai/` every minute from several regions, open an issue after 3 consecutive failures and alert the team (`docs.sentry.io/product/uptime-monitoring/`). The plan's monitor allowance is confirmed when they are set up.

**Rollback and version skew**
- **Rollback** is Railway's one-click action. Images are kept for 120 hours on Pro; after that, a redeploy rebuilds that commit with its frozen lockfile. Because `index.html` is never cached, a rollback reaches students on their next navigation. The measured rollback time is recorded here at the first deployment.
- **Version skew.** A page left open across a deploy may request a lazily loaded file that the new image no longer has, and gets a `404` by design. The app catches a failed lazy import, shows a short notice with a reload action, and never loops. Old hashed files can also survive at the edge for their cache lifetime, which softens this.

**Cost.** The Pro plan costs $20 a month per workspace, with $20 of usage included (`railway.com/pricing`, 2026-11-21). The frontend adds roughly $1–2 a month at 100,000 page loads:
- memory: two Caddy instances at about 40 MB each, about $0.80 (at roughly $10 per GB-month);
- CPU: near idle, $0.20–0.50 (at roughly $20 per vCPU-month);
- egress: only CDN misses and `index.html` revalidations, about 1 GB, $0.05 (at $0.05 per GB). CDN hits use no egress.

The site adds about as much again: two more Caddy instances serving static files.

Pull-request environments bill only while they run.

**Acceptance checks** (first deployment; all must pass before production traffic)
1. **Headers.** Every header above is present on HTML, on assets (both cache miss and cache hit) and on `404`s, within Railway's 32 KB header limit.
2. **Compression.** Brotli reaches clients that accept it and gzip reaches the others, on both cache miss and hit, with `Vary: Accept-Encoding`.
3. **Freshness.** After a deploy, and after a rollback, the next navigation receives the new `index.html`, with no stale HTML at the edge. The rollback time is recorded.
4. **Missing files.** A missing `/assets/` file returns `404`, not HTML.
5. **Budgets.** The lab budgets of §8.1 pass against the deployed staging URL.
6. **Reporting.** CSP reports from staging arrive in Sentry.
7. **Transport.** HTTP/2 is negotiated, and the TLS certificates are valid for `eulen.ai`, `www.eulen.ai` and `app.eulen.ai`.
8. **Backend region.** The backend's region is read in the Railway dashboard and recorded in `eulen-backend`'s `OPERATIONS.md` §1 ("Region"). On 2026-12-03 there was none to read, because no Eulen environment exists on Railway yet; the check is repeated once the backend is provisioned. The backend is provisioned in EU West, beside the frontend, because every signed-in request crosses between the two (decided 2026-12-03 by the lead, under the founder's instruction); only a proposal for a different region goes to the founders. The same section records that Railway offers no Middle East region and that EU West (Amsterdam) is the nearest of its four regions to the Middle East.

**Switch to Cloudflare Workers static assets** when any of these holds:
- check 1 or 2 fails and cannot be fixed in configuration;
- field LCP or TTFB at the 75th percentile (§8.1) stays over budget for two weeks for a major group of students, and static-file delivery is the cause.

The build output stays the same. A `_headers` file (up to 100 rules, 2,000 characters per line) replaces Caddy's headers, `not_found_handling: "single-page-application"` replaces the fallback, and Workers' version rollbacks replace Railway's.

**Measured on 2026-11-21**
- **Speed.** From the test machine, setting up TCP and TLS took 138 ms to Railway's edge (Amsterdam) against 18 ms to Cloudflare's. The first byte of a cached asset took 205 ms against 52 ms.
- **Headers.** Railway's edge kept the origin's CSP on HTML and on cached assets.
- **Compression.** It served gzip, not Brotli, for a Vite site's assets that its origin had compressed, even to a client that preferred Brotli.
- **Protocol.** It offered no HTTP/3.
- **Locations.** Railway lists 28 edge locations, none of them in the Middle East.

| Alternative | Why not |
|---|---|
| Cloudflare Workers static assets | The recorded fallback. Faster edge, Brotli, HTTP/3 and free static serving, but a second hosting platform, while the API's latency stays on Railway. |
| Railway behind Cloudflare's proxy | Railway requires Cloudflare's "Full" SSL mode, not "Full (Strict)", so that hop would have no certificate validation. |
| Netlify, Vercel | No advantage for a static app; a third vendor, with per-GB or per-seat pricing. |
| AWS S3 with CloudFront | Capable, but much more to operate. |

---

## 9. Decisions

### 9.1 Settled

| Decision | Outcome | Date | Where recorded |
|---|---|---|---|
| Technology stack | Approved as written in this document. | 2026-11-21 | This document. |
| Arabic digits and copy register | Arabic-Indic digits; simple, clear MSA. The site's Home page alone is in Jordanian Arabic (2026-12-27). | 2026-11-21 | §5.4. |
| Gradient Deck | No licence for its components; not used. | 2026-11-21 | §6.3. |
| Visual design direction | "Quiet Editorial", accepted as written. | 2026-11-21 | `docs/design/02-direction.md`. |
| Toast primitive (D1) | Base UI Toast replaces Sonner. | 2026-11-21 | §2, §3.10. |
| Interface sound (D2–D5) | The complete Reference A sound library: Cuelume (MIT, a dependency), fourteen cues in four materials, synthesized live; Eulen plays the `bubble` material under one philosophy of where, when and how often. On by default, with a per-account setting (`sounds_enabled` on `PATCH /v1/me/preferences`, eulen-backend PR #133) and a device-level value before sign-in. | 2026-11-30 | `docs/design/15-sound.md`. |
| Backend additions for the design system (D4, D10) | `sounds_enabled` (added 2026-11-29, eulen-backend PR #133) and `reduce_motion` (added 2026-12-03, eulen-backend PR #137) on `PATCH /v1/me/preferences`, made by a subagent under `CLAUDE.md` §1.3. Failure reference IDs (D9) need no addition: they use the existing `X-Correlation-ID` header (§4.1). | 2026-11-21 | `docs/design/12-design-system.md` §9–§10. |
| Digits in backend-authored Arabic text | All backend-authored Arabic numbers (streak counts, seat-notice dates and prices, the seat-fallback consent price) use Arabic-Indic digits. The consent version is now `2026-12-03` (after `2026-11-21`: the same words, with English prices grouped, `$1,234.50`, and the Arabic price followed by a left-to-right mark so its `US$` is not drawn as `$US`; lead decision under the founders' delegation, 2026-12-03); existing consents stay valid because charging and the offer's `consented` match on tier and price, not version. The seat notice payload now carries `amount` and `currency` instead of a preformatted `price`, so the frontend formats it in the user's locale. Notifications stored before the change still hold only `price`, and `GET /v1/notifications` returns them as stored, so the client's notification schema accepts both shapes. Exported reference page numbers keep Western digits, as bibliographic data (§5.4). | 2026-11-21 | `eulen-backend` PR #126. |
| Tooling: package manager, tests, lint, formatting, logging, icons | Node.js 26 LTS and pnpm 12; Vitest 5 and Playwright 1; Oxlint 1 and Prettier 3; LogTape 2 with Sentry 11; Lucide 1. TypeScript 7 confirmed across the toolchain. Decided under the founders' delegation; approved by the founders. | 2026-11-21 | §2, §2.2, §3.12–§3.14, §3.16, §3.17. |
| Sign-in token client | `@supabase/auth-js` 2.x on its own, PKCE flow, behind `src/lib/auth`. Decided under the founders' delegation; approved by the founders. | 2026-11-21 | §3.15, §4.1. |
| Performance budgets | Field Core Web Vitals at the 75th percentile; lab, interaction and byte budgets; their measurement. Decided under the founders' delegation; approved by the founders. | 2026-11-21 | §8.1. |
| Lab budget samples | The constrained (mobile) Lighthouse profile takes the median of five runs instead of three, against the same budgets; desktop stays at three. Founder decision. | 2026-12-05 | §8.1 B; `lighthouse/mobile.json`. |
| Lab TBT aggregation | On the constrained profile, Total Blocking Time is asserted on the median of the five runs' values instead of on one representative run; the 200 ms budget, the other audits and desktop are unchanged. Founder decision. | 2026-12-06 | §8.1 B; `lighthouse/mobile.json`. |
| Token protection | Mandatory security requirement set by the founders: CSP, content sanitization and session controls, and authentication tokens never reach logs or monitoring. It blocks the release of sign-in. | 2026-11-21 | §8.2. |
| Diagrams drawn by the server | Every chart and diagram inside an answer reaches the client as light and dark pictures the backend drew; the client draws none of those and loads no Mermaid. The CSP gains `img-src 'self' data: blob:` and nothing else. Founder decision; scope narrowed to answers by D30 (2026-12-03). | 2026-11-23 | §3.6, §8.2. |
| Profile pictures and presence | Pictures are fetched through the API with the bearer token into `blob:` addresses, cached by their immutable id and freed when the cache drops them; the CSP is unchanged. Presence arrives over the SSE client of §4.2 into a Zustand store, resumed with `Last-Event-ID`. Zustand joins the installed stack as its first user. Founder instruction. | 2026-12-03 | §2.3, §4.2, §4.5, §8.2; `docs/design/components/Avatar.md`. |
| Interface charts drawn by the client (D30) | Not every interface relies on data or pictures the backend sends: interface charts (the Bar Chart first) are general components the client draws, in HTML and CSS with the chart tokens, from values a page passes in, in any context (usage limits, study activity), not tied to the chat. No chart library is added. Founder decision. | 2026-12-03 | §3.6; `docs/design/06-color.md` §5.7; `docs/design/12-design-system.md` §9. |
| Model output's renderer | Streamdown with KaTeX and Shiki's core, behind `src/features/answer`, with no HTML sink and no change to the CSP or the Trusted Types policy; KaTeX's browser parse given the parse5 parser; 45 highlighted languages, each its own chunk; code drawn in the neutrals until a palette for code is chosen; citation markers placed by the backend (eulen-backend PR #150); the CSS built for browsers that read `:dir()` (Chromium and Edge 120). Founder instruction to build it; the choices within it by the lead, for founder review in its pull request. | 2026-12-05 | §3.6, §8, §8.1, §8.2; `docs/design/components/Answer.md`; `docs/design/06-color.md` §5.8; `docs/design/04-type.md` §3 |
| KaTeX on the 0.18 line | `katex` 0.18.11 for GHSA-238p-pmpm-9mq7, with `rehype-katex`'s copy held to it by a pnpm override until it declares 0.18. Founder decision. | 2026-12-05 | §2, §2.3; `pnpm-workspace.yaml`. |
| Components and styling as built (D32) | Eulen's own components on Base UI in plain CSS over CSS custom-property tokens are kept. shadcn/ui is not installed: its official registry is a source to port from, and a generated component replaces a hand-built one only when it demonstrably matches its quality. Tailwind CSS is not used, and there is no generated token module. Stylelint enforces logical sides and refuses raw colors, durations and easing curves. Supersedes the shadcn/ui and Tailwind lines of §2 and `AIMWARE_CONCEPT.md` §4.12–§4.13 for the web. Founder instruction. | 2026-12-04 | §2, §2.1, §3.3, §3.14, §5.1, §6.2; `docs/design/12-design-system.md` §6, §9; `docs/design/05-layout.md` |
| Frontend hosting | Railway, Pro plan, EU West (Amsterdam), on the stated conditions and acceptance checks, with Cloudflare Workers static assets as the alternative. Founder decision. | 2026-11-21 | §8.3. |
| Visual identity | Typefaces Inter (English) and Rubik (Arabic); one brand color, Royal Blue, on one background, Ivory, with semantic colors for system states; the name in Latin script in both languages; the founders' mascot as the logo, with no wordmark; illustrations drawn in-house as SVG. Founder decisions; the color and background choice, roles and tokens by design judgment, approved by the founders. | 2026-11-22 | §2; `docs/design/04-type.md`, `06-color.md`, `16-brand.md`, `17-character.md`. |
| First signed-in route's byte budget | 340 KB brotli when the new chat became the first signed-in route; 400 KB as Chat, Study groups and Library completed it; 420 KB as Eulen's character joined it. Every other budget unchanged. Founder decisions. | 2026-12-06, 2026-12-08, 2026-12-16 | §8.1 D. |
| The Writer's editors | Plate for documents and jsdiff for comparing versions (jsdiff approved by the founder); the spreadsheet and slide editors before launch, with no dependency added. Founder instruction and decision. | 2026-12-10 | §2.3, §3.9; `docs/design/31-writer-architecture.md`. |
| The Writer's formula engine | An engine of our own on formulajs (E1, option C); no WebAssembly engine, no GPL. Founder decision. | 2026-12-11 | §2.3; `docs/design/31-writer-architecture.md` §17. |
| Newsreader | The brand's typeface for its own lines alone: the name beside the mark, and Eulen's line under its character; Latin only. Founder instruction (D41), widened the same day. | 2026-12-16 | §2, §2.3; `docs/design/04-type.md`, `16-brand.md`. |
| Marketing site and domains | The marketing site at `eulen.ai` in this repository (`site/`), on TanStack Start with every page pre-rendered, its own Railway service; the app moves to `app.eulen.ai`; staging `staging.eulen.ai` and `app-staging.eulen.ai`; public prices only ever from the backend, read when the page loads; Turnstile on a pull-request preview by adding its hostname to staging's widget while it is open. Founder decisions; foundation only, with no page content until the site's design direction is set. | 2026-12-18 | §2, §2.3, §3.2, §8.2, §8.3. |
| Staff admin | Eulen's own dashboard at `admin.eulen.ai` in this repository (`admin/`), a static single-page app on the app's stack, its own Railway service in front of `eulen-backend`'s console; three screens, one role, English only. Founder decisions. | 2026-12-29 | §2, §3.2, §8.2, §8.3; `docs/design/56-admin.md`. |

### 9.2 Open

- **The marketing site's budgets** (§8.1): its byte and lab budgets, set with its first page.
