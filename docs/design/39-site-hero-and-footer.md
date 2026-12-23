# The marketing site's hero background and footer: designed and built

status: concept, designed and built 2026-12-19 at the founders' instruction ("actually design and implement it this time, rather than merely wireframing it, so I can review it visually"), for the founders' review; on no page of the site yet (§6)
inputs: the founders' instructions of 2026-12-19 (a creative, distinctive treatment for the hero's background and for the footer; then: the site creatively unrestricted, inheriting only the minimum brand identity); `38-site-structure.md` (the hero, the shared footer G2 and the design-freedom paragraph); `16-brand.md` (the name, the mark); `17-character.md` (the character, its states, pointer and motion); `06-color.md` and `src/styles/tokens-color.css` (Royal Blue, Ivory, the dark appearances); `04-type.md` (Inter, Rubik, Newsreader); `09-motion.md` §2 (WCAG 2.2.2, 2.3.1); the site's security policy (`site/build-tools/server-artifacts.ts`)
unknowns: the site's copy, so the hero's words on the review page are names of what goes there; how the field performs on a low-end Android phone (measured on a desktop only, §5); the company's exact name for the copyright line; whether visitors notice the pointer's effect at all (untested with people)
grounding: HIG-PRINCIPLES, WCAG 1.4.3, WCAG 1.4.11, WCAG 2.2.2, WCAG 2.4.7

## 1. The brief

The site's first and last impressions. The hero's background opens the Home page; the footer closes every page. Both are seen by students deciding whether to try Eulen and by people choosing it for an institution, on phones and computers, in English and Arabic.

- **The feeling.** Calm attention: Eulen is looking at you, it is glad you came, and it is not in a hurry. A little wit, never a joke.
- **What they inherit**, the minimum brand identity (the founders' instruction of 2026-12-19): the name, set in Newsreader and in Latin letters in both languages; the founders' silhouette, unchanged and never mirrored, as Eulen's character; Royal Blue `#0035D0`; Ivory `#FAF9F7`.
- **What they are free of:** the app's design limits. Royal Blue fills a whole field here, the character stands at sizes and in places the app never uses, and the motion exists for delight, not only for status.
- **What still binds:** the accessibility floor (`CLAUDE.md` §4.4: contrast, keyboard, reduced motion, forced colors, WCAG 2.2.2) and honesty (nothing invented).

The pair is one idea. **The page opens with Eulen awake and attentive and ends with Eulen at rest.**

| Role | Value | Where it comes from |
|---|---|---|
| The hero's ground and the field's ink | Ivory and Royal Blue (the site is light only, `38-site-structure.md`) | the app's tokens |
| The footer's field and what stands on it | Royal Blue and Ivory (8.25:1) | `site/src/styles/site-tokens.css` |
| The name | Newsreader Medium | the brand's face (`16-brand.md` §2.1) |
| Words | Inter in English, Rubik in Arabic | the app's faces |

## 2. The hero's background: Eulen's contour field

Eulen stands at the reading end of the hero, larger than anywhere in the app, looking out. Around it, its own outline is echoed outward in fine Royal Blue rings, every 17 px, across the whole section, like rings on still water or a contour map whose summit is Eulen. The first rings follow every curve of the ears. Farther out they relax into calm, slightly wavering curves.

- **Strength.** The rings are strong beside Eulen and fade to a trace at the far edge: alpha 0.72 near and 0.08 far.
- **The quiet zone.** Behind the words the rings recede by three quarters, feathered over 48 px. The words stand on an almost plain ground and the field holds everywhere else. The header's two groups of actions take the same quiet zone where they lie over the field (`44-site-header.md` §1).
- **Arrival.** When the hero is first shown, the rings spread out from Eulen to the far edge once, in 1.8 s, quick at first and settling. This is the page's one orchestrated moment.
- **The pointer.** Where the pointer passes, it lifts the rings near it and brightens them, as a finger lifts silk. The reach is 96 px and the lift two and a half rings, and the effect fades when the pointer leaves. Eulen's eyes follow the pointer, as they do in the app.
  - On a touch screen, a tap is a brief point of interest for both the rings and the eyes, for 1.4 s (`17-character.md` §6).
- **Widths.**
  - **Wide:** the words take the reading start, Eulen the end, seated low so the rings rise over it.
  - **Narrow:** Eulen stands under the words, and the rings arch up behind them.
- **Arabic.** The layout mirrors: the words go to the right and Eulen to the left. Eulen itself is not mirrored, and the rings are drawn from where it really stands.

**How it is made.** Built from scratch on the platform, without any new library:

- `site/src/components/contour-field/` draws the outline (`geometry.ts`'s `BODY`, the character's own) into a grid of 2 px cells.
- It measures every cell's exact distance from the outline (`distance.ts`, the Felzenszwalb and Huttenlocher transform). Beyond 32 px it blends the field into a softened copy, so the creases that rings meet across the dip between the ears round off with distance instead of running to the page's edge.
- The GPU (WebGL 2) draws the rings per pixel as 1 px lines, at any screen density.
- It runs on Motion's frame loop (the one animation engine) and only while something changes: the arrival, the pointer's pull, a new size or a new contrast. Still, or off screen, it draws nothing.

## 2.1 The showcase: Eulen's Chat, playing one conversation

Built 2026-12-19, after the founders approved the concept. Under the headline, centered and wider than the words, a watercolor sky frames a window onto Eulen's Chat: the conversation and the composer only, drawn by the app's own components (`site/src/components/hero-conversation/`). The sky is the founders' (`docs/design/site-visuals/source/showcase-sky-day.jpeg`, shipped as a 51 KB WebP in `site/src/assets/showcase/`). The night sky went with the dark appearance (2026-12-20); its source stays in `site-visuals/source/`.

- **One conversation per visit.** Chosen at random from seven and kept for the visit, reloads included (`pick.ts`, `sessionStorage`). The languages share the seven slots one for one, each written natively:
  - five study moments: before an exam (an attached lecture PDF, cited by page), a confusing passage (the Library), an assignment due (the web), a question you'd rather not ask, many courses at once (two courses' readings);
  - one Deep Research run: a scientifically complex question, played to its finished report;
  - one Council session: a decision with stakes, played to its synthesis.
