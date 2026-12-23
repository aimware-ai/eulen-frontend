status: accepted — approved by the founders on 2026-11-21 ("accept as written"). Amended on 2026-11-22 for the founders' identity decisions (§11); its scope set to the app on 2026-12-19 (§12).
inputs: 01-brief.md, founder instruction of 2026-11-21 (Option 1 "warm editorial", Option 2 "precise editorial"), eulen-backend/EULEN_VOICE.md, eulen-backend/EULEN_UX_BLUEPRINT.md, CLAUDE.md, FRONTEND_TECH_STACK.md
unknowns: resolved on 2026-11-22 by the founders: typefaces (`04-type.md`), palette (`06-color.md`), logo (`16-brand.md`); the character (`17-character.md`, 2026-12-16); see §11. Still open: whether the reference sites' live visuals match the founder's descriptions (they were not rendered for this document; their page text was read)
grounding: HIG-PRINCIPLES, HIG-COLOR, HIG-MATERIALS, WWDC26-250

# Eulen — Design direction: "Quiet Editorial"

## 1. The two options, evaluated

The founder asked for a comparison, not an automatic choice. Both options share whitespace and restraint; they differ in **where trust comes from**.

| Question | Option 1: warm editorial (Claude, Jeeplanner) | Option 2: precise editorial (Anara, Exa) |
|---|---|---|
| Who it was built for | Broad, non-specialist users; students (Jeeplanner). | Researchers, developers, enterprise buyers. |
| How it earns trust | Warmth, clarity, a human tone. | Authority: benchmark figures, institutional logos, scale numbers. Anara's hero is "4× more accurate than general-purpose AI"; Exa leads with "900,000+ developers" and benchmark tables. |
| Fit with Eulen's audience | **Strong.** A student before an exam needs calm and a judgment-free place to ask (`EULEN_UX_BLUEPRINT.md` §2.1). | **Weak.** Eulen's vision is written *against* this register: "Anara's elite-institution social proof" is named as the category's symptom (`EULEN_UX_BLUEPRINT.md` §1.2), and Eulen is "not a professional-research tool" (§1.4). |
| Fit with Eulen's character | Matches "quietly invested" and approachable. Risks feeling soft if precision is missing. | Matches "precise" and "quiet credibility" (`EULEN_VOICE.md` §1 cites Anara for exactly that). Risks feeling clinical. |
| Fit with hard rules | Drawn figures need care: no demographic depiction (`CLAUDE.md` §6, item 2). | Its signature device, **metric-driven figures**, conflicts with `EULEN_VOICE.md` §2.3 (no accuracy percentages; no numbers except price, plan and reset time) and `CLAUDE.md` §6, item 3 (honesty). Logo walls are social-proof persuasion Eulen's positioning rejects. |
| Fit with Arabic | Large, generous type works well in Arabic, which needs more size and line height anyway. | **Tightly tracked sans-serif headlines cannot carry into Arabic.** Letter-spacing breaks Arabic letter joining (`CLAUDE.md` §5), so the identity would exist in one language only. |
| Distinctiveness (logo-swap) | At risk of looking like Claude (warm ground, serif display, coral accent). | At risk of looking like the whole AI-research category, Anara included. Anara's stack is a reference for patterns only; its look must not be copied (`FRONTEND_TECH_STACK.md` §6.1). |

**Conclusion.** Option 1 fits Eulen's audience, character and bilingual nature. Option 2 has one thing Eulen genuinely needs, **precision as a form of respect**, but its main persuasion devices are ones Eulen's own rules forbid. Adopting Option 2 wholesale would make Eulen look like the competitor it positions against.

## 2. Recommendation: Option 1 as the identity, Option 2's precision as the trust layer

One identity, not two styles side by side: Option 1 decides **how Eulen feels**; a small, named set of Option 2 devices decides **how Eulen proves things**. Everything else from Option 2 is refused.

| Taken from Option 1 | Taken from Option 2 | Refused from Option 2 |
|---|---|---|
| Warm neutral ground, generous whitespace, large editorial headings, calm colour, restrained interactive elements, the character in limited places. | Hairline borders for structure, an ink-dark primary button, real product screenshots on marketing pages instead of abstract art, exact and inspectable evidence (citations, sources). | Metric-driven hero figures, benchmark charts, institutional logo walls, tightly tracked headlines, cold pure-white clinical surfaces. |

## 3. Statement (≤120 words)

