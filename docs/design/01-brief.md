status: accepted (with 02-direction.md, 2026-11-21)
inputs: eulen-backend/EULEN_UX_BLUEPRINT.md §1–3, eulen-backend/EULEN_VOICE.md §1–6, eulen-backend/AIMWARE_CONCEPT.md §4.12–4.13, CLAUDE.md, FRONTEND_TECH_STACK.md (including its findings on Anara's production frontend, §6.1), founder instruction of 2026-11-21 (two candidate directions)
unknowns: resolved on 2026-11-22: the logo is the founders' mascot, with the name beside it in the workspace's rail (`16-brand.md`), the typefaces are the founders' choice (`04-type.md`), the character is drawn from the mark (`17-character.md`); performance budget (set on 2026-11-21 in `FRONTEND_TECH_STACK.md` §8.1); analytics or research on real students' devices
grounding: HIG-PRINCIPLES, WWDC26-250

# Eulen — Design brief

## Purpose

The one job: help a university student understand their own coursework, with answers grounded in what they are studying and showing exactly where each claim came from.

What the design must make great:

1. **Reading and understanding.** Long answers, sources and documents (chat, the PDF viewer, the Writer) are comfortable to read for an hour, in English and in Arabic.
2. **Visible evidence.** Every grounded claim shows where it came from without the student hunting for it (`EULEN_VOICE.md` §1: "here's what I found and here's exactly where it came from").
3. **Zero social cost to ask.** The first screen and every empty state feel like a calm, judgment-free place to start (`EULEN_UX_BLUEPRINT.md` §2.1).

## People and contexts

| Group | Devices and inputs | Environment | Abilities and assistive tech | Languages / directions |
|---|---|---|---|---|
| University students (primary) | Phones first for quick questions; laptops for study sessions, documents and writing. Touch, trackpad, keyboard. | Libraries, dorms, transit, late at night before exams, bright daylight on campus. Variable connections. | Full range: screen readers, keyboard-only, large text, low vision, reduced motion, colour-vision differences. | English and Arabic, often mixed in one message; LTR and RTL. |
| Educators (secondary) | Laptop-led. | Offices, home. | As above. | As above. |
| Institutional buyers (tertiary) | Laptop. | Office, evaluating before buying seats. | As above. | As above. |

## Emotion to evoke

| Adjective | Where it must be felt |
|---|---|
| **Calm** | Opening Eulen with 400 pages left before an exam: one obvious place to start, nothing competing for attention. |
| **Trustworthy** (precise, not clinical) | Reading an answer: sources are visible and inspectable; uncertainty is stated, not styled away. |
| **Approachable** (quietly warm) | Empty states, onboarding, the memory panel and errors: plain, human, never cute, never cold. |

These map directly onto Eulen's character traits: precise not clinical, quietly invested, dry not jokey (`EULEN_VOICE.md` §1).

## Out of scope

- **Persuasion by metrics.** No accuracy percentages, benchmark charts or usage counts as selling points. `EULEN_VOICE.md` §2.3 and its claims policy allow no numbers except price, plan and reset time.
- **Institutional prestige.** No walls of university logos or "trusted by" strips. Eulen's positioning is explicitly *against* the category's elite-institution social proof (`EULEN_UX_BLUEPRINT.md` §1.2).
- **A companion or entertainment aesthetic.** Eulen has a personality, but it is not an entertainment product (`EULEN_UX_BLUEPRINT.md` §1.4). The founders' mascot is the logo and the face of that character (founder decision, 2026-11-22, `16-brand.md`); it never behaves like a companion feature.
- **The category's "AI" visual clichés**: purple-blue gradients, sparkles, glowing orbs.
- **Demographic or regional imagery.** No depiction that addresses a religion, gender, race, nationality or region (`CLAUDE.md` §6, item 2).

## Success signals (observable)

- In moderated tests, students describe the product with words close to *calm, trustworthy, approachable* without being prompted.
- A student can point to the source of a claim in an answer within a few seconds, in both languages.
- The Arabic interface is rated as finished and natural as the English one by Arabic-reading testers. No defect reports specific to one language.
- The logo-swap test passes: with the logo replaced, a reviewer can still tell the screen is not Claude, Anara or another AI research tool.
- The full `visual-qa` matrix passes (light, dark, increased contrast, forced colours, reduced motion, large text, RTL).

## Constraints

- **Brand:** none existed when this brief was written. On 2026-11-22 the founders supplied the mascot (the logo), the palette and the typefaces (`16-brand.md`, `06-color.md`, `04-type.md`).
- **Stack:** `FRONTEND_TECH_STACK.md`. Eulen's own components on Base UI, in plain CSS over semantic tokens (D32), Motion only.
- **Browsers:** current Chromium, Firefox, Safari/WebKit, desktop and mobile. Tauri desktop later.
- **Locales:** English and Arabic at full parity. Arabic UI uses Arabic-Indic digits and simple, clear Modern Standard Arabic (`FRONTEND_TECH_STACK.md` §5.4).
- **Accessibility:** WCAG 2.2 AA minimum (`CLAUDE.md` §4.4).
- **Copy:** `CLAUDE.md` §6 (no internal disclosure, no demographic address, honesty).
- **Performance budget:** set on 2026-11-21 in `FRONTEND_TECH_STACK.md` §8.1 (field, lab, interaction and byte budgets), including 150 KB of first-paint fonts per locale.

## Responsibility check

- **Data asked for:** university, major and preferences during onboarding. Each is optional, skippable, and explained in terms of what it does for the student (`EULEN_VOICE.md` §4.2).
- **Misuse:** students may try to use Eulen to produce work that is not their own. The design keeps drafting visible and collaborative, and never presents a finished paper as a one-click output (`EULEN_UX_BLUEPRINT.md` §1.4).
- **Harm from the visual layer itself:** styled confidence can make an unreliable answer look authoritative. Safeguards: uncertainty and missing grounding are shown in plain language, and the evidence colour (see `02-direction.md`) only marks real sources.