- **Written, not recorded.** The scenarios are the team's simulations of what Eulen really does. Sources are described rather than real titles quoted with words their authors did not write; the facts stated are accurate; the Arabic Muqaddimah quotations are Ibn Khaldun's own.
- **Played by time.** The whole scene is a pure function of time (`timeline.ts`). Calibrated stages, faster than the real model and still readable:
  - **Typing:** about 25 characters a second, pausing at punctuation.
  - **Each status:** 1.25 s.
  - **Answers:** revealed word by word at 165 characters a second; Deep Research reports at 320, Council answers at 230.
  - **Run steps:** 0.36–0.52 s apart.
  - **Whole conversations:** 14–20 s for the five study moments, about 30 s for Deep Research, about 25 s for Council.
- **The cursor.** In the Deep Research and Council scenes a pointer glides to the mode's button and presses it, then to Send. For Deep Research it then presses **Start** in the product's own confirmation, "Start deep research?", drawn inside the window rather than over the page.
- **Accessibility.**
  - **Pause control:** a visible pause control, which becomes replay at the end.
  - **Reduced motion:** the finished conversation appears at once.
  - **Fixed size:** the window never changes size (34 rem tall, 30 on phones).
  - **Inert scene:** the scene is inert and hidden from assistive technology, and the conversation's words are given as text instead.
  - **Pauses itself:** it waits until it is on screen and pauses when it scrolls away.
- **Silence.** The app's components ask for sound cues; the site sets the in-memory account override off, so the site never sounds and no visitor's own preference changes.
- **Verified:** the timeline's 33 site tests; the scenes captured frame by frame in Chromium (exam, Deep Research with its cursor and confirmation, Council, Arabic in the night sky, a phone); no page or console errors; `pnpm lint`, `pnpm typecheck`, the production build.
- **Also in Firefox and WebKit:** the Deep Research scene, cursor and confirmation included, with no errors. WebKit lacks scroll anchoring and lost its place as the finished answer laid itself out again; the thread now settles explicitly at the answer's end, the same in all three engines.
- **Not yet verified:** a real phone, a screen reader on the text alternative, frame times on a low-end device. The answer renderer weighs about 143 KB brotli and loads only when an answer arrives; the site's budgets are still to be set with its first page (`FRONTEND_TECH_STACK.md`).

## 3. The footer: Eulen, full stop

The page ends on a field of Royal Blue, the identity's own color.

