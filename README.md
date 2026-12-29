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
| `pnpm build` | Build for production into `dist/`. It also regenerates `src/routeTree.gen.ts`, and writes the CSP and the byte budgets' file lists into `server/generated/`. |
| `pnpm preview` | Serve the production build locally. |

**Configuration.** A build needs its public configuration: the API and sign-in server origins, the Turnstile site key and the environment's name (`.env.example` lists them, with Sentry's optional DSN). The build refuses to start without them, and production refuses http origins and Cloudflare's test key. `pnpm dev` falls back to the local sign-in stack below, so it runs with nothing set.

**Signing in locally.** `e2e/auth-server/compose.yaml` runs a real sign-in stack in Docker: Postgres, the GoTrue release `eulen-backend` deploys (with its role and `email_verified` hook SQL), a mail sink at <http://localhost:8025>, and this repository's production image at <http://localhost:8080>:

```sh
node e2e/auth-server/keys.mjs
docker compose -f e2e/auth-server/compose.yaml up --build --wait
```

Sign-up emails arrive in the mail sink; the captcha uses Cloudflare's always-passing test keys. Stop it with `docker compose -f e2e/auth-server/compose.yaml down -v`.

**Testing against a real backend.** `e2e/backend-stack/compose.yaml` runs a real `eulen-backend` beside that sign-in stack: its migrations, its API on <http://localhost:8000>, the worker every chat turn runs on, the one that processes Stripe's events and the one that reads attachments, with Postgres (pgvector), Redis and an S3-compatible object storage on <http://127.0.0.1:7070> that enforces the attachment bucket's CORS rule. Two doubles stand at the backend's external boundaries, and nothing else is one: a scripted model provider in place of the real one, and a Stripe stand-in (its API on <http://127.0.0.1:12111>, its payment page on <https://localhost:12443>) that answers the calls the backend makes to Stripe and sends Stripe's signed events back when a test pays. The staff's admin runs there too, its production image in front of the backend's console service. What each does, its control endpoint, and what is pinned are in `e2e/backend-stack/README.md`. It needs Docker and an `eulen-backend` checkout beside this repository (`../eulen-backend`), or its path in `EULEN_BACKEND_DIR`. The same commands work in Windows PowerShell and a POSIX shell:

```sh
node e2e/backend-stack/up.mjs                                  # builds the backend, starts everything, waits until ready
pnpm test:backend --project=chromium                           # every real-backend test, in one browser
pnpm test:backend --project=chromium plans.spec.ts             # plans, usage and billing alone
node e2e/backend-stack/stripe/check-shapes.mjs                 # the stand-in's shapes against Stripe's OpenAPI description
docker compose -f e2e/backend-stack/compose.yaml down -v       # stop it and delete its data
```

The first start builds the backend's image (about 1.9 GB) and takes minutes; later starts take about 30 seconds. The tests take about five minutes per browser, their design-preview build included; the plans tests are about two and a half of them. To build another backend commit, check it out in the backend repository and run `up.mjs` again; it names the commit it builds, against the one the tests are pinned to (`e2e/backend-stack/backend-commit.txt`). To use a real model provider, set `INFERENCE_API_KEY` (PowerShell `$env:INFERENCE_API_KEY = "..."`, POSIX `export INFERENCE_API_KEY=...`) before `up.mjs`; the key is never written to disk, and the tests skip themselves, since a real answer is not known in advance.

