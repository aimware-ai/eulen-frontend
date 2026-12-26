# The marketing site's Home after Moments: Eulen's bridge, How Eulen answers, and the morning

status: the bridge and the page were removed 2026-12-26 with the earlier Home (`51-site-home-still-up.md` took its place). The closing invitation and the questions live on in `site/src/components/home/`, on the pages that use them. Kept as the record of the rest
inputs: the founders' messages of 2026-12-19 (the bridge growing with scroll into "How Eulen answers"; "crossing from solitude into revelation"; revised: the bridge starts from the Eulen in the last Moment's window, the next section on Eulen's own color in each appearance); `38-site-structure.md` §5, §6; `40-site-moments.md`; `22-plans-brief.md` P1, P8
unknowns: final copy (working copy below, both languages); frame times on a low-end phone; the deployment's API origin and the backend's CORS entry for the site
grounding: WCAG 1.4.3, WCAG 2.2.2, WCAG 2.3.1, WCAG 4.1.3

## 1. The bridge (`site/src/components/bridge/`)

Revised 2026-12-19 at the founders' request: the bridge starts from **Eulen itself**, the character in the last Moment's window ("A question you'd rather not ask out loud", now last in Moments' order so nothing stands between it and the bridge).

- **The approach.** As the visitor scrolls on, Eulen is lifted out of its window and the camera closes in on it: it grows about a point in its own body below its eyes, which glides to the screen's middle. Past a third of the way it closes its eyes contentedly (its own `completed` pose). Its body covers the whole screen exactly as the next section's top reaches the screen's foot, so "How Eulen answers" rises in the same color with no edge to see.
- **Only one Eulen.** The growing character is the app's own `EulenCharacter`, drawn at its true size each frame on a fixed layer between the night and the next section. While it is on screen the one in the window is hidden; at the handoff the two coincide (measured: under 0.03 px apart).
- **Scroll, not time.** The frame is a pure function of where the character stands, where the next section starts and the screen's size (`pose.ts`, tested: it starts as the character itself, only grows, and when the next section reaches the screen's foot a rectangle measured inside the body below the eyes covers 1440 × 900, 390 × 844 and 2560 × 1080). Scrolling back plays it backward.
- **Length.** A stretch of night of 80 lvh after Moments; the approach runs about 0.8 of a screen (735 px at 1440 × 900, 646 px at 390 × 844).
- **Reduced motion and forced colors.** Decided in CSS, so the pre-rendered page already has its height: no stretch of night and no growing character; the night meets the next section directly, and the window's Eulen stays.

## 2. How Eulen answers, on Eulen's own color

**The ground is Eulen's own color** (`--color-character-body`: Royal Blue), and the words are the color made to stand on it (`--color-brand-on`), so the section is the body the bridge just filled the screen with. Measured contrast, body and quiet words: 8.25 and 6.53.

Working copy: "Answers you can check" / «إجابات يمكنك التحقق منها». Three behaviors, each with a window drawn by the app's own components. The middle one stands lower, so the three read as a sequence. Each window plays one detail the first time it is seen (the shared `useSeenOnce`).

| Behavior | Its window | Its grounds |
|---|---|---|
| Every claim shows its source | An answer with its citation, and the passage it opens (`Answer`, `SourcePassage`) | Citations to the student's own material |
| It says when it isn't sure | An answer that says the reader covers France and Prussia but not Hungary, and that the rest is from general knowledge | `eulen/inference/prompt.py`: `IDENTITY` ("When you are not sure, you say so plainly") and `GROUNDING_HONESTY` ("make that plain in ordinary words") |
| It drafts with you, never for you | The Writer's review of Eulen's suggestion: the change marked in place, Accept and Reject (`writer.review.*` words, `writer.css`) | `src/features/writer/Review.tsx`: nothing reaches the document until the review is finished |

At the section's foot **the morning rises**: a wide arc of the page's ground. The rest of Home is read in it, on the page's light ground.

## 3. The morning

