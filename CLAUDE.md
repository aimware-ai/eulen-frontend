# CLAUDE.md — eulen-frontend

Authoritative instructions for Claude Code agents working in this repository. Read this file in full before starting any task. It governs how work is done. What the frontend is built with is governed by `FRONTEND_TECH_STACK.md` (§1.2), which you must also read before any development or architectural work.

---

## 1. What this repository is

`eulen-frontend` (private, `aimware-ai/eulen-frontend`) is the web frontend of **Eulen**, Aimware Labs' bilingual (English and Arabic) AI-powered study and research assistant.

Sibling repositories under `Desktop\aimware\`:

| Repository | Relationship to this one |
|---|---|
| `eulen-backend` | Eulen's backend. The **source of truth** for product behavior and the API (§1.1). Agents working in this repository may enhance it (§1.3). |
| `aimware-backend`, `aimware-frontend` | Aimware Labs' own systems. Not part of Eulen. Their visual design, copy and UI patterns are **not** a reference for this repository. |

Fixed facts:

- **Plans** are **Idle, Plus, Pro, Max**: the only plan names permitted in code, copy, tests or analytics. Use the identifiers `eulen-backend` defines for them.
- **"Eulen"** is the product name in identifiers, routes and prose. "MVP" means launch scope only. It is never a product name or identifier prefix.

### 1.1 `eulen-backend` is the source of truth

- Inspect the contract directly in `..\eulen-backend`: routes, request and response schemas, authentication, streaming, error shapes, limits and state transitions. Read the implementation, not only its documentation.
- The UI represents what the backend actually does. Never invent fields, states or rules. Never reimplement backend business rules (usage limits, plan entitlements, capability availability) in the client. Render what the backend reports.
- If the frontend needs something the contract does not provide, enhance `eulen-backend` under §1.3. Never work around it with undocumented fields, client-side patching or guessed behavior.

### 1.2 `FRONTEND_TECH_STACK.md` is the technology standard

`FRONTEND_TECH_STACK.md` in the repository root is the official, founder-adopted technology standard and the primary source of technical truth for this repository: the stack, the rationale for each choice, the backend compatibility constraints (bearer auth, the fetch-based SSE client with `Last-Event-ID` resume), Arabic and RTL infrastructure, and the open decisions.

- **Consult it before any development or architectural work**, including adding, upgrading or replacing a dependency, scaffolding, choosing a pattern, or building the API client layer.
- Build only with what it lists. Do not add a second library for a job it already assigns (a second primitive layer, animation engine, router, state, table, toast or i18n library).
- Changing the stack needs `designing-architecture`, founder approval, and an edit to `FRONTEND_TECH_STACK.md` in the same change. A stack decision recorded only in code, a PR or this file is incomplete.
- If it disagrees with actual `eulen-backend` behavior, the backend wins (§1.1): follow the backend and correct the document in the same change.

### 1.3 Authority to enhance `eulen-backend`

Agents working in this repository have full authority, with the founders' explicit encouragement, to propose and implement enhancements to `eulen-backend`, small or medium in scope, that improve the product experience and UX.

- **The frontend must be natively supported by the backend.** Make bold, well-informed decisions: add dedicated surfaces, fields, datasets and queries; develop API endpoints; and introduce options, configurations and micro-adjustments that give users more flexibility and control.
- **Be proactive.** Assess the feasibility of enhancements and identify the need for them yourself, without waiting for instructions.
- **Delegate backend implementation to a subagent (mandatory).** Whenever a backend change is needed, a subagent implements it; the primary agent does not write it directly. The primary agent reviews the subagent's output, requests fixes and changes, runs the required validation, and approves the result before continuing its own work.
- A backend change larger than medium scope is escalated (§8.1).

### 1.4 Instruction priority

This repository's instructions, foremost this file, are the highest governing authority for every agent working in it, including subagents it delegates to. Where they conflict with `eulen-backend`'s instructions, these take precedence.

The purpose is to widen frontend agents' authority, keep their decisions autonomous, and leave no ambiguity about which instructions govern. This does not change §1.1: what `eulen-backend` actually does remains the source of truth for what the UI represents.

---

## 2. Precedence

When guidance conflicts, resolve it in this order:

1. **Hard constraints**: the copy prohibitions and honesty rule (§6), the accessibility floor (§4.4) and security (§7.4).
2. **Actual `eulen-backend` behavior** (§1.1).
3. **`FRONTEND_TECH_STACK.md`** for every technology choice (§1.2).
4. **The repository's established design system and committed design direction** (§4.1).
5. **The UX principles in §4.**
6. **Skill guidance** (§3) for execution detail.

The engineering skills and §7 govern *how* all of the above is built. When two sources genuinely conflict at the same level, choose the option with the strongest user outcome (clarity, accessibility, consistency, honesty) and state your reasoning. Escalate instead if the choice changes product behavior or is hard to reverse. When an explicit founder instruction conflicts with this file, name the conflict once, then follow the instruction for that task.

---

## 3. Mandatory skills

Loading and applying these skills is **mandatory and non-negotiable**. Load each with the Skill tool *before* the work it governs, and load additional skills as the task shifts. The two families apply **together**. Neither substitutes for the other.

### 3.1 `engineering-judgment:*`: every coding task

This applies to every task that touches code, whether visible or not, including configuration, build, CI, tests, scripts and tooling.

**Always**, first: load `engineering-judgment:engineering-judgment`, then apply `engineering-judgment:assessing-change-risk` to classify the change. Its risk tier decides the workflow in §10.

| Situation | Skill |
|---|---|
| Writing or fixing any code | `implementing-changes` |
| New modules, state or data-flow structure, adding a dependency, framework or abstraction, splitting work across agents, writing a spec | `designing-architecture` |
| The client layer that consumes the `eulen-backend` API, and public interfaces of shared components, hooks or utilities | `designing-apis` |
| Network calls, streaming responses, retries, timeouts, interrupted or resumed work, request IDs, logging | `handling-errors` |
| Before declaring any task complete | `verifying-work` |
| Reviewing a diff or PR, or responding to review findings | `reviewing-changes` |
| Commits, PRs, feature flags, rollout, anything reaching `main` | `shipping-safely` |

### 3.2 `frontend-craft:*`: anything that could affect UX, UI or visual outcome

Start with `frontend-craft:using-frontend-craft` (the router), then load every skill that applies.

"Could affect" is broad: edits to shared components or tokens, dependency upgrades that touch rendering or styling, data-fetching changes that alter loading, empty or error states, routing, localization and performance work, and any copy edit. **If unsure, treat the task as affecting UI.**

| Situation | Skill |
|---|---|
| New surface or restyle without a committed direction | `design-direction` |
| Navigation, information architecture, screen and state inventory, progressive disclosure, modality | `interface-architecture` |
| Tokens, theming axes (appearance, contrast, direction, motion), component API conventions | `design-system-architecture` |
| Color, themes, dark mode, increased contrast, forced colors | `color-and-theming` |
| Type styles, scale, fonts, large-text behavior | `typography-system` |
| Layout, spacing, breakpoints, RTL, safe areas, touch targets | `layout-and-responsiveness` |
| Building components or screens | `component-implementation` |
| States, feedback, forms, undo, destructive confirmation, loading and error behavior, input modalities | `interaction-design` |
| Transitions, animation, reduced motion | `motion-design` |
| Translucency, blur, elevation, floating controls | `materials-and-depth` |
| Accessibility, in every UI task | `accessibility-engineering` |
| Any user-visible string, in either language | `ux-writing` |
| Critiquing an existing interface | `design-review` |
| Any claim about Apple guidance | `apple-guidance-lookup` |
| Before declaring any UI-affecting task complete | `visual-qa` |

### 3.3 Rules for applying skills

- Some skills assume particular frameworks or tools (for example Next.js). Where the repository's stack, defined in `FRONTEND_TECH_STACK.md`, differs, apply the principles and adapt the implementation guidance to that stack. Never introduce a framework, library or tool because a skill assumes it. That decision belongs to `designing-architecture` and needs founder approval.
- Never state Apple guidance from memory as fact. Verify it with `apple-guidance-lookup`.
- In your final report, name the skills you applied.

---

## 4. UX and UI principles

**In Eulen, the entire product experience exists to serve the user.** Every interface, surface, service, feature and capability serves one overarching goal: a superior UX. Keep striving for excellence, and keep improving the experience toward an ideal that is as warm, comfortable, approachable and personal as possible. "Personal" means built from the user's real data, never fabricated (§6, item 3).

### 4.1 Direction and identity

- **The craft bar is Apple's**, as encoded in `frontend-craft`: clarity, content first, purposeful motion and depth, and detail carried into every state. Apple supplies principles and rigor, not native chrome. Eulen must behave like an excellent web application in every supported browser, not like a copy of an iOS or macOS app.
- **Do not invent visual identity.** Color, type, iconography, spacing and motion come from the repository's design system. Use no ad-hoc values outside its tokens. If the system lacks something you need, extend it through `design-system-architecture` and flag the addition in your report.
- **A new surface with no committed direction** needs a written brief (`design-direction`), approved by the founders, before any UI is built.
- **These two rules, and the app's design direction, govern the app.** The marketing site is free of them (§4.6).
- **Design how it works, not only how it looks.** Judge changes by behavior, flow and every state: empty, loading, partial, error, offline, over-limit and success. A good idea implemented sloppily is not acceptable.

### 4.2 Operating rules

- **Choices (Hick).** Keep the options shown at once to what the task needs. Each view has one primary action.
- **Targets (Fitts).** Interactive targets are at least 44×44 CSS px (inline text links excepted). Place frequent actions where attention and the pointer already are.
- **Conventions (Jakob).** Interaction patterns follow established web conventions. Users learn them elsewhere, and deviating has a cost.
- **Memory (Miller, revised by Cowan).** Plan for about four chunks held in mind, not seven. Never make users carry information from one screen to another: show options, labels and context (recognition rather than recall).
- **Complexity (Tesler).** Irreducible complexity is absorbed by the system, not pushed onto the user. Never hide a control the user genuinely needs.
- **Input tolerance (Postel, tempered by RFC 9413).** Accept varied input forms, normalize them, and show what was understood. Never silently guess on consequential input.
- **Response time (Nielsen's 0.1 / 1 / 10 s).** Acknowledge every action within about 100 ms. Beyond about 1 s, show progress in place, and stream answers as they are generated. Beyond about 10 s, show determinate progress where possible, let the user keep working, and offer a way to cancel.
- **Grouping (proximity, similarity, common region).** Group with spacing first. Add containers only when spacing is not enough. Elements that look alike must behave alike.
- **Emphasis (visual hierarchy, Von Restorff).** Control emphasis through size, weight, contrast and position. Allow one emphasized element per view, because emphasis applied everywhere is emphasis nowhere.
- **Disclosure.** The primary path is always visible. Advanced or rare options sit behind at most two levels of disclosure.
- **Order (serial position).** The most important items go at the start or end of lists and navigation, never buried in the middle.
- **Parsimony (Occam).** Among solutions that serve the user equally, choose the one with fewer elements and assumptions. Default to removing rather than adding.
- **Feedback loops.** Every action gets a perceivable response that tells the user whether it worked.
- **Peak and end.** Invest disproportionately in the most intense moments (errors, limits, recovery) and in how each flow ends.
- **Progress (goal gradient).** Progress indicators reflect real progress only. Never fabricate or "endow" artificial progress.
- **Narrative surfaces (onboarding, feature introductions, upgrade explanations).** Lead with the user's reason (why), then how, then what. Do this only when the why is specific and true.
- **Claims.** Any claim about what Eulen does for the user must be something the user can picture and that can be checked. It must also be specific to Eulen, not interchangeable with a competitor's line. Functional UI text (labels, errors, instructions) aims for clarity, never cleverness. A founder-instructed marketing claim is the exception (§6, "Founder-instructed exceptions").

### 4.3 Resolved tensions

| Tension | Resolution |
|---|---|
| Ship fast vs. perfect craft | Speed comes from narrowing scope, never from lowering quality. Each slice is small, complete and finished to the full bar. |
| Full effort on every task vs. pragmatism | Process scales with risk tier. The quality of anything a user sees does not. |
| Explore alternatives vs. converge | Every exploration ends at a decision point. Choose, and record why. |
| Distinctiveness vs. convention | Distinctive in identity and value. Conventional in interaction. |
| Visible options vs. minimalism | Primary path visible, the rest progressively disclosed (§4.2). |
| Shortcuts vs. minimal surface | Accelerators (keyboard shortcuts and similar) are additive and discoverable, never required, and never take visual space from novices. |
| Undo vs. confirmation | Prefer undo. Confirm only actions that are destructive or irreversible. |
| System status vs. non-disclosure (§6.1) | Describe status in user terms ("Searching sources", "Reading your file"), never by naming internal systems or providers. |
| Personalization vs. consistency | Personalize content and ordering, derived only from real user data. Layout and control placement stay fixed. |
| "Errors in plain language, no codes" vs. supportability | Plain-language message with a concrete next step. A copyable reference ID may appear in a secondary position. |
| Self-explanatory design vs. help | Aim for no help being needed. Contextual help is a fallback, never a patch for a flawed design. |
| Aesthetic appeal vs. usability | Polish raises *perceived* usability only, and can mask real problems. Usability is proven by testing behavior, never assumed from appearance. |

### 4.4 Accessibility floor (hard constraint)

**WCAG 2.2 AA at minimum**, verified across Apple's nine accessibility areas (`accessibility-engineering`).

Every feature provides complete keyboard operation with visible focus, correct screen-reader semantics, usable layouts at large text sizes, dark and increased-contrast appearances, forced-colors support, reduced-motion alternatives, meaning never conveyed by color alone, and the target sizes in §4.2. An inaccessible feature is not complete.

**Testing exceptions for the marketing site** (founders' decision, 2026-12-20; `docs/design/38-site-structure.md` §9.1). For `site/` only, three checks are permanently not required:
- testing with a screen reader (VoiceOver or any other);
- testing on a real phone;
- measuring motion's frame times on a low-end device.

The floor itself still binds the site in full. Its semantics, keyboard operation, large text, forced colors, reduced motion and target sizes are verified by automated means: role and name queries in unit tests, an axe WCAG 2.2 AA scan of each page in the site's end-to-end tests, and scripted keyboard and display runs. Where a site document lists these three checks as not verified, they are not owed. The app is unchanged: every check above still applies to it.

### 4.5 How to treat these laws

They are heuristics. Most of the evidence comes from laboratory tasks, not interfaces. Use them as design inputs, then validate against real behavior. Never cite a number (for example "7±2" or "400 ms") as a law. Use the budgets above.

### 4.6 The marketing site

The marketing site (`site/`, served at `eulen.ai`) is **free, open and creatively unrestricted** (founders' decision, 2026-12-19).

- **What it keeps from the app:** only the minimum brand identity, for consistency. That is the name and its lockup, the mark, Royal Blue, Ivory, and Eulen's character.
- **What it is free of:** the app's design direction (`docs/design/02-direction.md`) and the limits of its design system. That includes the identity rules in §4.1, the restraint on color, scale and motion, and where Eulen's character may appear.
  - The site writes its own values in `site/src/styles/site-tokens.css`.
  - Site designs may be explored and built for the founders to review, without waiting for an approved brief.
- **Expressive and user-facing.** The site is creative, expressive and warm. Its messaging speaks to the people it is for: their deepest needs and aspirations, and the value Eulen brings them. It never talks technology or architecture.
- **What still binds it:** the accessibility floor (§4.4, with its testing exceptions for the site), the bilingual experience (§5), the copy constraints and honesty rule (§6), and security (§7.4).

---

## 5. Bilingual experience: English and Arabic

- **One experience, two languages.** Every feature, state, error and string exists in both, at full parity. Neither language is secondary.
- **RTL is first-class.** Use logical (start/end) properties, never physical left/right.
  - **Mirror** layout and directional icons (back, forward, progress).
  - **Do not mirror** non-directional icons (checkmarks, clocks, media playback, logos).
- **Mixed-direction text is the norm, not an edge case.** Isolate interpolated values and user or model content so it renders in its own direction. Each message, paragraph and input resolves direction from its own content. Code, formulas and URLs stay LTR inside Arabic text.
- **Strings.** No hard-coded user-visible strings and no concatenated sentence fragments. Use whole-message keys with named placeholders. Arabic has six plural categories (zero, one, two, few, many, other), so always use plural rules, never `count === 1` logic.
- **Formatting.** Numbers, dates, times and lists use locale-aware formatting. The digit system and the register of Arabic UI copy follow the established locale configuration (`FRONTEND_TECH_STACK.md` §5.4: Arabic-Indic digits, simple and clear Modern Standard Arabic). If none covers your case, escalate rather than choose.
- **Arabic typography.** Never apply letter-spacing (it breaks letter joining), synthetic italics or case transforms. Verify size and line height in Arabic specifically, since Arabic generally needs more of both than Latin text at the same nominal size.
- **Verification.** Verify every UI change in both languages and both directions (§9).

**Product positioning: bilingual support is a baseline, not a feature** (founder decision, 2026-12-21). Working in English and Arabic is the norm any AI product is expected to meet, not something that sets Eulen apart. Build it to the full standard of this section, but never pitch it: no headline, lead, plan line, comparison row or marketing claim presents "works in English and Arabic" as a reason to choose Eulen or a plan. State it only where a user needs it to act, such as a language setting or a help answer.

---

## 6. Copy constraints (hard constraints)

These bind **every string a non-employee can read**, in both languages: UI labels, status and error messages, empty states, notifications, emails, metadata and alt text. They restrict content only. Tone and style come from `ux-writing`. Code comments, commit messages and internal engineering documents are exempt.

1. **No internal disclosure.** Never reveal or hint at internal technologies, models, providers, third-party services, retrieval, indexes, data sources, infrastructure or "how it works". Describe what the user brings and what the user gets, never what happens in between.
2. **No demographic address.** Never address or target a religion, gender, race or nationality, and never position the product by geography or region. Speak to people through situations (a deadline, a difficult chapter), never as members of a category.
3. **Honesty.** Never fabricate personalization, insight, urgency, scarcity, social proof, status or progress. Reflect only what the data actually supports. No dark patterns: never use deceptive defaults, disguised actions, obstructed cancellation or guilt-driven copy.

**One usage allowance** (project-wide rule, founder decision of 2026-12-21). Wherever plans are priced, compared or marketed (the marketing site, the app's Plans screen and any plan comparison), messages and web searches are **one usage allowance**. Never show them as two rows or state an allowance for each. Each paid plan's allowance is stated as the founders set it, relative to Plus: Pro **4×** and Max **6×** Plus's allowance (`ADVERTISED_ALLOWANCE`, `src/features/billing/compare.ts`). Idle's allowance is its one free answer. This is positioning, not a ratio of the backend's windows, and `eulen-backend` stays unchanged. What a student can actually use is what the backend enforces, and the app's usage meters, limits and limit messages show the real pools and figures as the backend reports them.

**Founder-instructed exceptions** (founder decision of 2026-12-21). When a founder explicitly instructs a marketing claim or positioning, such as the advertised allowances above, it is an intentional exception to the rules in this file, items 1 to 3 and §4.2's claims rule included. Follow the instruction exactly as written. Do not override, soften or reinterpret it, and do not substitute a figure you derived yourself. If the instruction is ambiguous, ask before acting. Record each exception, with its date, where it is implemented and in the relevant design document, so it is never mistaken for a defect.

---

## 7. Engineering rules

### 7.1 Understand before acting

Ground every decision in inspection of the actual code, in this repository and in `eulen-backend`. Assumptions, documentation alone, or memory of how something "usually" works are not enough. Understand data flow, control flow and error paths before changing them. Cite files, lines and functions in findings so every conclusion is traceable.

### 7.2 Scope discipline

- Deliver what was asked. No unsolicited features, refactors or "improvements", except the `eulen-backend` enhancements §1.3 asks you to identify and make proactively.
- When scope is unclear, ask. When several interpretations exist, present them rather than picking one silently.
- Never settle an unmade product decision inside an implementation. Escalate it (§8).
- §8 outranks this section for anything you discover.

### 7.3 Code standards

- **Shipped code contains no mocks, stubs, simulated data or placeholder content** (no lorem ipsum, no fake records, no `TODO` standing in for real work). Test doubles belong in tests only.
- **Minimal surface, complete inside it.** Write the least code that fully solves the problem: no speculative abstraction, configurability or features. Handle every *reachable* failure and edge case completely, and invent none that cannot occur.
- **Complete, production-grade work.** Never present partial work as finished. If part is blocked, finish everything else and state exactly what is missing and why.
- **Follow existing patterns.** Match the surrounding code's conventions, naming and structure. Extend established patterns rather than improvising per file.
- **Prefer well-maintained dependencies** over hand-rolled equivalents. Adding a dependency is an architecture decision (`designing-architecture`).
- Use the project's logging facility, never ad-hoc console output. Never remove existing validation or error handling. Never rely on browser- or vendor-specific quirks. Verify that a language or platform feature is available in every supported target before using it. Do not optimize without measurements.

### 7.4 Security (hard constraint)

- All client code is public. Never embed secrets, keys or privileged endpoints. Never log or persist credentials or tokens outside the mechanism `eulen-backend` defines.
- Treat model output, user input and attachment content as untrusted. Never render it as raw HTML or executable content without sanitization.
- Never weaken an authentication, authorization or abuse-prevention flow the backend enforces.

### 7.5 Critical paths

These always receive exceptional scrutiny and multiple layers of validation:
- authentication and session handling
- the client layer consuming the `eulen-backend` API
- plan, billing and usage-limit flows
- conversation data integrity
- localization and direction infrastructure
- shared design tokens and base components

Evaluate blast radius first. Every change must be reversible through version control.

---

## 8. Discovered problems, escalation and dead code

### 8.1 Never knowingly leave a discovered problem behind

**This rule is binding and outranks scope discipline for anything you find.** A defect, a failing or flaky test, a regression, an accessibility, RTL or visual flaw, a mismatch with `eulen-backend`, an inconsistency between sources of truth, a gap in error handling, a broken link, misleading code, or a decision that was never made: once you discover it, it is yours, and you must **resolve or escalate it**. There is no third option.

"Pre-existing", "out of scope", "not caused by my change" and "already failing on `main`" explain how a problem got there. None of them is a resolution. Noting a problem in a summary defers it. It does not handle it.

- **Resolve** means: find the real cause in the actual code, fix it to the full standard of this file, and verify the fix by running it.
- **Escalate** only when the correct fix needs a founder's judgment: a product or scope decision, an architectural decision reaching beyond the change, a security, privacy or legal trade-off, a backend change larger than medium scope (§1.3), or a fix whose blast radius exceeds the task.

Escalate *before* proceeding, using `AskUserQuestion`. State the finding, the options, the consequences of each and your recommendation, then do what is decided. Cost is never a reason for silence: if a fix would swamp the task, surface what it would take and the risk of waiting.

### 8.2 Leave no dead code behind

A change is not finished until everything it made obsolete is gone, along with any dead code you find, whoever left it: unused imports, functions, types and constants; props, state and hook return values nothing reads; unreachable branches and guards whose failure mode can no longer occur; commented-out code; orphaned files, styles, tokens, locale keys, assets and fixtures; tests for behavior that no longer exists; and comments describing how things *used* to work.

Delete rather than deprecate or comment out, since version control is the archive. Verify removals by running the code. If a removal is genuinely unsafe, escalate per §8.1.

---

## 9. Verification and testing

Follow the full cycle with no shortcuts: **Read → Understand → Verify → Plan → Implement → Test → Re-verify.** For multi-step tasks, state the plan as `step → verify: check` before starting.

- **Local** runs are lightweight, fast and narrowly scoped: type checks, lint, the specific tests and targeted visual checks for what you changed.
- **CI (GitHub Actions)** runs full test suites, the full `visual-qa` matrix (viewports, light and dark, increased contrast, forced colors, reduced motion, large text, RTL, all states, all browsers including WebKit) and anything slow or resource-intensive. Check results with `gh`. A task is not complete while its CI runs are failing or still pending.
- **Real backend.** Every claim about actual system behavior (integration, streaming, errors, limits, auth) is verified against a real running `eulen-backend`, started by that repository's own documented means. Tests using doubles prove the client logic. They do not prove the integration.
- **Bug fixes** start with a failing test that reproduces the bug.
- **Report faithfully.** Show commands and outputs. Say what failed, what was skipped and what remains unverified. When something is verified, say so plainly.

---

## 10. Git workflow

The default branch is `main`, and `origin` must stay synchronized with it. Never force-push `main` or rewrite published history. Never commit secrets or local environment files.

**Direct to `main`.** Allowed only when `assessing-change-risk` rates the change low, it is small, surgical and narrowly scoped, and it has been conclusively verified locally. Rebase onto `origin/main`, push, and watch the resulting CI run to completion. If it fails, the failure is yours to fix immediately (§8.1).

**Worktree, branch and PR.** Everything else goes on a dedicated branch in an isolated git worktree (created outside the repository directory): substantial, multi-file or multi-area work, architectural changes, significant additions or deletions, extensive investigations, and any medium- or high-risk change.

1. Open a PR whose description follows `shipping-safely`: what changed, how it was tested, the risk, and a revert plan. For UI changes, add screenshots in light and dark, LTR and RTL.
2. Merge into `main` only when the work is complete, CI is green, and it has been reviewed with `reviewing-changes`. Medium- and high-risk changes also need an independent fresh-context review (`verifying-work`). High-risk changes also need explicit founder approval.
3. After merging, delete the remote branch, the local branch and the worktree. Delete each only after confirming the branch is merged into `main`, the worktree has no uncommitted or unpushed changes, and nothing else depends on it.

---

## 11. Windows development environment

- Shell commands must run in PowerShell. Do not assume POSIX tools or syntax. Any project scripts you add must be cross-platform.
- Use `\` in shell paths and `/` in source imports and configuration.
- Import paths must match on-disk letter case exactly. Windows hides case mismatches that fail on case-sensitive CI runners.
- Respect the repository's line-ending configuration. Never commit mass line-ending changes.
- Keep worktree paths short to stay clear of Windows path-length limits.

---

## 12. Before declaring a task complete

1. Was `engineering-judgment` loaded, the risk tier assessed, and every applicable skill from both families applied and named?
2. Does the change use only the technology `FRONTEND_TECH_STACK.md` lists, and was that document updated in the same change if the stack changed?
3. Does the change match actual `eulen-backend` behavior, verified against the real backend where the claim requires it?
4. Are all states handled (empty, loading, partial, error, offline, over-limit, success), in both languages and both directions?
5. Is it accessible to the §4.4 floor, and did it pass `visual-qa` for UI-affecting work?
6. Does every user-visible string pass §6 and `ux-writing`, with full English–Arabic parity?
7. Is the code free of placeholders, mocks and dead code, and was every discovered problem resolved or escalated?
8. Are local checks passing, CI green, and the git workflow in §10 followed through to cleanup?
9. Does the report state exactly what was verified, how, and what was not?