**The app.** Signed out, every address leads to sign-in (Google, Facebook, or email and password), sign-up, password recovery, and the email-link and OAuth landings; signed in, the workspace: Chat (a new chat at `/`, each thread at `/chat/$threadId`), the Dashboard (`/dashboard`, on a plan that includes it), the Library (`/library`), the Writer (`/writer`: documents saved as they are typed, with changes Eulen suggests reviewed as tracked changes, a version history and downloads), Flashcards (`/cards`), Study groups (`/groups`), Plans and Plan and usage (`/plans`, `/plan`), Tasks (`/tasks`, on a plan that includes it; Council is a mode of Chat, turned on in the composer, and `/council` addresses redirect into Chat), Notifications (`/notifications`) and Settings (`/settings`: the profile, the account, how Eulen answers, what it remembers, notifications and more), beside the rail of conversations (`docs/design/03-ia-map.md`, `19-workspace-architecture.md`, `20-chat.md`, `23-settings-account.md`, `27-notifications.md`, `30-council-and-tasks.md`, `32-writer.md`, `33-dashboard.md`). The production image is the root `Dockerfile`: the build, served by Caddy (`server/Caddyfile`) with the CSP and headers of `FRONTEND_TECH_STACK.md` §8.2–§8.3. It is served at `app.eulen.ai`.

**The marketing site.** `site/` is the public site at `eulen.ai`, a workspace package of its own on TanStack Start, every page pre-rendered to static HTML (`FRONTEND_TECH_STACK.md` §3.2): English at `/`, Arabic at `/ar`, in the app's typefaces and tokens. Home, Pricing, Institutions, About and Not found are built and wait for the founders' review at `/preview`, `/preview/pricing`, `/preview/institutions`, `/preview/about` and `/preview/not-found` (`docs/design/38-site-structure.md`); until they are approved, the front page carries no content. `pnpm --filter eulen-site dev` runs it, `pnpm --filter eulen-site build` writes its pages to `site/dist/client/` with its server's policy, and its image is `site/Dockerfile`, built from the repository's root (`docker build -f site/Dockerfile -t eulen-site .`).

**The admin.** `admin/` is the staff's own dashboard at `admin.eulen.ai`, a workspace package of its own on the app's stack: accounts and their plans, institutions and their seats, announcements (`docs/design/56-admin.md`). Its API is `eulen-backend`'s console service, reached at `/api` on the same origin. The real-backend stack above starts both, the admin on <http://localhost:8083>; signing in there needs Google, so the tests sign a session of their own (`e2e/backend/console.ts`). `pnpm --filter eulen-admin dev` runs it with a console on port 8100, and its image is `admin/Dockerfile`, built from the repository's root (`docker build -f admin/Dockerfile -t eulen-admin .`).

**Design playground.** Run `pnpm dev` and open `/preview` for the design playground: the Toast, the button family (Button, IconButton, ButtonLink, ButtonGroup, SplitButton, Link Button), the Dropdown, the Select, the Popover, the form controls (Input, Textarea, Number field, Checkbox, Radio, Switch, Slider, Date Picker, Time Picker), the surfaces (Badge, Chip, Avatar, Card, Announcement, Action Card), Facts, the Data Table, the Timeline, the Modal, Tabs, the Bar Chart, the Usage Meter, the Split Bar, Sources, Answer feedback, Follow-up questions, answers (model output as reading text: Markdown, code, formulas, citations and diagrams, with a recorded answer replayed as it streams), the Progress Bar, the Drop Zone, Eulen's character in every state and the sound library, every variant, size, state and cue, live, in English and Arabic, in light (Ivory) or dark with standard or high contrast, with full or reduced motion and sounds on or off. It opens in light whatever the device prefers. Previews exist only in the development server and in `pnpm build --mode design-preview` builds (the end-to-end tests use one); a production build compiles them out. `/preview/answer-stream` holds the recorded answer alone, streaming beside a field, where its interaction budget is measured.

## Check and test

