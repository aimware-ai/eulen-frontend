# The marketing site's structure: pages, sections and states

status: draft 2026-12-18, revised 2026-12-19 at the founders' instruction (Product's panel in the header, Home's moments alternating, Pricing's limits section and Institutions' admin section removed after reevaluation, the site's design freedom; the hero's background and the footer designed in `39-site-hero-and-footer.md`); for the founders' review
inputs: the founders' instructions of 2026-12-18 (structure only: no final design, no visual aesthetic, no copy; study anara.com and exa.ai first) and of 2026-12-19 (a multi-column menu; Home's moments alternating; Pricing's limits section and Institutions' admin section reevaluated; the hero's background and the footer designed and built; then: the site creatively unrestricted beyond the minimum brand identity); `research/2026-12-18-anara-exa-site-study.md`; `01-brief.md`; `03-ia-map.md`; `22-plans-brief.md` (§4.1, §5.1, P1–P9); `36-institution.md` (I7, I9, I17–I22) and the app's activation screens; `eulen-backend`'s `EULEN_UX_BLUEPRINT.md` (§1–3, §10), `EULEN_VOICE.md` (§2–3) and `GET /v1/plans` (`PlansResponse`, `eulen/accounts/capabilities.py`); the app's sign-up and plans routes; `site/` and `FRONTEND_TECH_STACK.md` §3.2, §8.3
unknowns: the site's design direction (not yet written; `39-site-hero-and-footer.md` begins it with the hero's background and the footer; nothing here decides it); every word of copy; the decisions in §9
grounding: HIG-PRINCIPLES, HIG-LAYOUT

