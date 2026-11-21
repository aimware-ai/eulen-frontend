# FRONTEND_TECH_STACK.md — eulen-frontend

The official technology standard for the Eulen web frontend: what the stack is, why each part was chosen, and the constraints that keep it compatible with `eulen-backend`.

- **Status:** Adopted by founder instruction on 2026-11-20 and formally approved by the founders on 2026-11-21. Permanent until the founders change it.
- **Authority:** This document is the primary source of technical truth for technology choices in this repository. `CLAUDE.md` governs how work is done (process, UX principles, copy, accessibility, verification). This document governs **what it is built with**. `eulen-backend` remains the source of truth for the API contract (`CLAUDE.md` §1.1). If this document and the backend disagree about the contract, the backend wins and this document gets corrected.
- **Changing it:** Adding, replacing or removing anything in §2 is an architecture decision. It needs `engineering-judgment:designing-architecture`, founder approval, and an edit to this document in the same change. Do not let a decision live only in code, a PR description or `CLAUDE.md`.

---

## 1. Inputs this stack was derived from

| Input | What it contributed |
|---|---|
| `eulen-backend/AIMWARE_CONCEPT.md` §4.12–4.13 | Founder decisions that predate this document: TypeScript + Vite, shadcn/ui as the exclusive component library, web first, Tauri desktop later. |
| `eulen-backend` source (§4 below) | Bearer-only auth, SSE-only streaming with `Last-Event-ID` resume, typed error envelope, CORS header allowlist. |
| An independent investigation of the competitor Anara's production frontend (November 2026) | A real production stack, used as a practical reference for patterns, not for visual identity. The findings this standard relies on are stated where they are used, and summarized in §6.1. |
| Review of 14 component and effect libraries | Which sources may feed components and effects, and which fail the accessibility or RTL floor (§6.2). |

---

## 2. The stack

Version lines were checked on npm on 2026-11-20. Exact versions are pinned by the lockfile, not by this table. Moving to a new **major** line is a change to this document.

| Layer | Choice | Line | Role |
|---|---|---|---|
| Language | TypeScript (strict) | 7.x | All source code. Confirm at scaffolding that the lint and editor tooling supports 7.x; if not, the fallback line is recorded here. |
| UI runtime | React | 19.x | Rendering. |
| Build | Vite | 8.x | Dev server and production build. |
| Routing | TanStack Router, SPA mode | 1.x | Type-safe routes, search-param state, route loaders, code splitting. |
| Styling | Tailwind CSS | 4.x | Utility styling on top of semantic tokens. Built-in container queries. |
| Components | shadcn/ui (official, ui.shadcn.com) | CLI 4.x | The exclusive component library. Components are copied into the repo and owned. |
| Primitives | Base UI (`@base-ui/react`) | 1.x | **The only** headless primitive layer: focus, keyboard, ARIA, positioning. |
| Animation | Motion (`motion`) | 14.x | **The only** animation engine. |
| Server state | TanStack Query | 5.x | Fetching, caching, invalidation, optimistic updates for REST calls. |
| Client state | Zustand | 5.x | Cross-component UI state that is not server data. |
| Validation | Zod | 4.x | Runtime validation of every backend response and every form. |
| AI streaming render | Streamdown | 2.x | Renders model markdown incrementally while it streams. |
| Tables | TanStack Table + TanStack Virtual | 9.x / 3.x | Headless tables, virtualized rows. |
| PDF | Lector (`@anaralabs/lector`) on PDF.js (`pdfjs-dist`) | 3.x on **5.x** | Document viewing, selection, highlighting. |
| Rich text | Plate (`platejs`) | 53.x | Reserved for the Writer when it is built. Not installed before then. |
| Notifications | Base UI Toast (part of `@base-ui/react`) | 1.x | Toasts on the same primitive layer as every other component (D1, §3.10). |
| i18n | FormatJS / react-intl | 12.x | ICU MessageFormat, CLDR plurals, locale-aware formatting. |

### 2.1 Rules that keep the stack coherent

1. **One primitive layer.** Every interactive component sits on Base UI. A component taken from a Radix-based source is ported to Base UI before it is committed. Mixing Radix and Base UI gives two focus-management systems in one app. Anara's production frontend is the cautionary example: it was observed partway through a migration from Radix to Base UI, with Radix still behind its Slot and AlertDialog components.
2. **One animation engine.** Motion only. GSAP, react-spring, anime.js and per-library engines are not added. CSS transitions and keyframes are allowed for simple state changes and are subject to the same reduced-motion rules.
3. **One component library.** shadcn/ui, via the official registry. Third-party registries are sources to port from (§6.2), never a second library installed alongside.
4. **No hand-rolled replacements** for anything in §2, and no second library doing the same job (no second toast, table, router, state or form-validation library).
5. **Every backend response is parsed with Zod** at the client-layer boundary. Components never see unvalidated JSON.

