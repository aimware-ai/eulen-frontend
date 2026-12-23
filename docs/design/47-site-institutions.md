# The marketing site's Institutions page

status: built 2026-12-21 at the founders' request, from wireframe sheet 06 and their answers of that day; for their review; on its review address only (`/preview/institutions`, `/ar/preview/institutions`), not yet at `/institutions`
inputs: the founders' answers of 2026-12-21 (§1); `38-site-structure.md` §4, §5, §9 (Q5, Q6); wireframe sheet 06; `36-institution.md` (I9, I14, I18, I22); `eulen-backend`'s `EULEN_UX_BLUEPRINT.md` §10.6, `eulen/billing/admin.py`, `eulen/billing/seats.py`, `eulen/accounts/institutions.py`; `46-site-about.md` §3 (the pen)
unknowns: final copy (working copy in `site/src/preview/institutions-words.ts`); whether `institutions@eulen.ai` receives mail (given by the founders, not checked)
grounding: WCAG 1.3.1, WCAG 1.4.10, WCAG 2.4.4, WCAG 2.4.7, WCAG 2.5.8

## 1. What the founders decided, 2026-12-21

- **Who it is for:** universities and colleges.
- **Voice:** the makers' "we".
- **Q5, volume terms:** given in conversation. The page says seats cost less per seat the more an institution takes, with no percentages. The backend's schedule is capped per plan by a cost ceiling (`admin.py` `quote`), so a published band could be untrue.
- **Q6, contact:** an address, no form. That address, `institutions@eulen.ai`, is now used everywhere, including the app's page for administrators, which said `support@eulen.ai` (`36-institution.md` I22). That app change is its own (§5).
- **Prices:** none on this page. "What each plan includes" links to Pricing's comparison.
- **The fewest seats:** 50. This is the founders' rule; the backend sets no minimum (provisioning takes any positive count).
- **For students:** two points, "The same Eulen as everyone" and "Their work stays theirs".
- **A lapsed term:** students are told a week ahead, then the plan pauses with nothing lost and resumes on renewal. This is the backend's behavior today: `seats.py` sends the notice seven days ahead and pauses at the end, and `renew` resumes. The student's own card as a fallback is built but switched off (`institutional_card_fallback_enabled`), so the page doesn't mention it.
- **A student who leaves:** keeps the seat to the term's end. A seat can't pass to another student, since keys are used once.
- **Adding seats:** new keys, ending on the same date as the rest.
- **Paying and invoices:** agreed in conversation.

**One gap with the backend (§5):** the backend has no operation that adds seats to an existing institution. Provisioning always creates a new institution, with its own administrator page and term. The page's answer on added seats is therefore what the founders decided, not yet what the backend can do.

## 2. The page (`site/src/components/institutions/Institutions.tsx`)

The page sits on the light ground, in Home's type: Home's headings, leads, titles, links and its Questions component. Its measure is 72rem. In order (sheet 06):

1. **Head.** "Eulen for your university's students", a lead whose promise ("we give you a key for each student") is underlined, then **Write to us** (`#contact`, the page's one emphasized action) and **How it works** (`#how`, outline).
2. **What a seat is.** A year of Plus, Pro or Max for one student. The three plan names stand as tiles, in Latin script in either language. Then the fewest seats and the volume line (Q5), and the link to Pricing's comparison.
3. **How it works** (`#how`). Four steps in the order the app follows (`36-institution.md`), each under a number written by hand: agree the seats, receive the keys once, students activate, follow use on the institution's page. What the administrator sees of each student is not set out (`38-site-structure.md` §5). Four steps across a wide screen, two at tablet width, one below 600px.
4. **For your students.** The two points, each with a star in the margin. "Their work stays theirs" links to Privacy and security.
5. **Questions institutions ask.** Home's disclosures: renewal, added seats, leavers, paying, and the students' list as a file (`36-institution.md` I18).
6. **Write to us** (`#contact`). What to include, then the address large, as a `mailto:` link, read left to right in Arabic too. A hand-drawn arrow points to it.

The page ends where its action leads, so there is no closing band (sheet 06).

## 3. The pen's marks

The page uses the shared pen (`site/src/components/pen-marks/`), which was moved out of About's folder for this page (`46-site-about.md` §3). It adds two marks:

- **numeral:** 1 to 4 handwritten, or ١ to ٤ in Arabic, the page's own digits. Each step's Latin 3 and Arabic ٣ are Moments' (`scroll-path/notes.ts`).
- **arrow:** a curving stroke up from before the address to just short of it, coming in from the side the line is read from.

| Mark | Where | When | Ink |
|---|---|---|---|
| Double underline | The lead's promise | As it comes into view, after 400ms | Pen rose |
| Numeral | Above each step's title | As each comes into view, 220ms apart | Pen rose |
| Star | Before each point for students | As each comes into view | Lilac |
| Arrow | To the address | As it comes into view | Lilac |
| Ring | Round the address | **Hidden:** under the pointer, or with keyboard focus | Pen rose |

The pen's inks moved to the shared `pen-marks.css`. Its drawing now covers its page exactly whatever the page's own rules for its children: the first screenshot showed the page's `> *` measure narrowing it, which moved every mark.

## 4. Verified, and not

- **Rendered** in Chromium at 1440 and 390px, English and Arabic. Every mark drew while scrolling and the ring drew on hover. There were no console errors.
- **Reduced motion:** every mark that is drawn on sight is there before scrolling.
- **Forced colors:** checked.
- **200% text at 390px:** no horizontal scroll in either language. The first run found the heading's longest word widening the page, so the head now gives each part the column's width.
- **Keyboard:** Write to us reaches the address (`#contact`), and a question opens with Enter.
- **axe** (WCAG 2.2 AA): no violations in either language, nor on About after the pen moved.
- **Unit tests:** `pen-marks/marks.test.ts` adds each numeral within its slot in both scripts, and the arrow's tip and side in both directions.
- **Not verified:** Firefox and WebKit, and the site's end-to-end suite, which doesn't cover review pages. Screen readers and real phones are not owed for the site.

## 5. Open

- **Adding seats in the backend.** An operator operation that adds seats to an existing institution, ending on its current term's date, is needed before the page's answer is true in the product. It is a medium backend change (`CLAUDE.md` §1.3), for a subagent, awaiting the founders' go-ahead.
- **The app's address for administrators.** `support@eulen.ai` becomes `institutions@eulen.ai` in `src/features/institution/support.tsx`, its test, the real-backend test and `36-institution.md` I22, as its own change.