Eulen looks like a well-made study book that happens to answer back. Warm paper-toned surfaces, generous margins and large, calm headings set a quiet place to think, in Arabic and English with equal voice. Structure comes from spacing and hairline rules, not boxes and shadows. The interface recedes so the student's material and Eulen's answers lead. One brand colour belongs to Eulen: it is the mascot, and it marks evidence wherever Eulen shows where something came from. Primary actions are ink, plain and unmistakable. Eulen's character appears only where there is nothing to read yet, or beside what Eulen is doing. Motion is brief and calm, with one expressive moment reserved for when Eulen is genuinely working. Nothing is loud, and nothing is claimed that the student can't check.

## 4. Posture

**Content-first** for the product (chat, Library, Writer, PDF viewer, Dashboard): the main activity is reading and creating, so chrome defers to content `[D:HIG-MATERIALS]`. **Moderate expression** on marketing, onboarding and empty states, where there is no content yet and the brief's "approachable" must be felt. Delight comes from the brief's emotions, not decoration `[D:HIG-PRINCIPLES]`.

## 5. Axes

| Axis | Position | Reason tied to the brief |
|---|---|---|
| Restraint / expression | Restrained in the workspace; moderate on marketing and empty states. | *Calm*: nothing competes with the material being studied. |
| Density | Comfortable in chat and reading; medium in the Library and tables. | Long reading sessions need measure and leading; lists need scanability. |
| Warmth | Warm. Neutrals carry a slight paper tint in light mode and a warm (not blue-black) dark mode. | *Approachable*: a study space, not a lab. |
| Formality | Middle: plain and friendly, never cute, never institutional. | Matches "dry, not jokey" and simple, clear MSA. |
| Material model | Mostly flat. Hairline borders and spacing group content. Shadow and translucency only for floating layers (composer over a scrolling thread, menus, sheets). | *Trustworthy*: structure is legible, not decorative. |
| Type voice | Inter for English and Rubik for Arabic, each for the interface and for reading (founders' typefaces, `04-type.md`). | One clear, open voice per language, from labels to long answers. Generous size and leading suit Arabic. |
| Colour strategy | One background, Ivory, with neutrals in its warm tone for text and primary actions, and **one brand colour, Royal Blue, meaning Eulen**: the mascot and evidence (citations, source chips, the highlight for quoted passages in the PDF viewer). Semantic colours (success, warning, failure, information) show system states, separate from the brand, and are never the only signal (amended 2026-11-22, §11; `06-color.md`). | *Trustworthy*: Eulen's defining trait ("shows its work") becomes its visual signature. Passes the one-colour test. |
| Motion character | Calm and brief. One expressive moment for real work in progress. | *Calm*; motion confirms, it does not perform. |

## 6. Non-negotiables (checkable in a screenshot or in code)

1. **Royal Blue is Eulen's one brand colour.** It appears on the mascot, citations, source chips, quoted-passage highlights, source panels, the working light and the first series of a chart Eulen draws (amended 2026-11-22, §11), and nowhere else, except the Accent button variant, kept for the one action that carries Eulen itself (D25; `components/Button.md`). Primary buttons are ink (the text colour), not Royal Blue. A code search for the brand token outside these components finds nothing.
2. **Bilingual typographic parity.** Every type role has an English and an Arabic face with tuned size and line height. No `letter-spacing` on Arabic text, no synthetic italics, no case transforms. Side-by-side LTR/RTL screenshots read as one design.
3. **Spacing and hairlines group content.** Cards with shadows are not used for grouping. Shadow appears only on layers that float above content.
4. **The character only where there is nothing to read yet, or beside what Eulen is doing** (`17-character.md` §9): empty and failed pages, the new chat, the chat's status line before an answer's first word. Never beside an answer's words, in the Library's contents, the Writer or the PDF viewer.
5. **Evidence is visible without hover.** A grounded answer shows its citation markers inline in the resting state; touch and keyboard users reach every source.

## 7. Refusals

1. **No persuasion by numbers.** No accuracy percentages, benchmark charts, user counts or scale figures on any surface (`EULEN_VOICE.md` §2.3). The only numbers are price, plan, reset time and the student's own real data.
2. **No institutional logo walls or "trusted by" strips.**
3. **No AI clichés**: purple-blue gradients, sparkles, glowing orbs, animated gradient borders as decoration.
4. **No competitor look-alikes.** Not Claude's palette (warm cream with a coral/terracotta accent), not Anara's or Exa's tight-tracked black-and-white sans. Checked with the logo-swap test.
5. **No people depicted by category.** Eulen draws no people and no figures that signal religion, gender, race, nationality or region (`CLAUDE.md` §6, item 2). The founders' mascot, as the character, is the only figure (`17-character.md`).

## 8. Seeds for downstream skills

Final values belong to `typography-system`, `color-and-theming` and `motion-design`. These are starting points only.

- **Type voice:** Inter for English and Rubik for Arabic, both OFL 1.1 (`04-type.md`).
- **Colour strategy:** warm neutral ramp in OKLCH (light and warm-dark), ink text and primary action, one evidence accent. The hue is chosen by `color-and-theming`; it must not be Claude's coral/terracotta, must hold contrast in all four appearances, and must survive the grayscale test because evidence is also marked by shape (numbered markers, underlines).
- **Motion character:** short ease-out transitions for state changes; streamed text appears without per-word theatrics. **Border Beam** is reserved for one state: a long-running task Eulen is actively working on (deep research, agent tasks), and never decorative. **Gooey** is a candidate for the reasoning Low/Medium/High selector's moving indicator, the product's own distinctive control (`EULEN_UX_BLUEPRINT.md` §6.5). Both are built as ports onto CSS and Motion, not installed as packages, and both have reduced-motion and forced-colours fallbacks (`FRONTEND_TECH_STACK.md` §6.2).

## 9. Tradeoffs recorded

- **Warmth vs precision** (Option 1 vs Option 2): resolved by giving warmth to surfaces and type, and precision to evidence and structure. They live on different layers, so neither dilutes the other.
- **Expression vs content-first:** resolved by place. Expression on surfaces with no content yet; restraint wherever the student reads or writes.
- **Distinctiveness vs familiarity:** distinctive in the evidence accent, the bilingual editorial type and the character; conventional in every interaction pattern (`CLAUDE.md` §4.3).

## 10. Tests (on paper; to repeat on real mockups)

| Test | Result on paper |
|---|---|
| Logo-swap | Distinguished from Claude by the evidence accent (not coral), ink primary actions and bilingual type pairing; from Anara and Exa by warmth and the absence of metrics. **Must be re-run on mockups**; the Claude resemblance is the main risk. |
| Blur | Hierarchy carried by large headings, spacing and the ink primary action. |
| Grayscale | Evidence is marked by shape (numbered markers, underlines) as well as colour; status always has text or icon. |
| One brand colour | Royal Blue = Eulen: the mascot and evidence. Semantic colours appear only for states. |
| Subtraction | The character kept off working surfaces; cards removed in favour of spacing. |
| Emotion | Not yet testable without mockups. |
| Context | Warm ground and warm dark mode must be checked in daylight and in a dark room on real phones. |
| Defaults | Font, radius, shadow, spacing unit and easing are open and listed as unknowns above; each needs a decision in its downstream skill, not a framework default. |

## 11. Amendments (2026-11-22, founder decisions)

The founders supplied Eulen's identity after this direction was accepted. Where it differs, the founders' decision governs and the lines above were amended:

| What changed | Before | Now | Detail |
|---|---|---|---|
| Logo and character | No logo; "No mascot" (§7, item 5) | The founders' mascot is the logo, and, as the character, the only figure Eulen draws; the name stands beside it in the workspace's rail | `16-brand.md`, `17-character.md` |
| Colour | One chromatic accent meaning evidence; hue open | One brand colour, Royal Blue, for the mascot and evidence, on one background, Ivory; text and borders are neutrals in Ivory's tone; semantic colours for system states (success, warning, failure, information), separate from the brand. Chosen from the founders' options (Ink Blue, Royal Blue, Amber Gold; White, Ivory, Stone) at their instruction to use one of each | `06-color.md` |
| Typefaces | §8 | Inter for English and Rubik for Arabic, for the interface and reading in each script | `04-type.md` |
| The character | Objects of study; artist and budget open | The mascot itself, flat, with eyes that look, animated by state and the pointer; no people (2026-12-16) | `17-character.md` |
| Charts | Not covered | Royal Blue leads the series of a chart Eulen draws (a chart is Eulen's own work); the other series stay clear of every state colour, and chart and diagram structure is neutral. At the founders' instruction (D17) | `06-color.md` §5 |

The logo-swap test (§10) is re-run on mockups as before. The Claude look-alike risk the direction named (warm cream with a coral accent) is one reason the mascot appears in Royal Blue rather than its source orange (`16-brand.md` §3).

## 12. Scope (2026-12-19, founders' instruction)

This direction governs the app. The marketing site at `eulen.ai` is creatively unrestricted beyond the minimum brand identity it shares with the app for consistency: the name and its lockup, the mark, Royal Blue, Ivory and Eulen's character (`16-brand.md`, `17-character.md`). The site's non-negotiables, refusals and motion character are therefore not this document's. What binds every surface still binds the site: the accessibility floor and the honesty and copy rules (`CLAUDE.md` §4.4, §6). The site's hero background and footer are its first designed parts (`39-site-hero-and-footer.md`).