- **From an answer to cards** (repurposed 2026-12-21 from "Languages", at the founders' instruction: bilingual support is a baseline, not a feature, `CLAUDE.md` §5). Two windows in the page's language: the question about the enzyme with Eulen's cited answer, then the first card of the set made from that answer (the app's study card; making cards from an answer is `onMakeCards` in the chat, `card_generation`). Above the windows, beside the lead where the second window begins, **an enzyme drawn by hand** in rose, the molecule the answer is about (founders' instruction and reference drawing, 2026-12-19, replacing the two characters that first peeked over the windows; `home/enzyme.ts`): its body with the notch that holds what it works on, four folds, and its product flying off. It is drawn facing the reading direction, so in Arabic it mirrors. The lead ends 1.5rem short of it at every width and text size. With one window under the other, it moves to the end of the line above the first window. Color: `#d05a7a`, the founders' `#f29ab0` deepened for the light ground (3.7:1; the given rose is 2.0:1). It is inked once, when its module loads, so the pre-rendered page carries it. Three facts follow, each grounded:
  - a set made from an answer or a Library file, on Plus, Pro and Max (`card_generation`);
  - your own cards on every plan, Idle too (`card_sets`);
  - flashcards or a quiz with questions checked (`cards.kind.quiz`).
- **Plans.**
  - **Prices are live** from `GET /v1/plans` (`home/plans.ts`), for `default_interval`, in the served order; Idle is shown as free with no card.
  - **Formatting:** amounts use the app's `formatMoney` in the locale's digits; plan names stay in Latin script, isolated.
  - **Emphasis:** Plus, in the brand color.
  - **States:** loading keeps the tiles with placeholders; a failure (no origin, a refusal, an unreadable answer, ten seconds without one) keeps the names and points to Pricing; an empty `plans` says prices aren't available right now. The status line is an `output` element.
  - **Phones:** rows of name and price.
- **Your work stays yours.** Four commitments, each true today:
  - what Eulen remembers is listed in Settings, to change or forget (a fact Eulen has replaced is kept and not listed);
  - what a person makes can be downloaded as files, and the account deleted; deleting hides and does not erase, and erasure is on request (no client calls the backend's account export);
  - an institution sees the email address and use, never content (`36-institution.md` I9);
  - payment on a secure page; the card's full number never reaches Eulen (a payment record can hold the kind of card and its last four digits).

  Corrected 2026-12-25 to what the product does (`53-site-privacy-and-security.md` §5, §8).

  Links to Privacy and security.
- **Institutions.** One band in two halves: a watercolor of a campus filling its start half edge to edge (`site/src/assets/institutions/campus-watercolor.webp`, decorative, so `alt=""`), the words and "For institutions" at its end; stacked, the campus first, below 720 px.
- **Questions.** Six closed disclosure rows. The limit answer says only what the app does: it gives the time the student can go on (`chat.limit.until`), and may offer extra credits at the block (`POST /v1/billing/overage`, offered only at a block).
- **The closing** (founders' instruction, 2026-12-19). Eulen alone, unchanged, then "Whatever the hour, you're not studying alone", then Start free and Sign in. Two hand-drawn lines leave Eulen from two different points, at different distances from it, curve out past the words and come back:
  - **to Start free**, ending in an arrowhead that points straight at it, in lilac;
  - **to Sign in**, ending just short of a small star drawn beside it, in mint.
  - **Drawing** (`ClosingLines.tsx`, `doodles.ts`, inked by the site's shared `components/ink/ink.ts`): measured from the page's layout and redrawn when any part changes size, in a waver that stays clear of the words; inked with perfect-freehand so the width eases as a pen's does. The irregularity is seeded, so every visit draws the same lines.
  - **Direction:** each line follows its action, so in Arabic the drawing mirrors, the arrow on the right.
  - **Color:** the founders' `#b8a2f0` and `#86d8b8` deepened for the light ground to `#8a6fdc` and `#2c9672`, 3.7:1 and 3.5:1, where the given ones are 2.1:1 and 1.6:1. Forced colors draws them in the system's text color.
  - **No room, no lines:** when the words or an action fill the width (a very narrow screen with very large text), the lines are left out rather than drawn over a button. They are decorative and hidden from assistive technology.

## 4. Security policy

The site's pages may now connect to one more origin: the API they read the plans from. `site/build-tools/server-artifacts.ts` adds the build's `VITE_API_URL` to `connect-src`, validated by the app's own `checkOrigin` (an origin only; https in production). The site image takes it as a build argument; without one, the policy is unchanged (`connect-src 'self'`).

**Before Home goes on `/`, the deployment must:**
- give the site's build `VITE_API_URL` and `VITE_ENVIRONMENT`;
- add the site's origin to the backend's `cors_allowed_origins`.

## 5. Verified, and not

- **Rendered and inspected:**
  - The bridge, frame by frame, in Chromium (1440 × 900, light and dark; 390 × 844, Arabic, dark), WebKit (1280 × 800) and Firefox (1440 × 900, dark).
  - The sections in English light at 1440, Arabic dark at 1440 and English at 390.
  - The plans in their ready, Arabic dark, phone and nothing-for-sale states, through a stubbed `fetch` (a test double).
  - The failed state against no backend.
  - The enzyme in English and Arabic, light and dark, at 320, 390, 768, 1024, 1280 and 1440 px, in Chromium, WebKit and Firefox, under forced colors and with 200% text: never over the lead, never wider than the page.
  - The closing's lines in English and Arabic, light and dark, at 320, 390, 768, 1024, 1280 and 1440 px, in Chromium, WebKit and Firefox, and under forced colors; at 320 px with 200% text they step aside. Their geometry is tested (`doodles.test.ts`: where each starts, the arrow at Start free, the star beside Sign in, clear of the words at every width from 320 to 1700 px in both directions, and none without room).
- **Behavior:**
  - Every window's detail played once after a full scroll, and none was left hidden.
  - With reduced motion (the device's or the page's setting) and under forced colors, the bridge takes no space, Moments meets the next section directly, and the window's Eulen stays visible.
  - The handoff: the growing Eulen starts within 0.03 px of the window's, which is hidden only while the bridge carries it.
- **Checks:** `pnpm lint`, `pnpm typecheck`, prettier, the site's 61 tests (the bridge's frame, the plans client) and the build tools' policy tests, and a production build with an API origin, which pre-renders `/` and `/ar` with `connect-src 'self' https://api.eulen.ai`.
- **The plans against a real `eulen-backend` (2026-12-20):** its `main` (3cba53dd, with the public `GET /v1/plans`) in the local real-backend stack, its Stripe stand-in pricing the plans. Home showed what the backend publishes, in both languages: Plus $89.00 a year (about $0.24 a day, emphasized), Pro $179.00, Max $359.00, the year the backend's default, Idle "Free". With the response held, failed (500, and no connection) and empty, the section showed its loading, failed and unavailable states.
- **From doc 40:** the intermittent WebKit ResizeObserver console warning, fixed on 2026-12-20 (doc 40 §4).


Screen-reader, real-phone and low-end-device checks are not required for the site (`38-site-structure.md` §9.1).