---

## 3. Decisions and rationale

### 3.1 React 19 + TypeScript + Vite 8

TypeScript and Vite are founder decisions (`AIMWARE_CONCEPT.md` §4.13). React is what shadcn/ui, Base UI, Streamdown, Lector, Plate and TanStack all target, so it is the only runtime that lets every other choice below stand. Vite 8 is the current line and is the build TanStack's tooling expects.

### 3.2 TanStack Router as an SPA, not a server-rendered framework

- Eulen is a signed-in workspace authenticated by a bearer token held in the client (§4.1). Server rendering cannot render a user's data without that token, so SSR buys little for the product surface. Anara reached the same conclusion: in its production frontend, the signed-in workspace runs with `ssr: false` behind a server-rendered shell.
- The desktop app is planned on Tauri (`AIMWARE_CONCEPT.md` §4.12), which serves a static bundle. An SPA ships there unchanged.
- TanStack Router gives typed routes, typed search params (URL state for filters, open panels and selected sources survives reload and deep links) and route loaders that prefetch through TanStack Query.
- **Upgrade path:** TanStack Start uses the same route tree. If public marketing pages later need SSR for search indexing, they can move to Start without rewriting the app. That is a future decision, not part of this standard.

**Rejected:** Next.js (server-first model fights bearer auth and Tauri), React Router framework mode (weaker type safety for search params), TanStack Start now (SSR cost with no current consumer).

### 3.3 Tailwind v4 + shadcn/ui + Base UI