| Command | What it checks |
|---|---|
| `pnpm typecheck` | TypeScript 7 in strict mode, for the app (`tsconfig.app.json`), for config and end-to-end files (`tsconfig.node.json`), for the admin (`admin/tsconfig.json`) and for the marketing site (`site/tsconfig.json`). |
| `pnpm lint` | Oxlint with type-aware rules; warnings fail. It also enforces the stack's import rules (`FRONTEND_TECH_STACK.md` §2.1). Then Stylelint over `src/**/*.css`: logical sides only, and no raw colors, durations or easing curves outside `src/styles/` (§3.14). |
| `pnpm icons` | Redraws the browser and app icons in `public/` from the brand masters (`docs/design/16-brand.md` §6); a unit test checks them. |
| `pnpm fonts:fallbacks` | Regenerates `src/styles/font-fallbacks.css` from the installed fonts, after a font update; a unit test fails until it is run (`docs/design/04-type.md` §4). |
| `pnpm format:check` | Prettier. `pnpm format` fixes formatting. Markdown and `docs/` are not formatted. |
| `pnpm test` | Unit and component tests (Vitest, jsdom, Testing Library). `pnpm test:watch` reruns on change; `pnpm test:coverage` adds a coverage report. |
| `pnpm test:e2e` | End-to-end and accessibility tests of the design playground and the first screen (Playwright with axe) against a design-preview build, in Chromium, Firefox and WebKit. Install the browsers once with `pnpm exec playwright install`; add `--project=chromium` to run one browser. |
| `pnpm test:app` | The whole app against the local sign-in stack above (start it first): every sign-in flow, sessions across tabs and refreshes, the token-leak and CSP tests, and accessibility in both languages and every appearance (`e2e/app`). The interaction budgets run alone: `pnpm test:app --project=performance --workers=1`. With `EULEN_E2E_API=real`, the signed-in screens talk to a real `eulen-backend` on port 8000 instead of the tests' stand-in. |
| `pnpm test:backend` | The conversation engine and the Chat screen against a real `eulen-backend` (start `e2e/backend-stack` first, above): sending, streaming, stopping, resuming after a dropped connection and re-sending a queued submission through a test-only page (`/preview/engine`, design-preview builds only); and through the screen itself, the first message making its thread, a file uploaded to storage and read (and a disguised one refused), rename, archive and Undo, a waiting message reworded and withdrawn, an edit's versions and continuing an older one, and a refused message coming back to the composer; searching conversations (Arabic spellings folded) and opening at the match, the archive and bringing a thread back, and the memory an answer used (`history.spec.ts`); setup for each role (`onboarding.spec.ts`); and plans, usage and billing through the app's own pages, with Stripe stood in at the backend's boundary (`plans.spec.ts`, the scenarios of `docs/design/21-plans-usage-billing-architecture.md` §16.3): paying for a plan and its confirmation, late and missing webhooks, Back from the payment page, one checkout per key, extra credits at a block, billing settings, the refusals, a paused and a past-due plan, activation keys, the fallback card, and first payments that need authenticating; and the staff's admin with the real console (`admin.spec.ts`): plans given, ended and bought over, a renewal stopped, institutions and their keys, accounts suspended and closed, announcements, and who is let in; each checked against what the backend stores (`e2e/backend`). |
| `pnpm size` | The byte budgets (`FRONTEND_TECH_STACK.md` §8.1 D): initial JavaScript, the entry and the first signed-in route, 420 kB brotli; initial CSS 40 kB; message rendering and the PDF viewer 200 kB each and the Writer 250 kB, each loaded on demand; every other chunk 120 kB (`.size-limit.ts`). Run `pnpm build` first. |
| `pnpm lighthouse` | The lab budgets (§8.1 B) with Lighthouse CI on `/sign-in` and `/verify`, constrained mobile (median of five runs) and desktop (median of three), against the image the local stack serves, through its TLS and HTTP/2 edge at <https://localhost:8443> (as Railway serves it). |
| `pnpm test:site` | The marketing site's production image in Chromium, Firefox and WebKit: each language's page in its language and direction under the enforced policy, and the server's addresses, redirects and headers (`e2e/site`). Start the image first: `docker run --rm -p 8081:8080 eulen-site`. |
| `pnpm test:admin` | The admin's production image in Chromium, Firefox and WebKit, with the console's answers given in the browser: every screen under the enforced policy and in every appearance, the acts by keyboard, a session ending, and the server's headers and failures (`e2e/admin`). Start the image first: `docker run --rm -p 8082:8080 -e CONSOLE_URL=http://127.0.0.1:9 eulen-admin`. |
| `node build-tools/lighthouse-tiers.ts lighthouse/report/mobile` | Reads those reports by the runner that measured them: each page's Total Blocking Time against its runner's tier, and whether a failure is a regression or inconclusive (`FRONTEND_TECH_STACK.md` §8.1 B, "When the lab budget fails in CI"). CI writes the same table to the Lighthouse job's summary. |