- **The links** sit in four groups, in Ivory (8.25:1). The groups' names take a quieter Ivory (5.5:1), and keyboard focus is a 2 px Ivory ring.
- **The signature.** Across the whole width runs the name in Newsreader. Eulen sits at its end on the baseline, like a full stop: Ivory, with open eyes that show the blue, leaning on the "n", asleep.
  - Name and Eulen together span the content edge to edge at every width. Their sizes and Eulen's seat are measured from Newsreader's own outlines and the silhouette's lowest point (`site-footer.css`).
- **Eulen wakes**, its eyes opening and following the pointer, when the pointer comes within 260 px, or when the keyboard moves into the footer's links. It falls asleep again when left.
- **Widths.** Narrow, the groups go two by two, and the name and Eulen scale with the width.
- **Arabic.** The groups mirror. The name stays left to right with Eulen at its end, because the name is the same in every language.

## 4. Behavior by setting

| Setting | Hero | Footer |
|---|---|---|
| Light (the only appearance) | the field in Royal Blue on Ivory | Royal Blue and Ivory |
| More contrast | the far rings recede further (alpha 0.05); Eulen in the more-contrast blue | unchanged |
| Reduced motion (the device's or `data-reduce-motion`) | no arrival and no lift: the field fades in over 320 ms and holds; Eulen still, no pointer following | Eulen's still poses: asleep, or awake when the pointer or keyboard comes near, without motion |
| Forced colors | the field is not drawn; Eulen in the system's two colors | the system's colors throughout; Eulen in its forced form |
| No WebGL 2, or the GPU lost | no field; the hero reads complete on its own ground | — |
| Before scripts run (the pre-rendered page) | Eulen and the words; the field arrives after | the whole footer, Eulen asleep |

**Motion that starts on its own** (WCAG 2.2.2): the arrival (1.8 s) and Eulen's own brief motion, which settles within 5 s (`17-character.md` §5.2). Everything after that moves only with the visitor's pointer or keyboard. Nothing flashes.

**Text over the field** (WCAG 1.4.3), computed against the strongest ring pixel behind the words, in the quiet zone with the pointer's glow at its height: the secondary text at least 5.2:1 in light and 7.3:1 in dark. Primary text is higher.

**The drawings are decorative.** The field, the name in the footer and both Eulens are hidden from assistive technology and take no pointer events. The words and links are the content.

## 5. The review page

Run `pnpm --filter eulen-site dev`, then open `/preview` (English) and `/ar/preview` (Arabic) on the address the server prints.

- **The bar** at the top switches language, contrast and motion. The settings live in the address (`?contrast=more&motion=reduced`), so a view can be shared.
- **The hero's words** are names of what goes there, because the site's copy is not written. The footer's labels are working labels, in both languages, for `ux-writing` to settle.
- **Development only.** The page exists on the development server only. A production build compiles it out with its code and styles, and no page links to it.

## 5.1 Verified, and not yet

- **Rendered and inspected, 2026-12-19:**
  - **Chromium:** 1440 and 390 px; English and Arabic; light, dark, more contrast and dark with more contrast; reduced motion; forced colors as Playwright emulates them. That emulation switches the media feature only and paints no system palette, so it shows the field gone and Eulen in its forced form, but not the footer in the system's colors.
  - **Firefox and WebKit:** 1440 and 390 px; English, and Arabic in dark. The field drew in every engine, with no page or console errors.
- **Live behavior:**
  - In Chromium, Firefox and WebKit: the arrival, the pointer's lift and glow and the quiet zone, inspected in frames; Eulen waking for the pointer and sleeping again.
  - Eulen waking for the keyboard: Chromium and Firefox only. WebKit gives links no keyboard focus by default (Safari's own setting), so it was not exercised there.
- **Accessibility, automated** (axe 4.14 through Playwright, WCAG 2.0–2.2 A and AA, on the hero and the footer): no violations in English and Arabic, in light, dark and more contrast. axe leaves the contrast of the words over the field undetermined (it cannot see into the canvas); §4 gives that contrast, computed.
- **Text at 200%** (the root's size doubled), at 1440 and 390 px: no horizontal scrolling; the footer's labels wrap and Eulen grows with the text.
- **Cost of making the field,** measured in Node 26 on the review machine: about 27 ms for a 1440 × 956 hero, 7 ms at 390 px wide, 38 ms at 1920 × 1100. This is done once per size; frames are drawn only while something changes.
- **Checks that pass:**
  - The site's unit tests: the distance transform against a brute-force distance on grids of every shape, the softening, the springs and the duration tokens.
  - `pnpm lint`, `pnpm typecheck`, Prettier, and the repository's full unit tests.
  - The site's production build, which pre-renders `/` and `/ar` with the review page compiled out.
- **Independent review** (a fresh-context code review, 2026-12-19) found six faults, all fixed and checked:
  1. Under the pointer's glow, the rings' alpha could pass 1 and shift their hue (pale cyan in dark). It is now capped; measured beside Eulen in dark, the strongest ring pixel is the ink itself, `#4F90F5`.
  2. An arrival that ended out of sight (scrolled away or a hidden tab) left the far rings undrawn. Its end now draws the whole field; measured the same as an uninterrupted load.
  3. The field was made twice on load, and turning reduced motion off replayed the arrival. It is now made once, and the motion setting is applied to it live; checked with the review page's toggle.
  4. The softening flattened the field near the canvas's edges and spread the rings there. The blur now continues the field straight past each edge; a unit test holds a ramp exact to the edge.
  5. The footer's keyboard check used `:has()`, which throws in the Firefox releases before 121 that the app supports. It now asks the focused element itself.
  6. A screen of another density without a change of size left the lines soft. The field now measures again when the density changes. This was not exercised, since Playwright fixes the density per page.
- **Not verified:** a real iPhone or Android phone, a low-end device's frame times, a screen reader, 400% zoom, a real forced-colors theme (Windows contrast themes), the site's production image with these sections on a page (they are on none yet).

Screen-reader, real-phone and low-end-device checks are not required for the site (`38-site-structure.md` §9.1).

## 6. What putting them on the site needs

1. **The pages.** The hero's copy, the header with its Product panel designed, and the pages the footer links to. Until they exist, pre-rendering (`crawlLinks`, `failOnError`) would fail on the footer's links.
2. **The character under the site's security policy.** It sets its closed eyes' opacity with a `style` attribute (`src/components/eulen-character/EulenCharacter.tsx`, the two closed-eye paths). In the pre-rendered HTML the site's policy, which allows no inline styles, refuses that attribute and reports a violation, which `e2e/site` counts as a failure. The fix is the SVG `opacity` attribute instead, one change in the app's component, made and checked with the hero's page.
3. **The footer's words** from the site's own messages (FormatJS, as the app's), reviewed with `ux-writing` in both languages. The company's exact name is still needed for the copyright line.
4. **Visual QA** on the site's production image across engines, and a performance trace on a low-end Android phone.

## 7. Alternatives considered

| For | Considered | Why not |
|---|---|---|
| Hero | A ruled page (hairline rules on the headline's baselines, a margin on the reading start) | Calm and bilingual, but a quiet background where a distinctive one was asked for, and the app's look, not the site's |
| Hero | Eulen as a watermark in the paper | Too faint to be anyone's first impression |
| Hero | A giant, cropped Eulen filling the section | Bold, but it takes over the words, and a mascot that large edges toward other study apps' mascot-led looks |
| Footer | Eulen perched on the name's "l" | Built and rejected: the silhouette's base slants, so on a narrow post Eulen looked about to slide off. On the baseline it sits |
| Footer | The rings again, in Ivory on the blue | It repeated the hero; the full stop is its own idea |

## 8. Decisions for the founders

| # | Decision | Recommendation |
|---|---|---|
| V1 | The hero's background: Eulen's contour field, with the arrival and the pointer's lift | Approve, or name what to change; the strengths, spacing, arrival and lift are single values in `site-hero.css` and `site-tokens.css` |
| V2 | The footer: the Royal Blue field, the name across it, Eulen as its full stop, waking when approached | Approve, or name what to change |
| V3 | Eulen's character on the site in places and sizes the app never uses (`17-character.md` §9): the hero, awake, following the pointer; the footer, asleep and waking. Under the site's design freedom this is the founders' call, and it is the pair's whole idea | Approve |
| V4 | The site's own token file (`site/src/styles/site-tokens.css`), where the site writes values the app does not have, with stylelint allowing them there as it does in the app's token files | Approve: it keeps the site's values in one place without bending the app's system |
| V5 | A review page on the site's development server, rather than a section of the app's playground (D26), since the site's design is now its own | Approve |
| V6 | `CLAUDE.md` said the site is drawn in the app's design system (§4.1) and a new surface needs an approved brief first | **Decided by the founders, 2026-12-19:** amended. `CLAUDE.md` §4.6 states the site's freedom, that its messaging speaks to people's needs and aspirations and the value Eulen brings (never technology or architecture), and what still binds it |