The marketing site at `eulen.ai` (Arabic under `/ar`), whose foundation was merged on 2026-12-18 (#120). This document fixes its structure: which pages exist, what each holds and in which order, how they relate, how they change with width and direction, and the states of everything the backend fills in. The wireframes in `site-wireframes/` draw it; they are black lines on white and decide nothing visual. The hero's background and the footer have a visual treatment of their own, designed and built at the founders' instruction of 2026-12-19 (`39-site-hero-and-footer.md`).

**Design freedom** (the founders' instruction, 2026-12-19). The site is creatively unrestricted beyond the minimum brand identity it shares with the app for consistency: the name and the logo lockup, Royal Blue, Ivory, and the mascot. The app's design direction (`02-direction.md`) and its design system's limits govern the app, not the site. Still binding on the site unless the founders lift them: the accessibility floor (`CLAUDE.md` §4.4) and the honesty and copy rules (`CLAUDE.md` §6, `EULEN_VOICE.md` §2). Where this document names an app rule, it is because one of those requires it, or because the site and the app must say the same thing (a plan's name, its price, what it includes). Its messaging is expressive, warm and user-facing: it speaks to people's deepest needs and aspirations and the value Eulen brings them, never technology or architecture (the founders, 2026-12-19; `CLAUDE.md` §4.6).

**One appearance: light** (the founders' instruction, 2026-12-20). The site has no dark appearance. Its `<html>` carries `data-appearance="light"` (`site/src/routes/__root.tsx`), which holds the app's tokens and the app components it draws to their light values whatever the device's setting; the app itself, and its own appearance setting, are unchanged. This lifts, for the site only, the dark-appearance part of the accessibility floor (`CLAUDE.md` §4.4); increased contrast, forced colors and reduced motion stay. Verification records in docs 39–42 that name dark predate this instruction.

## 1. What the site is for

Eulen's first contact with a student, an educator or an institution. It has four jobs:

1. Show what studying with Eulen is like, honestly enough to check, and let a student start (Idle needs no card).
2. Give every plan's price and difference, as the backend states them.
3. Give an institution what it needs to decide: what a seat is, how keys reach students, and someone to talk to.
4. Say plainly what happens to a student's work.

Every page exists in English and in Arabic at full parity.

What it never does (`EULEN_VOICE.md` §2 and `CLAUDE.md` §6, which still bind the site): numbers as persuasion (only price, plan and reset time), benchmarks, named competitors, invented testimonials, logos or any other invented social proof, certification badges Eulen does not hold, savings or urgency framing, anything about how answers are produced, or any address to a nationality, region or other category. Logos or testimonials appear only once real ones can be attributed (Q9).

## 2. Visitors and their tasks

| Task | Who | How often | How important | Where |
|---|---|---|---|---|
| Sign in, coming back | students | very often | high | header (every page) |
| Understand what Eulen does for me | students | often | high | Home |
| Start | students | often | high | header, Home's hero, every closing band |
| Switch language | Arabic readers above all | often | high | header, menu, footer |
| See prices, compare plans | students | often | high | Pricing (header) |
| Check one part of Eulen and its plans | students | sometimes | medium | Product's chapters, from the header's Product panel |
| Decide on seats, and talk to someone | institutions | rarely | high for them | Institutions (header) |
| Know what happens to my work | everyone | sometimes | high | Home's band, Privacy and security (footer, Product's panel) |
| Read the legal texts | everyone | rarely | required | footer |

## 3. Navigation

**A bar with three destinations** (Product, Pricing, Institutions), the language, Sign in and Start free, on every page.

**Product opens a panel** (the founders' instruction, 2026-12-19; sheet 01, P): under the bar, as wide as the page's content, over the page.
- Three columns hold the Product page's seven chapters, grouped by what the student does: asking and understanding (Chat; Library and Reader), writing and practising (Writer; Flashcards and quizzes), over time and together (Dashboard and memory; Tasks; Study groups). Each item is a name, a one-line purpose and a link to its chapter (`/product#chat` and the others).
- A fourth column holds Home's five moments, each linking to its place on Home.
- The fifth holds one featured item: a still of Home's demonstration, linking to it (`/#demonstration`). Plans at a glance were weighed for that place and left out: they would make the header a fifth reader of `GET /v1/plans` (§6), on every page, with loading and failure inside a menu, while Pricing is the next link in the bar (Q14).
- Under the columns, onward links: all of Product, Also in Eulen, Privacy and security, Compare plans.

The panel is pre-rendered whole; nothing in it waits for the backend. **Pricing and Institutions stay plain links**: each is one page with nothing under it to choose. **About and Contact stay in the footer**, which lists every page: they are looked for rarely, and a second panel of three links would add a choice to every visit for them. Privacy and security, the one a student weighs before starting, is in Product's panel as well as on Home and in the footer.

At narrow widths the bar keeps the name, Start free and Menu; Menu opens a sheet with Product as a disclosure holding the panel's groups, moments, featured link and onward links (names only), then Pricing, Institutions, About, the language and Sign in. Functionality never changes with width, only how much is visible at once `[D:HIG-LAYOUT]`. How the panel and the menu behave is in §8.

**Language**: two languages, so a link and not a menu. It names the other language in that language, and goes to the same page there, keeping the query and the fragment. It is never chosen for the visitor by where they are.

**Within a page**: Product's chapters and the legal texts list their sections, beside the text when wide and in a closed row above it when narrow. Every chapter and numbered section has its own address, as do each of Home's moments and its demonstration, which Product's panel links to.

## 4. Pages

| Route (English · Arabic) | Purpose | Reached from | Leads to | Sheet |
|---|---|---|---|---|
| `/` · `/ar` | what studying with Eulen is like; start | everywhere | sign-up, sign-in, Product's chapters, Pricing, Institutions, Privacy and security | 02 |
| `/product` · `/ar/product` | each part of Eulen and the plans that include it | header (its panel), footer, Home's moments | sign-up, Pricing | 03 |
| `/pricing` · `/ar/pricing` | every plan's price and difference | header, footer, Home, Product | sign-up (with `next`), `/activate`, Institutions | 04, 05 |
| `/institutions` · `/ar/institutions` | seats, keys; contact | header, footer, Home, Pricing | contact, Pricing's comparison, Privacy and security | 06 |
| `/about` · `/ar/about` | why Eulen exists, its principles, who makes it | footer | sign-up, contact | 07 |
| `/privacy-and-security` · `/ar/…` | what happens to a student's work, in plain words | footer, header (Product's panel), Home, Institutions | the legal texts | 08 |
| `/privacy`, `/terms` · `/ar/…` | the legal texts | footer, Privacy and security | — | 08 |
| any other address | say it isn't here, offer the way on | — | Home, Product, Pricing | 09 |

Where the site hands over to the app (`app.eulen.ai`):

| Action | Goes to |
|---|---|
| Start free; Idle's plan | `/sign-up` |
| Sign in | `/sign-in` |
| Choose a paid plan | `/sign-up?next=` with `/plans?interval=year` or `month`, encoded. A student already signed in goes straight there (`src/routes/-public.ts`), and signing in or signing up with a provider returns there (`src/lib/auth/redirect.ts`). An email sign-up's confirmation link lands on `/verify` without it (`src/lib/auth/auth.ts`, `verifyUrl`): Q12. `/plans` keeps the period in its address |
| Have an activation key? | `/activate` |

## 5. Each page, in order

The sheets give every part's purpose, source and states. In brief:

- **Home** (02): hero (the promise, a lead, Start free, See plans) and a demonstration of one exchange from question to cited passage → five moments, each a situation with what Eulen does there, the parts it uses (links to Product's chapters) and a demonstration, in rows that alternate sides → how Eulen answers (three behaviors a visitor can check) → languages (the same exchange in English and in Arabic, three facts) → plans with live prices → your work stays yours (four commitments) → institutions (one band) → questions → closing.
- **Product** (03): page head → seven chapters (Chat; Library and Reader; Writer; Flashcards and quizzes; Study groups; Tasks; Dashboard and memory), each its name, the plans that include it from the backend's matrix, a lead, a demonstration and two to four specifics → also in Eulen → closing. Only what a student can use in the app today is described (P6).
- **Pricing** (04, 05): page head → billing period (order and default from `default_interval`; in the address) → the four plans in the backend's order, each with its amount, "about {daily} a day", its action right under the price, and what it adds over the plan before → the payment line, the activation key, institutions → the comparison (a table with groups and a header row that stays in view; a list per row when narrow) → questions about paying → closing.
- **Institutions** (06): page head with Contact as its primary action → what a seat is, with each plan's yearly price → four steps from agreement to use → for your students (languages, accessibility, privacy) → questions → contact.
- **About** (07): why Eulen exists, in one reading column → six principles → who makes Eulen → how to reach us → closing.
- **Privacy and security** (08): page head → six answers in short → the same in full, with contents → the legal texts. No sales action.
- **Legal pages** (08): title and effective date → contents → numbered sections, each with an address.
- **Not found** (09): one sentence and the way on, with the full header and footer.

**Where text sits beside a demonstration**: the text is at the start side and the demonstration at the end side, mirrored in Arabic, except in Home's moments, whose rows alternate (the founders' instruction, 2026-12-19): the first moment's text at the start side, the second's at the end side, and so on, through logical start and end so the zig-zag mirrors in Arabic. In every row the heading and text come first in the document, so reading and focus order stay the same whichever side they are drawn on; narrow widths stack every row the same way, text then demonstration.

**Removed on 2026-12-19, after reevaluation** (the founders asked for each to be reconsidered, seeing no clear need to publish it):

- **Pricing's "how limits work"** (a diagram of the two rolling windows with their lengths, and three points: two windows resetting on their own, told before a limit is reached, at a limit wait or add credits). Nothing a buyer needs to tell the plans apart goes with it: the cards keep what each plan adds, and the comparison keeps the allowance rows as multiples of Plus's (`22-plans-brief.md` P3, §5.1), the same rows and words the app's own comparison uses. How the windows behave is shown in the app where it matters: Plan and usage's meters show both windows (`22-plans-brief.md` §4.2), and the composer's block states the reset time and the one remedy (`22-plans-brief.md` §3, "Calm at the block"). The binding terms belong in the Terms. No field of `GET /v1/plans` loses its last reader (§6). Q4 changes with it.
- **Institutions' "what an admin sees, and never sees"**. Since the founders' decision of 2026-12-19 the app no longer says it at activation, on `/activate` or on Plan and usage (`36-institution.md` I7; removed on the branch `fix/remove-key-privacy-notice`). The privacy policy and Privacy and security state it, and an institution hears it in conversation. The four steps keep "the admin follows activations and use"; Home's band and Privacy and security still say in one line that an institution sees use and never content (Q13).

**Arabic** (02, last row): the same structure, mirrored through logical start and end, never redrawn. Demonstrations are written in Arabic, not the English ones flipped (the study, §5, shows what flipping does). Plan names stay in Latin script, isolated (P8); amounts and dates use the locale's digits (`FRONTEND_TECH_STACK.md` §5.4).

## 6. Prices and plan differences come from the backend

Every price, period, plan difference, limit and deep research allowance comes from `GET /v1/plans` when the page loads. The same function builds `/v1/capabilities` for the app, so the site cannot describe a plan differently from the app. The pre-rendered pages hold structure only. Four places use it:

| Place | What it reads |
|---|---|
| Home, plans | `plans` for `default_interval` |
| Pricing | all of it: `plans`, `default_interval`, `tiers`, `tier_limits`, `deep_research_runs_per_5d`, `reasoning` |
| Product, "included in" | `tiers` |
| Institutions, seats | `plans` for the yearly period |

The header's Product panel reads nothing: it is pre-rendered whole. Removing Pricing's limits section (§5) leaves every field with a reader: `tier_limits` still gives the comparison's allowance rows, as multiples of Plus's; the site shows no window lengths.

The comparison follows the app's rules (`22-plans-brief.md` §5.1): a row appears only where plans differ or a student would look for it; a value the site has no words for leaves its row out for every plan; no row describes a part not yet in the app.

## 7. States

Pages without backend data, and the header's Product panel, are pre-rendered whole: they have no loading, empty or error state. Every page has these:

| State | What changes |
|---|---|
| Largest text size | text wraps and parts stack; nothing is cut or overlaps; no sideways scroll at 320 px |
| Right to left | mirrored as in §5 |
| Long content | headings and labels wrap; nothing is truncated without its full text available |

Wherever `GET /v1/plans` is read (sheet 05):

| State | Trigger | What the visitor sees | What they can do |
|---|---|---|---|
| Loading | the request in flight | the pre-rendered structure, with placeholders where values go, sized like what replaces them; the period control inert | read everything else; Start free |
| Failed | `503 billing_unavailable`, a network error or an unreadable answer | one message where the plans would be; never old or guessed prices | Try again, Start free |
| Nothing priced | `plans` empty | names and what each plan includes, without prices or Choose | Start free |
| A period missing | a plan not priced for the chosen period | that card says so and offers the other period, without Choose | switch period |
| Offline | no connection | as Failed, said as a connection problem; tries again by itself once back online | Try again |
| No scripting | scripts not running | names and placeholders, and a line that prices need scripting | Start free |
| Ready | the answer read | prices and differences | Choose, Start free |

Each change of state is announced once to screen readers, never by color alone. Home, Product and Institutions use the same states in compact form (sheet 05).

## 8. Layers, modality, disclosure

| Element | Layer | On every page |
|---|---|---|
| Header | navigation | yes |
| Product's panel (wide) | a non-modal panel over the content, under the bar | yes, at wide widths |
| Menu (narrow) | a modal sheet over the content | yes, at narrow widths |
| Page content | content | — |
| Footer | navigation | yes |

**Product's panel** is a disclosure, not an ARIA menu: Product is a `button` with `aria-expanded` and `aria-controls`, and the panel is a named group of ordinary links, so screen readers and keys treat them as links. It opens on click, Enter or Space, and for a fine pointer only on hover after a short intent delay, so a pointer crossing the bar opens nothing; touch opens it on tap alone. Escape closes it and returns focus to Product. It follows Product in the document, so Tab goes from Product into the panel and on to Pricing. It closes when focus leaves it, when the pointer leaves the bar and the panel (after a short grace delay), on a click outside, and when a link in it is chosen. One panel is open at a time. It is non-modal: nothing is trapped, nothing dims, the page stays live. Nothing in it is reachable by hover alone, and every destination is also on the page it names and in the footer.

**The one modal surface**, the narrow Menu: it opens because the bar has no room for the destinations. Close, Escape, or choosing a destination closes it. Focus stays inside while it is open and returns to Menu when it closes. It needs no address of its own. Inside it, Product is a disclosure, closed at first: the menu's second level and its last, so the panel's groups are headed lists, never disclosures of their own.

**Hidden at first**: Product's panel (wide) and its disclosure in the narrow Menu; every question's answer (disclosure rows); Product's "On this page" and the legal texts' contents at narrow widths (one row each). Nothing else is hidden, and no function exists at one width only.

**Accessibility in the structure** (`CLAUDE.md` §4.4): landmarks on every page (`header`, a named `nav`, `main`, `footer`); one `h1` per page, then `h2` per section, in order; a skip link first; focus order equal to reading order at every width and in both directions; focus moved to the new page's `h1` after an in-site page change; a header that stays in view never covering the focused element; targets of at least 44 × 44 px; no sideways scroll at 320 px or at 200% text; disclosure rows as native disclosure; the comparison as a real table (row and column headers) and, when narrow, as lists; price states announced once, politely; moving demonstrations pausable, still under reduced motion, captioned where spoken; form fields labelled, errors beside their field and summarized. Nothing is built yet, so nothing is tested: the nine areas' evidence (`10-a11y.md`) comes with the build.

## 9. Decisions for the founders

| # | Question | Options | Recommendation |
|---|---|---|---|
| Q1 | **Which plan is emphasized**, on the site and in the app | **Decided by the founders, 2026-12-19: Plus**, as `22-plans-brief.md` P1 and the app. Plus and Pro have the same features (the backend's entitlement matrix); Pro gives about 2.3× the usage room and two Deep Research runs per 5 days for about twice the price. Plus is the plan most students can choose; Pro is shown as the upgrade for heavy use. `EULEN_UX_BLUEPRINT.md` §10.1 (which said Pro) and two backend docstrings (which said "three tiers") are corrected to match on the backend's branch `docs/plus-highlighted` | decided |
| Q2 | **How Idle's price is said**: `plans` has no entry for Idle | **Decided 2026-12-20: (a)** (§9.1). (a) in words ("free"), no amount. (b) an amount of zero, which no backend value states | (a) |
| Q3 | **Who speaks** on the site: the company, or Eulen in its own first person (`EULEN_VOICE.md` §3) | **Decided 2026-12-20: (b)** (§9.1). (a) the company. (b) Eulen. (c) the company in the page's frame, Eulen in its demonstrations | decided with the design direction and copy |
| Q4 | **Extra credits' price** on the site: `/v1/plans` does not publish it. **Changed 2026-12-19**: with Pricing's limits section removed (§5), credits are mentioned on the site at most in an answer under Questions | **Decided 2026-12-21: (a)** (§9.1). (a) describe credits without a price; the app shows it when it is offered. (b) publish a price from the backend (a backend change) | (a) |
| Q5 | **Seat volume terms**: the blueprint's percentages are prices, and no backend publishes them | **Decided 2026-12-21: (a)** (§9.1). (a) given in conversation; the page says so. (b) published by the backend | (a) at launch |
| Q6 | **Institutions' contact** | **Decided 2026-12-21: (a)** (§9.1), with `institutions@eulen.ai`. (a) the one support address the founders chose for admins (I22), shown on the page. (b) a form, which needs a new backend endpoint and abuse protection | (a) at launch; (b) if requests need sorting |
| Q7 | **A first visit's language** | **Decided 2026-12-20: by where the visitor is** (§9.1). (a) no automatic choice; the switch is always in view. (b) follow the browser's language | (a) |
| Q8 | **The site's language into the app**: the app chooses its own language today | **Decided 2026-12-20: (a)** (§9.1). (a) carry it into sign-up (an app change). (b) leave it to the app | (a), as a later change |
| Q9 | **Social proof**: no testimonials exist | **Decided 2026-12-20: none** (§9.1). (a) none at launch; a section when real, attributable words exist. (b) none ever | (a) |
| Q10 | **Updates or a blog** | (a) not at launch. (b) at launch, with someone to keep it current | (a) |
| Q11 | **Refunds, currency and tax, and which language's legal text governs** | **Refunds and currency decided 2026-12-21** (§9.1); tax open (`50-site-pricing.md` §6); which language's legal text governs: the founders and counsel | — |
| Q12 | **A chosen plan through an email sign-up**: the confirmation link opens the app without the `/plans` address the student chose | **Decided 2026-12-20: (a)** (§9.1). (a) carry `next` through the confirmation (an app change). (b) leave it: after confirming, Plans is in the account menu | (a), as a later change |
| Q13 | **What an institution sees, said elsewhere on the site** (added 2026-12-19): Home's band "Your work stays yours" and Privacy and security's short answers each say, in one line, that an institution sees use and never content | (a) keep both lines: a promise to students, not a selling point, and the privacy policy must state it anyway. (b) remove them too, as Institutions' section was | (a) |
| Q14 | **The featured place in Product's panel** (added 2026-12-19) | (a) a still of Home's demonstration. (b) plans at a glance, which makes the header a reader of `GET /v1/plans` on every page, with its states inside a menu | (a) |

### 9.1 Decided by the founders on 2026-12-20 and 2026-12-21

| # | Decision | Where it is built |
|---|---|---|
| Q2 | **(a)** Idle's price is said in words: "Free" ("مجانية"), with no amount | Home's plans (`site/src/components/home/Sections.tsx`, words in `preview/home-words.ts`) |
| Q3 | **(b)** Eulen speaks across the site, in its own first person ("I", the visitor "you"; `EULEN_VOICE.md` §1, §5). The product's and the pages' names stay "Eulen", as do the speaker's label and the description of a demonstration ("Eulen answers:"). A visitor's own question may still name Eulen | every working-copy line re-voiced (`preview/home-words.ts`, `moments-words.ts`, Product's panel in `header-words.ts`) |
| Q7 | A first visit's language follows where the visitor is: Arabic for the Middle East, English elsewhere, from the browser's own settings (its time zone, or the region of its first preferred language), at the front door `/` only, once per browser | `site/src/first-visit.ts`, run in every page's head (`routes/__root.tsx`) |
| Q8 | **(a)** The site's language is carried into the app: every link into it has `?lang=`, which the app takes as the device's choice before its first paint, so sign-up, its emails and the app open in it | `site/src/app-links.ts`; the app's `src/lib/i18n/preference.ts` (`addressLocale`) and `index.html`'s boot script |
| Q9 | No social proof on the site | nothing to build; no section is planned for it |
| Q5 | **(a)**, 2026-12-21: no percentages on the site. Institutions says seats start at 50 and cost less per seat the more are taken, and that the terms for an institution's numbers are given when it writes. The backend's schedule (§19.6) is capped per plan by a cost ceiling, so a published percentage could be untrue | `site/src/preview/institutions-words.ts` (`49-site-institutions.md`) |
| Q6 | **(a)**, 2026-12-21: no form. One address, `institutions@eulen.ai`, which the founders also made the app's address for administrators (`36-institution.md` I22) | Institutions' "Write to us"; About's contact rows; the app's `src/features/support/SupportLink.tsx` |
| Q4 | **(a)**, 2026-12-21: extra credits in one answer on Pricing, without a price; the app shows it at the block, before the student pays | `site/src/preview/pricing-words.ts` (`50-site-pricing.md`) |
| Q11 | 2026-12-21, in part: **refunds** as the backend's rule (a cancelled plan runs to its period's end, isn't charged again, nothing refunded); **currency** US dollars. **Tax** is left unsaid: checkout doesn't calculate it. Which language's legal text governs is still the founders' and counsel's | Pricing's questions (`50-site-pricing.md` §1) |
| Q12 | **(a)** A plan chosen on the site survives an email sign-up: the app keeps the plans address in the browser until the confirmation link is opened there, for a day, and goes on to it once the link has worked | `planSignUp` in `site/src/app-links.ts`; `rememberSignUpReturn`, `takeSignUpReturn` in `src/lib/auth/redirect.ts` |

**The Middle East** (Q7) is its Arab states, Egypt among them, as the founders confirmed on 2026-12-20 (`MIDDLE_EAST_REGIONS`, `MIDDLE_EAST_TIME_ZONES`): Iran, Turkey, Israel and Cyprus, where Arabic is not the language, open in English. Any other address, `/ar` included, is never moved, and neither is a visitor who has been to the site before. The language switch is always in view.

**Q12 on another device.** `eulen-backend` builds the confirmation link with no return address, by design (`account_email.verification_link`: a link built from a request value would let a caller choose where a one-time value lands). So a link opened on another device than the sign-up's lands on the home page, as before. The founders decided on 2026-12-20 not to carry it across devices: no backend change is planned for it.

**Not required, ever, for the site** (the founders' decision): testing with a screen reader, on a real phone, or of motion's frame times on a low-end device. Where the site's documents list these as not verified, they are not owed. The site's accessibility is still held to `CLAUDE.md` §4.4 by everything automated: semantics by role and name in unit tests, a WCAG 2.2 AA scan (axe) of each page in the site's end-to-end tests, keyboard runs, reduced motion, forced colors and large text. `CLAUDE.md` §4.4 records these as the site's testing exceptions; the app keeps every check.

**Deferred, by the founders' instruction of the same day:**
- moving Home's content out of the review page into the site's own content and drawing it at `/` and `/ar`;
- the hero's heading, sentence and button labels;
- a draft of all of Home's remaining copy, for the founders' review, in Eulen's voice (Q3).

Decided with the design direction, not here: how the panel looks and moves (decided 2026-12-20 in `44-site-header.md`, with whether the header stays on scroll and Start free's weight in it); whether demonstrations are stills or steps; the brand's and Eulen's character's presence beyond the hero's background and the footer (`39-site-hero-and-footer.md`); imagery; social links in the footer; whether the plain privacy page names the companies that process data, which the policy must name.

## 10. What building it will need

- A route per page under `site/src/routes/{-$locale}/`, each pre-rendered in both languages, linking to its counterpart and naming it in `hreflang`.
- A client for `GET /v1/plans` in the site, with the states of §7, applying the comparison's rules (§6) as the app does.
- A Not-found page in each language, served with the 404: `site/server/Caddyfile` answers errors with a bare status line today.
- Q6 (b), Q8 (a) or Q12 (a), if chosen, as their own changes.
- The site's own design direction, approved by the founders: `39-site-hero-and-footer.md` begins it with the hero's background and the footer. The app's direction does not bind it (Design freedom, above).
- Product's panel and the narrow Menu's Product disclosure, with the behavior of §8.

## 11. The wireframes

`site-wireframes/png/` holds the sheets as images. `site-wireframes/source/` holds the same sheets as HTML pages drawn with one stylesheet (`wireframe.css`) and one script (`wireframe.js`): open a sheet in a browser to read or zoom it, and edit it there. Each page is written once and drawn at 1440 px and at 390 px (and, for Home and Product's panel, in Arabic).

| Sheet | Shows |
|---|---|
| 00 | the site map, the key to the drawings, where the site hands over to the app, where prices come from, every page at a glance |
| 01 | shared parts: skip link, header, Product's panel (wide, and wide in Arabic), narrow menu (closed, and with Product opened), language switch, closing band, footer with its signature band |
| 02 | Home, wide and narrow, and wide in Arabic; its moments alternating |
| 03 | Product |
| 04 | Pricing, without the limits section |
| 05 | Pricing's states |
| 06 | Institutions, without the admin section |
| 07 | About |
| 08 | Privacy and security, and the legal pages |
| 09 | Not found |