## Project layout

| Path | Holds |
|---|---|
| `src/main.tsx` | The entry point: mounts the router. |
| `src/router.tsx` | Creates the router. |
| `src/routeTree.gen.ts` | Generated from `src/routes/` by the build. Committed; CI fails if it is out of date. |
| `src/components/` | Components; one folder each, with its styles and tests. |
| `src/routes/` | One file per route: `_public.*` the sign-in steps, `_app.*` the signed-in pages, with their guards. |
| `src/features/auth/` | The sign-in screens: forms, the captcha, the provider buttons, the link and OAuth landings. |
| `src/features/shell/` | The public frame, Settings, not-found, the error screen, and the signed-in scope. |
| `src/features/chat/` | The signed-in workspace and Chat: the frame and rail, the conversation, the composer, the source panel. |
| `src/features/conversation/` | The conversation engine: threads, live turns and their streams, and the hand-off between them. |
| `src/features/attachments/`, `src/features/drafts/` | Files on their way to the backend (hashed in a worker, put to storage at the signed address), and each thread's unsent draft in the tab. |
| `src/lib/auth/` | Sign-in: the only importer of `@supabase/auth-js`; the session, the token source and the auth redirects. |
| `src/lib/i18n/` | Locales, the app's English and Arabic message catalog, the provider, and the interface language's preference. |
| `src/lib/log/` | The logging facility (LogTape), and Sentry with its scrubbers. |
| `src/lib/sound/` | Interface sounds: the fourteen cues (Cuelume), their timing rules, the on/off setting, and `cue()`. |
| `src/styles/` | The design tokens (written once, here), the fonts and their metric-matched fallbacks. |
| `src/preview/` | Design previews (development and `design-preview` builds only), with the playground's own message catalog. |
| `build-tools/` | The build's configuration checks, the CSP, precompression and the icons. |
| `public/` | The icons and the web app manifest, copied to the build's root as they are. |
| `server/` | The Caddy configuration of the production image. |
| `site/` | The marketing site: its routes (`site/src/routes/`), its locales, its stylesheet over the app's tokens, its build step for the policy, its server and image. |
| `admin/` | The staff's admin: its routes (`admin/src/routes/`), its three screens, its client for the console, its build step for the policy, its server and image. |
| `src/test/setup.ts` | Shared setup for unit tests. |
| `e2e/` | Playwright tests: the playground's at the top, the whole app's in `e2e/app`, the site's and the admin's images in `e2e/site` and `e2e/admin`, the conversation engine's against a real backend in `e2e/backend`, the local sign-in stack in `e2e/auth-server` and the real-backend stack in `e2e/backend-stack`. |
| `docs/` | Design and engineering documents. |

Tests sit next to the code they test, named `*.test.ts` or `*.test.tsx`.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`:

- **Checks:** type check, lint, format check, unit tests with coverage, build, the generated route tree is current, and the bundle budget.
- **End-to-end:** the playground's Playwright tests, once per browser (Chromium, Firefox, WebKit).
- **App:** the local sign-in stack in Docker and the whole app against it, once per browser.
- **Site** and **admin:** each one's production image, once per browser.
- **Lab budgets:** Lighthouse CI against the production image.

`.github/workflows/real-backend.yml` runs `pnpm test:backend` against a real `eulen-backend`, once per browser, on pull requests and on demand (with an optional backend commit). It needs the repository secret `EULEN_BACKEND_READ_TOKEN`, a read-only token for the private `aimware-ai/eulen-backend`; without it the workflow says so and skips the tests.

A change merges only when every job passes (`CLAUDE.md` §10).