- shadcn/ui is a founder decision. The official registry made Base UI its default primitive layer and supports RTL natively (`rtl: true` in `components.json`, `DirectionProvider`). That is why Base UI, not Radix, is the primitive layer.
- Tailwind v4: CSS-first configuration with `@theme`, native cascade layers, built-in container query variants (`@container`, `@sm:` …), logical-property utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`). Anara's production frontend still runs Tailwind v3.4; every library reviewed has moved to v4.
- **Tokens:** colors, type, spacing, radii, shadows and motion durations are semantic tokens defined once in CSS (`@theme` plus custom properties), with light, dark, increased-contrast and forced-colors variants. Values are expressed in OKLCH. Components use role names (`--color-surface`, `--color-text-secondary`, `--color-accent`), never raw values. The token **values** come from the founder-approved design direction (`CLAUDE.md` §4.1); this document fixes the mechanism, not the look.

### 3.4 Motion as the only animation engine

Motion covers layout animation, shared-element transitions, gestures, springs and exit animation, and exposes `useReducedMotion`. Animate UI, Sileo and UIArc already build on it, so porting from them does not introduce a second engine. Every animation has a reduced-motion alternative (cross-fade or none), and no animation blocks input.

### 3.5 TanStack Query + Zustand + Zod

- **TanStack Query** owns everything that comes from a REST call: caching, background refresh, invalidation after mutations, optimistic updates with rollback.
- **Zustand** owns client-only state that crosses components (panel layout, composer drafts, the active streaming turn's buffer). Server data is never copied into Zustand.
- **Zod** validates responses and forms. Schemas mirror the backend's Pydantic models and are written from the backend source, never guessed (`CLAUDE.md` §1.1).
- Streaming state (§4.2) lives in a dedicated store fed by the SSE client. When a turn ends, the affected Query caches are invalidated so REST state and streamed state converge.

### 3.6 Streamdown for model output

Streamdown renders markdown that is still arriving (unterminated code fences, half-written tables) without re-parsing the whole message on every delta. It ships sanitization (`rehype-sanitize` / `rehype-harden`), which `CLAUDE.md` §7.4 requires for untrusted model output. Its configuration must keep raw HTML disabled or sanitized, and every rendered block resolves its own direction (§5.2). Code, math and diagram rendering added to it must keep code and formulas LTR inside Arabic text.

### 3.7 TanStack Table + TanStack Virtual

Headless, so markup and styling stay ours and RTL is handled by our logical classes. Virtualization is required for any list that can grow without a fixed bound (Library items, sources, usage history). Shad Table was reviewed and is a pattern reference only: it mixes Table v8 and v9 and has no virtualization.

### 3.8 Lector on PDF.js

Lector is a React layer over PDF.js for viewing, text selection, search and highlights; Anara uses it in production. **`pdfjs-dist` is pinned to the 5.x line** because Lector 3.x declares `pdfjs-dist ^5.5.207` as a peer, while PDF.js itself has moved to 6.x. Consequences:

- Watch PDF.js security advisories. A fix released only on 6.x is an escalation (`CLAUDE.md` §8.1), not something to defer.
- Move to PDF.js 6 only when Lector supports it, as a change to this document.
- PDFCN was reviewed and rejected: it generates PDFs rather than displaying them and has no RTL or Arabic support.

### 3.9 Plate, later

Plate is reserved for the Writer. Anara's production frontend migrated to it from TipTap. It is not installed until the Writer is built, so it adds no weight before then.

### 3.10 Base UI Toast (founder decision D1, 2026-11-21)

Toasts use Base UI Toast, from the primitive layer every other component already uses (§2.1 rule 1). It replaces Sonner, which was originally listed here, so the app keeps one primitive layer and one focus-management system.

What it provides, as observed in the design study (`docs/design/research/2026-11-21-toast-motion-sound-study.md` §3) and stated in the Base UI Toast documentation (v1.9.0):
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

---

## 4. Backend compatibility constraints

These are read from the `eulen-backend` source on 2026-11-20. Re-read the source before building on them (`CLAUDE.md` §1.1, §7.1).

### 4.1 Authentication: bearer token, never cookies

- Every route except a short public list requires `Authorization: Bearer <token>` (`eulen/accounts/dependencies.py:147`, `PUBLIC_PATHS` at line 79).
- The token is a short-lived access token issued by the identity provider and refreshed by the client against that provider. The backend mints no session credential of its own (`dependencies.py:151–153`). The launch provider is Supabase Auth, reached as a generic OIDC issuer; the backend has no Supabase SDK (`eulen/accounts/identity.py:135–140`).
- CORS has `allow_credentials=False` (`eulen/security/headers.py:169`). Cookies are not used and must not be introduced.
- Requests may only send the headers in `ALLOWED_HEADERS` (`headers.py:79–87`): `Authorization`, `Content-Type`, `Idempotency-Key`, `If-Match`, `Last-Event-ID`, `X-Device-Signal`, `X-Turnstile-Token`, plus CORS-safelisted headers such as `Accept-Language`. A new header needs a backend change first.
- The only exposed response header is `X-Correlation-ID` (`headers.py:175`). Show it as a copyable reference in error states (`CLAUDE.md` §4.3).
- Token storage and refresh follow the identity provider's mechanism. Tokens are never logged, never written into URLs and never persisted anywhere else (`CLAUDE.md` §7.4).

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

**Event kinds** (`EventKind`, `streaming.py:64–269`): `queued`, `grounding`, `attachments_pending`, `delta`, `reasoning`, `course_context_missing`, `deep_research_suggested`, `skills`, `usage`, `budget`, `research_progress`, `council_stage`, `notification`, `accepted`, `waiting`, `stopped`, `withdrawn`, `turns`, `diagrams`, `done`, `error`. **Terminal** kinds: `done`, `error`, `stopped`, `withdrawn` (`streaming.py:299–301`).

**SSE routes:**

| Route | Method | Purpose |
|---|---|---|
| `/threads/{thread_id}/messages` | POST | Send a turn; the response is that turn's stream. |
| `/messages/{message_id}` | PATCH | Edit a message: forks the thread and streams a new answer, same stream shape (`router.py:422–449`). |
| `/messages/{message_id}/regenerate` | POST | Another answer; same stream shape. |
| `/generations/{generation_id}/stream` | GET | Reattach to a generation, exclusive of `Last-Event-ID` (`router.py:629–654`). |
| `/threads/{thread_id}/activity` | GET | A thread's running and queued turns; first event is a `turns` snapshot (`router.py:570–598`). |
| `/events` | GET | The user's notification stream, resumable (`router.py:685–727`). |

Send, edit and regenerate all take an `Idempotency-Key` header. A repeated key is the same submission, never a second one (`router.py:375–377`, `conductor.py:451–452`).

**Required client behavior:**

1. Use `fetch` with `Authorization`, `Accept: text/event-stream` and an `AbortController`. Parse the body with a `TextDecoderStream` according to the WHATWG event-stream rules: multi-line `data:`, `id:`, `event:`, comment lines, CR/LF/CRLF line endings, and chunks that split anywhere.
2. Record the last `id:` seen per stream.
3. On a dropped connection:
   - **Once a generation exists**, reconnect to `GET /generations/{generation_id}/stream` with `Last-Event-ID: <last id>`.
   - **While a submission is still queued** (`accepted`, `waiting`; these events carry no `id:` and there is no generation yet), re-send the same `POST` or `PATCH` **with the same `Idempotency-Key`**. The backend returns the existing submission and follows it again from `accepted`.
   - **Never re-send without the key, or with a new key**: that submits a new turn.
   - For `/threads/{thread_id}/activity` and `/events`, reconnect to the same `GET` route with `Last-Event-ID`.
4. Validate each event's `data` with a Zod schema per kind. An unknown kind is ignored and reported through the logging facility; it must not crash the stream, since the backend may add kinds.
5. On a terminal kind, a **turn or generation stream** (send, edit, regenerate, `/generations/{generation_id}/stream`) is finished: stop and do not reconnect. The **`/events`** stream also closes after a terminal event so the client "reconnects on its own terms" (`router.py:703–704`, `722–723`): reconnect it with `Last-Event-ID`, because it is the user's long-lived notification channel.
6. Treat keep-alive comments as liveness. A connection silent well beyond the 15-second keep-alive interval is considered dead and reconnected.
7. Reconnect with bounded exponential backoff and jitter. Refresh the access token before reconnecting after a `401`. Cancelling a generation is `POST /generations/{generation_id}/cancel` (`router.py:657`); aborting the fetch only closes our connection and does not stop the turn.
8. Stream `error` events carry `code` and optional `details`, **no copy** (`streaming.py:770–781`). The client's message catalog must hold user-facing text for every stream error code, in both languages.

Which field of a turn's stream or resources carries the `generation_id` used for reattachment is confirmed against the real backend when the client layer is built. It is not assumed here.

### 4.3 HTTP errors

Every typed failure has the envelope `{ "error": { "code", "message", "details" } }` (`eulen/accounts/errors.py:359–387`).

- `code` is stable. Branch on it.
- `message` is authored copy already resolved to the user's language, or `null` where there deliberately is none (for example a bare `429`). Show it when present. When it is `null`, use the client's own catalog entry for the code, never a raw code.
- `details` holds machine facts such as a limit window and its reset instant. Render instants in the user's time zone with `Intl`; never parse `message` for data.
- The backend resolves error language from `users.preferred_language`, falling back to `Accept-Language` before the account is known (`errors.py:434–450`). The client sends `Accept-Language` matching the active UI locale.

### 4.4 Business rules stay on the server

Plans (Idle, Plus, Pro, Max), entitlements, usage limits and capability availability are rendered from what the backend reports. The client never recomputes them (`CLAUDE.md` §1.1).

---

## 5. Arabic and RTL from day one

### 5.1 Direction

- `<html lang dir>` is set from the active locale **before first paint** (§7), so there is no flash of the wrong direction.
- shadcn/ui is configured with `rtl: true`; Base UI's `DirectionProvider` wraps the app.
- Only logical properties and utilities: `ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`/`text-end`, `border-s`/`border-e`, `rounded-s-*`/`rounded-e-*`. Physical `left`/`right` utilities and inline styles are not used. Lint against them.
- Directional icons (back, forward, chevrons, progress) mirror with `rtl:` variants. Non-directional icons (check, clock, media playback, logos) do not mirror.
- Motion that travels horizontally reads its direction from the document direction, never a hard-coded sign.

### 5.2 Mixed-direction content

- Each message, paragraph, list item and input resolves direction from its own content: `dir="auto"` on blocks, `<bdi>` around interpolated values and names.
- Code blocks, inline code, formulas and URLs are `dir="ltr"` inside Arabic text.
- Streamdown output follows the same rules, and every block has its own `dir="auto"`.

### 5.3 Arabic typography

- No `letter-spacing` on Arabic text. It breaks letter joining. Anara's `letter-spacing: -.02rem` on body text is not copied.
- No synthetic italics, no `text-transform`.
- Arabic gets its own type tokens: larger size and line-height than Latin at the same role, verified visually. The Arabic typeface is still to be chosen: candidates are in `docs/design/02-direction.md` §8, and the final choice is listed in that document's `unknowns`.
- Fonts load with `font-display: swap` and size-adjusted fallbacks so text does not shift when the font arrives.

### 5.4 Strings, plurals and numbers

- Whole-message keys with named placeholders in ICU MessageFormat. No concatenated fragments, no `count === 1` logic.
- Arabic plurals use all six CLDR categories.
- Numbers, dates, times, relative times and lists use `Intl` via react-intl. Locales are built in **one** module that sets the numbering system **explicitly** (`numberingSystem` / the `-u-nu-` extension), so output never depends on which CLDR version a browser ships.

**Founder decision, 2026-11-21: digits and register.**

- **Arabic UI uses Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) throughout.** The Arabic locale is built as `ar-u-nu-arab`. This covers every number the interface formats: counts, prices, dates, times, reset instants, queue positions, interface page indicators (for example the PDF viewer's current page), percentages and plural-bearing messages. Separators and signs come from CLDR for that locale; verify them visually.
- **Content keeps its own digits.** The UI never rewrites digits inside user-authored content (messages, documents, notes), model output, quoted source text, code, formulas, URLs, DOIs, file names, reference identifiers (such as `X-Correlation-ID`) or bibliographic data, including the page locators in citations and exported reference lists (founder ruling, 2026-11-21). These are content, not interface.
- **Numeric form fields accept both digit systems** and normalize them (`CLAUDE.md` §4.2 input tolerance), then show the value in Arabic-Indic digits.
- **Calendar:** Gregorian (`ca-gregory`), set explicitly, matching the ISO 8601 instants the backend sends and the academic calendar students work to.
- **Month names:** CLDR-standard Arabic month names (for example "سبتمبر"), never regional variants such as "أيلول" (founder decision, 2026-11-21). These are what `Intl` and the backend's `babel` produce for `ar`.
- **Register:** simple, clear, direct and approachable Modern Standard Arabic for every authored UI string. Use terms a student actually reaches for. Translate for meaning and context, never word for word. This matches `eulen-backend/EULEN_VOICE.md` §6. It governs authored UI copy only; the model's chat replies follow the backend's own language behaviour.
- **RTL and Arabic shaping** follow §5.1–5.3 without exception.

### 5.5 Parity

Every string exists in English and Arabic before a feature ships. A missing key fails the build.

---

## 6. Using Anara and the researched libraries

### 6.1 From Anara: patterns yes, identity no

**Adopted patterns:** shadcn idioms (`cn`, `cva`, slot composition) on Base UI; Lector on PDF.js; Streamdown for streaming markdown; Plate for rich text; container queries for components that live in resizable panels; a boot skeleton shown before JavaScript runs; route-level code splitting.

**Not adopted:** Anara's colors, typography, iconography, layout signatures and copy; Tailwind v3.4; a mixed Radix and Base UI primitive layer; debug probes and `REMOVE_BEFORE_MERGE_*` code in production bundles; `letter-spacing` on body text; General Translation.

Eulen's visual identity comes only from the founder-approved design direction (`CLAUDE.md` §4.1), recorded in `docs/design/02-direction.md`. No user-facing UI is built while that document's status is not `accepted`.

### 6.2 The researched libraries

These are **sources to port from**, not dependencies, unless a row says otherwise. Anything ported is rewritten onto Base UI, logical properties, our tokens and Motion, and must meet the `CLAUDE.md` §4.4 accessibility floor before commit. Check the license of every source before copying code.

| Library | Use |
|---|---|
| shadcn/ui (official) | The component library (§2). |
| Dashral | Main source for component breadth (data table, tree view, pickers, command, heatmap, gauge). Its RTL handling is the strongest of those reviewed. Port from Radix to Base UI. |
| Animate UI | Animated primitives, Base UI variant. License is MIT with Commons Clause: commercial use allowed, reselling the components is not. Convert physical classes to logical ones. |
| Gradient Deck | **Code may not be used.** No licence grants rights to its components (§6.3). It may be looked at as a general interaction reference only; no code, markup, styles or distinctive visual expression is copied or adapted. |
| MDXCN | Help, docs and changelog pages written in MDX. |
| Detent | Only if a wheel-picker need appears (it is a picker, not a visual system). |
| UIArc, Vanta UI, shadcnstudio, Shad Table, and the toast library studied as Reference A (`docs/design/research/2026-11-21-toast-motion-sound-study.md`) | References only (CSS Modules, closed source, Radix-only, mixed Table versions, or GSAP respectively). |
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

Components that live in panels whose width the user controls (chat column, document viewer, sources, Library) size themselves with container queries (`@container` and Tailwind's `@sm:`/`@md:` variants), not viewport media queries. Viewport media queries remain for page-level layout and safe areas.

### 7.2 Initial loading structure

As an SPA, the first paint comes from static `index.html`:

1. **Before any bundle loads**, a small inline script reads the stored locale and appearance preferences and sets `lang`, `dir`, the theme and the contrast attribute on `<html>`. No flash of the wrong theme or direction. If the hosting CSP disallows inline scripts, the script is allowed by hash, never by `unsafe-inline`.
2. **A static boot skeleton** in `index.html`, styled by inline critical CSS that uses the same tokens, mirrors the app frame (navigation, main column) so the swap to the live app causes no layout shift. It respects reduced motion and is announced as loading to assistive technology.
3. **Route-level code splitting** through TanStack Router. Heavy modules (PDF.js and its worker, Plate, syntax highlighting, math rendering) load only on routes that use them.
4. **Route loaders** prefetch data through TanStack Query (`ensureQueryData`). Pending UI appears only after a short delay so fast loads do not flash a spinner; once shown, it stays long enough not to flicker.
5. **Streaming answers render as they arrive** (`CLAUDE.md` §4.2's response-time budget); the skeleton is never used to hide a stream.

---

## 8. Platform and quality baseline

- **Browsers:** current Chromium, Firefox and Safari/WebKit, desktop and mobile. Features used must exist in all of them, or have a fallback.
- **Desktop:** the same SPA bundle runs in Tauri.
- **Accessibility:** WCAG 2.2 AA minimum (`CLAUDE.md` §4.4). Base UI supplies primitive semantics; we remain responsible for composition, labels, focus order and live regions.
- **Security:** model output, user input and attachment content are untrusted (`CLAUDE.md` §7.4). No raw HTML rendering without sanitization. No secrets in the bundle.
- **Package manager, test runner, lint and formatting tools, logging facility, and icon set** are chosen when the project is scaffolded and recorded here at that time. Until then none is part of this standard.

---

## 9. Decisions

### 9.1 Settled

| Decision | Outcome | Date | Where recorded |
|---|---|---|---|
| Technology stack | Approved as written in this document. | 2026-11-21 | This document. |
| Arabic digits and copy register | Arabic-Indic digits; simple, clear MSA. | 2026-11-21 | §5.4. |
| Gradient Deck | No licence for its components; not used. | 2026-11-21 | §6.3. |
| Visual design direction | "Quiet Editorial", accepted as written. | 2026-11-21 | `docs/design/02-direction.md`. |
| Toast primitive (D1) | Base UI Toast replaces Sonner. | 2026-11-21 | §2, §3.10. |
| Interface sound (D2–D5) | On by default, with a per-account setting (`sounds_enabled`, to be added to the backend). The original reference sounds were identified as Cuelume's `bubble` palette (MIT) and extracted losslessly, so no custom engine is built and Cuelume is not a dependency. The founders chose the Reference Original recordings for processing, success and failure; a small Eulen playback module plays them. | 2026-11-21 | `docs/design/15-sound.md`. |
| Backend additions for the design system (D4, D10) | `sounds_enabled` and `reduce_motion` on `PATCH /v1/me/preferences`, made by a subagent under `CLAUDE.md` §1.3 when production implementation begins. Failure reference IDs (D9) need no addition: they use the existing `X-Correlation-ID` header (§4.1). | 2026-11-21 | `docs/design/12-design-system.md` §9–§10. |
| Digits in backend-authored Arabic text | All backend-authored Arabic numbers (streak counts, seat-notice dates and prices, the seat-fallback consent price) use Arabic-Indic digits. The consent version is now `2026-11-21`; existing consents stay valid because charging matches on tier and price, not version. The seat notice payload now carries `amount` and `currency` instead of a preformatted `price`, so the frontend formats it in the user's locale. Notifications stored before the change still hold only `price`, and `GET /v1/notifications` returns them as stored, so the client's notification schema accepts both shapes. Exported reference page numbers keep Western digits, as bibliographic data (§5.4). | 2026-11-21 | `eulen-backend` PR #126. |

### 9.2 Open

| Decision | Why it is open | Blocks |
|---|---|---|
| Client for obtaining and refreshing identity-provider tokens | The backend accepts any OIDC token from the configured issuer; the client library is not chosen. | Sign-in and the API client layer. |
| Package manager, test runner, lint and formatting tools, logging facility, icon set | Not yet chosen (§8). | Project scaffolding, and with it all production code. |
