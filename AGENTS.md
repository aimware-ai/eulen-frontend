# CLAUDE.md / AGENTS.md: eulen-frontend

Instructions for agents working in this repository. Read this file before any task: it governs how work is done. `FRONTEND_TECH_STACK.md` governs what the frontend is built with (§1.2); read it before development or architectural work.

`CLAUDE.md` and `AGENTS.md` are identical copies: change both together. Code and documents cite sections by number, so keep the numbers and the bold names of rules.

---

## 1. What this repository is

`eulen-frontend` (private, `aimware-ai/eulen-frontend`) is the web frontend of **Eulen**, Aimware Labs' bilingual (English and Arabic) AI study and research assistant.

Sibling repositories under `Desktop\aimware\`:

| Repository | Relationship |
|---|---|
| `eulen-backend` | Eulen's backend, the **source of truth** for product behavior and the API (§1.1). Agents here may enhance it (§1.3). |
| `aimware-backend`, `aimware-frontend` | Aimware Labs' own systems, not part of Eulen. Their design, copy and UI patterns are **not** a reference here. |

- **Plans** are **Idle, Plus, Pro, Max**: the only plan names permitted in code, copy, tests or analytics, with the identifiers `eulen-backend` defines.
- **"Eulen"** is the product name in identifiers, routes and prose. "MVP" means launch scope only, never a product name or identifier prefix.

### 1.1 `eulen-backend` is the source of truth

- Read the contract in the implementation in `..\eulen-backend`, not only its documentation: routes, schemas, authentication, streaming, error shapes, limits, state transitions.
- The UI represents what the backend does. Never invent fields, states or rules, and never reimplement business rules (usage limits, plan entitlements, capability availability) in the client: render what the backend reports.
- If the contract lacks something, enhance `eulen-backend` under §1.3. Never work around it with undocumented fields, client-side patching or guessed behavior.

### 1.2 `FRONTEND_TECH_STACK.md` is the technology standard

It is the founder-adopted standard: the stack and its rationale, backend constraints (bearer auth, the fetch-based SSE client with `Last-Event-ID` resume), Arabic and RTL infrastructure, and open decisions.

- Consult it before adding, upgrading or replacing a dependency, scaffolding, choosing a pattern or building the API client layer.
- Build only with what it lists, and never add a second library for a job it already assigns (primitives, animation, router, state, table, toast, i18n).
- Changing the stack needs `designing-architecture`, founder approval, and an edit to that document in the same change.
- Where it disagrees with actual `eulen-backend` behavior, follow the backend and correct the document in the same change.

### 1.3 Authority to enhance `eulen-backend`

Agents here have full authority, with the founders' explicit encouragement, to propose and implement small or medium enhancements to `eulen-backend` that improve the product experience.

- **The frontend must be natively supported by the backend.** Decide boldly and on evidence: dedicated surfaces, fields, datasets, queries, endpoints, options and configuration that give users more flexibility and control.
- **Be proactive.** Identify and assess these enhancements without waiting for instructions.
- **Delegate backend implementation to a subagent (mandatory).** The primary agent does not write backend changes itself. It reviews the subagent's output, requests changes, runs the required validation and approves the result before continuing its own work.
- A backend change larger than medium scope is escalated (§8.1).

### 1.4 Instruction priority

These instructions, foremost this file, are the highest authority for every agent working in this repository, including its subagents, and take precedence over `eulen-backend`'s instructions where the two conflict. This does not change §1.1: what `eulen-backend` actually does remains the source of truth for what the UI represents.

---

## 2. Precedence

When guidance conflicts, resolve it in this order:

1. **Hard constraints**: the copy prohibitions and honesty rule (§6), the accessibility floor (§4.4), security (§7.4).
2. **Actual `eulen-backend` behavior** (§1.1).
3. **`FRONTEND_TECH_STACK.md`** for technology choices (§1.2).
4. **The established design system and committed design direction** (§4.1).
5. **The UX principles in §4.**
6. **Skill guidance** (§3) for execution detail.

The engineering skills and §7 govern *how* all of this is built. For a genuine conflict at one level, choose the strongest user outcome (clarity, accessibility, consistency, honesty) and say why; escalate if the choice changes product behavior or is hard to reverse. When an explicit founder instruction conflicts with this file, name the conflict once, then follow the instruction for that task.

---

## 3. Mandatory skills

Load each applicable skill with the Skill tool *before* the work it governs, and more as the task shifts. This is mandatory. The two families apply together; neither replaces the other.

### 3.1 `engineering-judgment:*`: every coding task

Any task touching code, configuration, build, CI, tests, scripts or tooling. First load `engineering-judgment`, then `assessing-change-risk`: the risk tier decides the workflow in §10.

| Situation | Skill |
|---|---|
| Writing or fixing code | `implementing-changes` |
| New modules, state or data-flow structure; a new dependency, framework or abstraction; splitting work across agents; a spec | `designing-architecture` |
| The `eulen-backend` client layer; public interfaces of shared components, hooks or utilities | `designing-apis` |
| Network calls, streaming, retries, timeouts, interrupted or resumed work, request IDs, logging | `handling-errors` |
| Before declaring a task complete | `verifying-work` |
| Reviewing a diff or PR, or answering findings | `reviewing-changes` |
| Commits, PRs, flags, rollout, anything reaching `main` | `shipping-safely` |

### 3.2 `frontend-craft:*`: anything that could affect UX, UI or visual outcome

Start with `using-frontend-craft` (the router), then every skill that applies. "Could affect" includes shared components and tokens, dependency upgrades that touch rendering, data-fetching changes that alter loading, empty or error states, routing, localization, performance and any copy edit. **If unsure, treat the task as affecting UI.**

| Situation | Skill |
|---|---|
| New surface or restyle without a committed direction | `design-direction` |
| Navigation, screen and state inventory, disclosure, modality | `interface-architecture` |
| Tokens, theming axes, component API conventions | `design-system-architecture` |
| Color, themes, dark mode, contrast, forced colors | `color-and-theming` |
| Type styles, scale, fonts, large text | `typography-system` |
| Layout, spacing, breakpoints, RTL, safe areas, targets | `layout-and-responsiveness` |
| Building components or screens | `component-implementation` |
| States, feedback, forms, undo, confirmation, input modalities | `interaction-design` |
| Transitions, animation, reduced motion | `motion-design` |
| Translucency, blur, elevation, floating controls | `materials-and-depth` |
| Every UI task | `accessibility-engineering` |
| Any user-visible string, in either language | `ux-writing` |
| Critiquing an existing interface | `design-review` |
| Any claim about Apple guidance | `apple-guidance-lookup` |
| Before declaring UI-affecting work complete | `visual-qa` |

### 3.3 Rules for applying skills

- Where a skill assumes another framework or tool (for example Next.js), apply its principles on this repository's stack. Never introduce a framework, library or tool because a skill assumes it: that is a stack change (§1.2).
- Never state Apple guidance from memory as fact. Verify it with `apple-guidance-lookup`.
- Name the skills you applied in the final report.

---

## 4. UX and UI principles

**The entire product experience exists to serve the user.** Every surface, feature and capability serves one goal: a superior UX, as warm, comfortable, approachable and personal as possible. "Personal" means built from the user's real data, never fabricated (§6, item 3).

### 4.1 Direction and identity

- **The craft bar is Apple's**, as encoded in `frontend-craft`: clarity, content first, purposeful motion and depth, detail in every state. Apple supplies principles, not native chrome: Eulen behaves like an excellent web application in every supported browser, not a copy of an iOS or macOS app.
- **Do not invent visual identity.** Color, type, iconography, spacing and motion come from the design system's tokens, with no ad-hoc values. If something is missing, extend the system through `design-system-architecture` and flag the addition in your report.
- **A new surface with no committed direction** needs a written brief (`design-direction`), approved by the founders, before any UI is built.
- These rules and the app's design direction govern the app. The marketing site is free of them (§4.6).
- **Design how it works, not only how it looks.** Judge changes by behavior, flow and every state: empty, loading, partial, error, offline, over-limit, success.

### 4.2 Operating rules

- **Choices (Hick).** Show only the options the task needs. One primary action per view.
- **Targets (Fitts).** Interactive targets are at least 44×44 CSS px (inline text links excepted). Frequent actions sit where attention and the pointer already are.
- **Conventions (Jakob).** Interaction patterns follow established web conventions.
- **Memory (Miller, revised by Cowan).** Plan for about four chunks held in mind. Never make users carry information between screens: show options, labels and context.
- **Complexity (Tesler).** The system absorbs irreducible complexity. Never hide a control the user genuinely needs.
- **Input tolerance (Postel, tempered by RFC 9413).** Accept varied forms, normalize them, show what was understood. Never silently guess on consequential input.
- **Response time (Nielsen's 0.1 / 1 / 10 s).** Acknowledge every action within about 100 ms. Beyond about 1 s, show progress in place, and stream answers as they are generated. Beyond about 10 s, show determinate progress where possible, let the user keep working, and offer a way to cancel.
- **Grouping (proximity, similarity, common region).** Group with spacing first, containers only when spacing is not enough. Elements that look alike behave alike.
- **Emphasis (visual hierarchy, Von Restorff).** Use size, weight, contrast and position. One emphasized element per view.
- **Disclosure.** The primary path is always visible. Advanced or rare options sit behind at most two levels.
- **Order (serial position).** The most important items go at the start or end of lists and navigation.
- **Parsimony (Occam).** Among solutions that serve the user equally, choose the one with fewer elements and assumptions. Remove rather than add.
- **Feedback loops.** Every action gets a perceivable response that says whether it worked.
- **Peak and end.** Invest most in the intense moments (errors, limits, recovery) and in how each flow ends.
- **Progress (goal gradient).** Indicators reflect real progress only, never fabricated or "endowed".
- **Narrative surfaces (onboarding, feature introductions, upgrade explanations).** Lead with the user's reason (why), then how, then what, and only when the why is specific and true.
- **Claims.** A claim about what Eulen does for the user must be something they can picture, that can be checked, and that is specific to Eulen. Functional UI text aims for clarity, never cleverness. A founder-instructed marketing claim is the exception (§6, "Founder-instructed exceptions").

### 4.3 Resolved tensions

| Tension | Resolution |
|---|---|
| Ship fast vs. perfect craft | Speed comes from narrower scope, never lower quality. Each slice is small, complete and finished to the full bar. |
| Full effort on every task vs. pragmatism | Process scales with risk tier. The quality of what a user sees does not. |
| Explore alternatives vs. converge | Every exploration ends at a decision point. Choose, and record why. |
| Distinctiveness vs. convention | Distinctive in identity and value. Conventional in interaction. |
| Visible options vs. minimalism | Primary path visible, the rest progressively disclosed (§4.2). |
| Shortcuts vs. minimal surface | Accelerators are additive and discoverable, never required, and never take visual space from novices. |
| Undo vs. confirmation | Prefer undo. Confirm only destructive or irreversible actions. |
| System status vs. non-disclosure (§6.1) | Describe status in user terms ("Searching sources", "Reading your file"), never by naming internal systems or providers. |
| Personalization vs. consistency | Personalize content and ordering, only from real user data. Layout and control placement stay fixed. |
| "Errors in plain language, no codes" vs. supportability | Plain-language message with a concrete next step. A copyable reference ID may appear in a secondary position. |
| Self-explanatory design vs. help | Aim for no help being needed. Contextual help is a fallback, never a patch for a flawed design. |
| Aesthetic appeal vs. usability | Polish raises *perceived* usability only. Prove usability by testing behavior. |

### 4.4 Accessibility floor (hard constraint)

**WCAG 2.2 AA at minimum**, verified across Apple's nine accessibility areas (`accessibility-engineering`). An inaccessible feature is not complete.

Every feature provides complete keyboard operation with visible focus, correct screen-reader semantics, usable layouts at large text sizes, dark and increased-contrast appearances, forced-colors support, reduced-motion alternatives, meaning never conveyed by color alone, and the target sizes in §4.2.

**Testing exceptions for the marketing site** (founders' decision, 2026-12-20; `docs/design/38-site-structure.md` §9.1). For `site/` only, three checks are permanently not required, and are not owed where a site document lists them as not verified:
- testing with a screen reader (VoiceOver or any other);
- testing on a real phone;
- measuring motion's frame times on a low-end device.

The floor itself still binds the site in full, verified by automated means: role and name queries in unit tests, an axe WCAG 2.2 AA scan of each page in the site's end-to-end tests, and scripted keyboard and display runs. The app keeps every check.

### 4.5 How to treat these laws

They are heuristics, mostly from laboratory tasks. Use them as design inputs, validate against real behavior, and never cite a number (for example "7±2" or "400 ms") as a law. Use the budgets above.

### 4.6 The marketing site

The marketing site (`site/`, served at `eulen.ai`) is **free, open and creatively unrestricted** (founders' decision, 2026-12-19).

- **What it keeps from the app:** only the minimum brand identity: the name and its lockup, the mark, Royal Blue, Ivory, and Eulen's character.
- **What it is free of:** the app's design direction (`docs/design/02-direction.md`) and its design system's limits, including the identity rules in §4.1, the restraint on color, scale and motion, and where Eulen's character may appear. It writes its own values in `site/src/styles/site-tokens.css`, and designs may be explored and built for the founders to review without an approved brief.
- **Expressive and user-facing.** Creative and warm, it speaks to people's deepest needs and aspirations and the value Eulen brings them, never about technology or architecture.
- **What still binds it:** the accessibility floor (§4.4, with its testing exceptions), the bilingual experience (§5), the copy constraints and honesty rule (§6), and security (§7.4).

---

## 5. Bilingual experience: English and Arabic

- **One experience, two languages.** Every feature, state, error and string exists in both, at full parity.
- **RTL is first-class.** Use logical (start/end) properties, never physical left/right.
  - **Mirror** layout and directional icons (back, forward, progress).
  - **Do not mirror** non-directional icons (checkmarks, clocks, media playback, logos).
- **Mixed-direction text is the norm.** Isolate interpolated values and user or model content so each renders in its own direction. Each message, paragraph and input resolves direction from its own content. Code, formulas and URLs stay LTR inside Arabic text.
- **Strings.** No hard-coded user-visible strings and no concatenated fragments: whole-message keys with named placeholders. Arabic has six plural categories (zero, one, two, few, many, other), so use plural rules, never `count === 1` logic.
- **Formatting.** Numbers, dates, times and lists use locale-aware formatting. Digits and register follow the locale configuration (`FRONTEND_TECH_STACK.md` §5.4: Arabic-Indic digits, simple and clear Modern Standard Arabic). If it does not cover your case, escalate rather than choose.
- **Arabic typography.** Never apply letter-spacing (it breaks letter joining), synthetic italics or case transforms. Check size and line height in Arabic specifically: it generally needs more of both than Latin at the same nominal size.
- **Verification.** Verify every UI change in both languages and both directions (§9).

**Product positioning: bilingual support is a baseline, not a feature** (founder decision, 2026-12-21). Build it to the full standard of this section, but never pitch it: no headline, lead, plan line, comparison row or marketing claim presents "works in English and Arabic" as a reason to choose Eulen or a plan. State it only where a user needs it to act, such as a language setting or a help answer.

---

## 6. Copy constraints (hard constraints)

These bind **every string a non-employee can read**, in both languages: UI labels, status and error messages, empty states, notifications, emails, metadata, alt text. They restrict content; tone and style come from `ux-writing`. Code comments, commit messages and internal engineering documents are exempt.

1. **No internal disclosure.** Never reveal or hint at internal technologies, models, providers, third-party services, retrieval, indexes, data sources, infrastructure or "how it works". Describe what the user brings and what the user gets, never what happens in between.
2. **No demographic address.** Never address or target a religion, gender, race or nationality, and never position the product by geography or region. Speak to people through situations (a deadline, a difficult chapter), never as members of a category.
3. **Honesty.** Never fabricate personalization, insight, urgency, scarcity, social proof, status or progress. Reflect only what the data supports. No dark patterns: no deceptive defaults, disguised actions, obstructed cancellation or guilt-driven copy.

**One usage allowance** (project-wide rule, founder decision of 2026-12-21). Wherever plans are priced, compared or marketed (the marketing site, the app's Plans screen, any plan comparison), messages and web searches are **one usage allowance**. Never show them as two rows or state an allowance for each. Each paid plan's allowance is stated as the founders set it, relative to Plus: Pro **4×** and Max **6×** (`ADVERTISED_ALLOWANCE`, `src/features/billing/compare.ts`). Idle's allowance is its one free answer. This is positioning, not a ratio of the backend's windows, and `eulen-backend` stays unchanged: the app's usage meters, limits and limit messages show the real pools and figures the backend reports and enforces.

**Founder-instructed exceptions** (founder decision of 2026-12-21). A marketing claim or positioning a founder explicitly instructs, such as the advertised allowances above, is an intentional exception to this file, including items 1 to 3 and §4.2's claims rule. Follow it exactly as written: do not override, soften or reinterpret it, or substitute a figure you derived. If it is ambiguous, ask before acting. Record each exception, with its date, where it is implemented and in the relevant design document, so it is never mistaken for a defect.

---

## 7. Engineering rules

### 7.1 Understand before acting

Ground every decision in the actual code, here and in `eulen-backend`, not in documentation alone or memory of how something usually works. Understand data flow, control flow and error paths before changing them. Cite files, lines and functions in findings.

### 7.2 Scope discipline

- Deliver what was asked. No unsolicited features, refactors or "improvements", except the `eulen-backend` enhancements §1.3 asks for.
- When scope is unclear, ask. When several interpretations exist, present them rather than picking one silently.
- Never settle an unmade product decision inside an implementation: escalate it (§8).
- §8 outranks this section for anything you discover.

### 7.3 Code standards

- **Shipped code contains no mocks, stubs, simulated data or placeholder content**: no lorem ipsum, fake records, or `TODO` standing in for work. Test doubles belong in tests only.
- **Minimal surface, complete inside it.** Write the least code that fully solves the problem, with no speculative abstraction, configurability or features. Handle every *reachable* failure and edge case, and invent none that cannot occur.
- **Complete, production-grade work.** Never present partial work as finished. If part is blocked, finish the rest and state what is missing and why.
- **Follow existing patterns.** Match the surrounding conventions, naming and structure.
- **Prefer well-maintained dependencies** over hand-rolled equivalents. Adding one is an architecture decision (`designing-architecture`).
- Use the project's logging facility, never ad-hoc console output. Never remove existing validation or error handling. Never rely on browser- or vendor-specific quirks. Verify that a language or platform feature exists in every supported target. Do not optimize without measurements.

### 7.4 Security (hard constraint)

- All client code is public. Never embed secrets, keys or privileged endpoints. Never log or persist credentials or tokens outside the mechanism `eulen-backend` defines.
- Treat model output, user input and attachment content as untrusted. Never render it as raw HTML or executable content without sanitization.
- Never weaken an authentication, authorization or abuse-prevention flow the backend enforces.

### 7.5 Critical paths

These always receive exceptional scrutiny and several layers of validation. Evaluate blast radius first, and keep every change reversible through version control.
- authentication and session handling
- the client layer consuming the `eulen-backend` API
- plan, billing and usage-limit flows
- conversation data integrity
- localization and direction infrastructure
- shared design tokens and base components

---

## 8. Discovered problems, escalation and dead code

### 8.1 Never knowingly leave a discovered problem behind

**This rule is binding and outranks scope discipline.** Once you discover a defect, a failing or flaky test, a regression, an accessibility, RTL or visual flaw, a mismatch with `eulen-backend`, an inconsistency between sources of truth, a gap in error handling, a broken link, misleading code or a decision never made, you must **resolve or escalate it**. "Pre-existing", "out of scope" and "already failing on `main`" explain a problem; they do not resolve it. Neither does noting it in a summary.

- **Resolve**: find the real cause in the code, fix it to the full standard of this file, and verify the fix by running it.
- **Escalate** only when the fix needs a founder's judgment: a product or scope decision, an architectural decision reaching beyond the change, a security, privacy or legal trade-off, a backend change larger than medium scope (§1.3), or a fix whose blast radius exceeds the task.

Escalate *before* proceeding, with `AskUserQuestion`: the finding, the options, the consequences of each and your recommendation. Then do what is decided, and meanwhile continue whatever does not depend on the answer. Cost is never a reason for silence: if a fix would swamp the task, say what it would take and the risk of waiting.

For everything else, decide, state the assumption and carry on. Do not end a turn by announcing or offering work the task already includes.

### 8.2 Leave no dead code behind

A change is finished only when everything it made obsolete is gone, along with any dead code you find, whoever left it: unused imports, functions, types and constants; props, state and return values nothing reads; unreachable branches and guards; commented-out code; orphaned files, styles, tokens, locale keys, assets and fixtures; tests for behavior that no longer exists; comments describing how things *used* to work.

Delete rather than deprecate or comment out. Verify removals by running the code. If a removal is genuinely unsafe, escalate per §8.1.

---

## 9. Verification and testing

**Read → Understand → Verify → Plan → Implement → Test → Re-verify.** For multi-step tasks, state the plan as `step → verify: check` before starting.

- **Local** runs are fast and narrowly scoped: type checks, lint, the specific tests and targeted visual checks for what you changed. Split slow runs into independent parts and run them together, without overloading the machine or skipping a check.
- **CI (GitHub Actions)** runs full test suites, the full `visual-qa` matrix (viewports, light and dark, increased contrast, forced colors, reduced motion, large text, RTL, all states, all browsers including WebKit) and anything slow. Check results with `gh`. A task is not complete while its CI runs are failing or pending.
- **Real backend.** Every claim about actual system behavior (integration, streaming, errors, limits, auth) is verified against a real running `eulen-backend`, started by that repository's documented means. Tests using doubles prove the client logic, not the integration.
- **Bug fixes** start with a failing test that reproduces the bug.
- **Report faithfully.** Show commands and outputs. Say what was verified, what failed, what was skipped and what remains unverified.

---

## 10. Git workflow

The default branch is `main`, and `origin` stays synchronized with it. Never force-push `main` or rewrite published history. Never commit secrets or local environment files.

**Direct to `main`.** Only when `assessing-change-risk` rates the change low, it is small and narrowly scoped, and it is conclusively verified locally. Rebase onto `origin/main`, push, and watch CI to completion. If it fails, fix it immediately (§8.1).

**Worktree, branch and PR.** Everything else goes on a dedicated branch in an isolated git worktree outside the repository directory: multi-file or multi-area work, architectural changes, significant additions or deletions, extensive investigations, and any medium- or high-risk change.

1. Open a PR whose description follows `shipping-safely`: what changed, how it was tested, the risk, and a revert plan. For UI changes, add screenshots in light and dark, LTR and RTL.
2. Merge only when the work is complete, CI is green, and it has been reviewed with `reviewing-changes`. Medium- and high-risk changes also need an independent fresh-context review (`verifying-work`). High-risk changes also need explicit founder approval.
3. After merging, delete the remote branch, the local branch and the worktree, each only after confirming the branch is merged into `main`, the worktree has no uncommitted or unpushed changes, and nothing else depends on it.

---

## 11. Windows development environment

- Run shell commands in PowerShell. Do not assume POSIX tools or syntax. Project scripts must be cross-platform.
- Use `\` in shell paths and `/` in source imports and configuration.
- Import paths match on-disk letter case exactly: Windows hides mismatches that fail on case-sensitive CI runners.
- Respect the repository's line-ending configuration. Never commit mass line-ending changes.
- Keep worktree paths short to stay clear of Windows path-length limits.

---

## 12. Before declaring a task complete

1. Skills from both families were applied and named, and the risk tier assessed (§3).
2. Only listed technology is used, and `FRONTEND_TECH_STACK.md` was updated if the stack changed (§1.2).
3. The change matches actual `eulen-backend` behavior, verified against the real backend where required (§1.1, §9).
4. Every state is handled, in both languages and both directions (§4.1, §5).
5. It meets the accessibility floor, and UI-affecting work passed `visual-qa` (§4.4).
6. Every user-visible string passes §6 and `ux-writing`, with full English and Arabic parity.
7. No placeholders, mocks or dead code remain, and every discovered problem was resolved or escalated (§7.3, §8).
8. Local checks pass, CI is green, and §10 was followed through to cleanup.
9. The report states what was verified, how, and what was not.
