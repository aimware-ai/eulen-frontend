# The marketing site's About page

status: built 2026-12-21 at the founders' request, from what they told that day; for their review; on its review address only (`/preview/about`, `/ar/preview/about`), not yet at `/about`
inputs: the founders' answers of 2026-12-21 (§1); `38-site-structure.md` §4, §5, §9.1 (Q3); wireframe sheet 07; `42-site-scroll-path.md` §5 (Moments' pen marks); `41-site-bridge-and-page.md` §2, §3; `eulen-backend/EULEN_VOICE.md` §1, §2, §5
unknowns: final copy (working copy in `site/src/preview/about-words.ts`); whether the three contact addresses receive mail (given by the founders, not checked)
grounding: WCAG 1.3.1, WCAG 1.4.10, WCAG 1.4.11, WCAG 2.3.3, WCAG 2.4.7, WCAG 2.5.8

## 1. What the founders told, 2026-12-21

- **Why Eulen exists:** a crowded market of general AI tools and a gap in study-focused AI, especially in Arabic. Students, teachers and researchers struggled with scattered sources, general answers and help without the depth that courses, learning and research need, backed by evidence and citations. AI as a friend, not only a teacher or tool: so Eulen has its own name, identity, personality and story.
- **Vision:** a study friend for everyone, first; evidence is what makes it trustworthy.
- **Who makes it:** Aimware Labs and its founders, by name, no pictures. Mohammed Taqatqa (محمد طقاطقة), co-founder and CEO of Aimware Labs, founder and developer of Eulen. Bilal Nassar (بلال نصار), co-founder and CTO of Aimware Labs, founder and developer of Eulen. Nothing more about the company.
- **The name:** Eulen is German for owls (the plural of *Eule*: the page says "owls"). The owl stands for wisdom, knowledge and insight; blue for trust, calm, openness and honesty.
- **Voice:** Eulen speaks, in its first person, until "Who makes Eulen", where the makers speak in theirs.
- **Principles:** "I show my work", "I say when I'm not sure", "I draft with you, never for you". The wireframe's other three are left out.
- **Contact:** students `support@eulen.ai`, institutions `institutions@eulen.ai`, anything else `hello@eulen.ai`.
- **Touches:** pen marks that draw themselves as they come into view, and a few hidden details. Eulen does not react.

**Kept out of the copy:**
- **Region.** The founders' story names their region. `CLAUDE.md` §6.2 forbids positioning by region, so with their agreement the page says only that studying in Arabic was harder still: a language is a situation, not a place.
- **How it works.** The story describes a system built to find, verify and analyze evidence. `CLAUDE.md` §6.1 forbids saying how answers are produced, so the page says what the student gets instead: the sources behind what Eulen says.

## 2. The page (`site/src/components/about/About.tsx`)

It is one reading column, 38rem wide, in the middle of the page, on the light ground. Its parts, in order (sheet 07):

1. **Opening.** Eulen, idle, then the page's one `h1`: "Hi, I'm Eulen." Eulen's name is ringed.
2. **Why I exist.** Four short paragraphs: the gap, what people ran into, what Eulen was made to be, what it would like. The first paragraph is in the primary text color; the rest are quieter. "Someone you study with" is underlined.
3. **Why an owl?** One line, in Newsreader, ending on "owls"; then what the owl and the blue stand for.
4. **What I keep to.** The three principles, each with a star in the margin. Each is already true in the product, and they are worded as Home's "How Eulen answers" is (`41-site-bridge-and-page.md` §2).
5. **Who makes Eulen.** The makers' "we": "We're Aimware Labs, and we build Eulen ourselves." Then the two founders, a name and a role each, joined by a brace in the margin.
6. **How to reach us.** A description list: one row per kind of person, with its address as a `mailto:` link. Each address reads left to right in Arabic too. Below 520px, the address goes under its label.
7. **Closing.** The site's closing band, as Home's: `Closing` in `home/Sections.tsx`, now exported, with the same words and lines.

**Copy:** `site/src/preview/about-words.ts`, in both languages, is working copy for review. "Eulen" and "Aimware Labs" stay in Latin script in Arabic.

## 3. The pen's marks (`site/src/components/pen-marks/`: `PenMarks.tsx`, `marks.ts`, shared with Institutions, `49-site-institutions.md`)

The marks are drawn in the same hand as the student's marks on Moments' windows (`42-site-scroll-path.md` §5). They use the shared ink at a ballpoint's width (2.6px), and their irregularity is seeded, so every visit draws the same marks. The ring, the double underline and the brace are Moments' own (`scroll-path/notes.ts`). The star and the feather are drawn here.

| Mark | Where | When | Ink |
|---|---|---|---|
| Ring | Round "Eulen" in the heading. It reaches only a little past the word's ends, so it never runs into the word before it, whatever the text size | As it comes into view | Pen rose `--site-ink-pen` |
| Double underline | Under "someone you study with", one pair for each line the words cross | As it comes into view | Pen rose |
| Star | In the margin before each principle, three strokes each | As each comes into view, 180ms apart | Lilac `--site-ink-lilac` |
| Brace | In the margin before the founders, its point facing away from them | As it comes into view | Mint `--site-ink-mint` |
| Feather | Past "owls" and its full stop, leaning the way the line reads | **Hidden:** while the pointer is over the word | Lilac |
| Ring | Round a contact address | **Hidden:** while the pointer is over it, or it has keyboard focus. It is lifted again when they leave | Pen rose |

**Behavior:**
- **Drawing.** Each mark is drawn in its strokes' order over 720ms, easing out. A hover mark is drawn in 60% of that time and lifted in 240ms.
- **Measuring.** The marks are measured from the layout and redrawn whenever a part changes size, so the pre-rendered page has none.
- **Placement.** Marks lie over the page and the pointer passes through them. Every mark is placed in the reading direction, so in Arabic the brace sits on the right and the feather leans left.
- **Reduced motion.** Every mark that is drawn on sight is there from the start, still. A hover mark appears whole.
- **Forced colors.** Marks use the system's text color.
- **Assistive technology.** Marks are decorative and hidden (`aria-hidden`). The marked words are plain spans, so each sentence reads as one.

## 4. Verified, and not

- **Rendered** in Chromium at 1440 and 390px, English and Arabic. Every mark drew while scrolling, and the feather and the address ring drew on hover. There were no console errors.
- **Settings:**
  - Reduced motion: every mark is there before scrolling, and the hover marks are absent until hovered.
  - Forced colors: checked.
  - Keyboard: focus on an address shows the focus outline and draws its ring.
  - 200% text at 390px: no horizontal scroll.
- **axe** (WCAG 2.2 AA) on both languages: no violations.
- **Unit tests:** `pen-marks/marks.test.ts` covers each shape's place and side in both directions, and that the ring stays nearer its word than Moments' ring.
- **Not verified:**
  - Firefox and WebKit rendering. The marks use only SVG paths, ResizeObserver and IntersectionObserver, as Home's lines do.
  - The page is not covered by the site's end-to-end suite, since review pages are not.
  - Screen readers and real phones are not owed for the site (`38-site-structure.md` §9.1).
