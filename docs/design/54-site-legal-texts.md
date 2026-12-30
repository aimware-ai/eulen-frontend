# The marketing site's legal texts: the Privacy Policy and the Terms

status: built 2026-12-25; approved by the founders 2026-12-26; served at `/privacy`, `/terms`, and the same under `/ar`. **The site is not to be deployed before §6 is met and counsel has read both texts.** Being in `main` publishes nothing
inputs: `38-site-structure.md` §5; `53-site-privacy-and-security.md` (decisions, law, checked facts); `50-site-pricing.md` (published answers); `36-institution.md`; `eulen-backend` at `30f3bad`; the laws in §5
unknowns: the points in §7
grounding: WCAG 1.4.1, WCAG 1.4.10, WCAG 2.4.1, WCAG 2.4.3, WCAG 2.4.7, WCAG 2.5.8

## 1. What was already decided

Followed exactly; not reopened here.

- `53-site-privacy-and-security.md` F1 to F8: the controller and its registered details; no officer or register claimed; `privacy@eulen.ai`; 18 and over; erasure on request; one recorded step at sign-up; nothing said about training models; Arabic prevails.
- The founders' two standing instructions on legal copy (2026-12-25), and the two exceptions to `CLAUDE.md` §6 they make: **Jordan's laws are named**, and **the kinds of company that handle data are described while none is named** (`53` §2). Both apply to these two texts.
- Money (2026-12-21): a cancelled plan runs to its period's end and isn't refunded; US dollars; tax left unsaid. The backend's rule on deleting an account with a paid plan (founder, 2026-10-22) matches.

## 2. The founders' decisions on the Terms (2026-12-26)

Asked on 2026-12-25, answered on 2026-12-26. The Terms follow each as given.

| # | Point | Decision | Terms |
|---|---|---|---|
| T1 | The most Eulen owes for a loss | The user's payments in the preceding 12 months. **For a free user, zero** | 16.4 |
| T2 | Where disputes are decided | The competent courts in Amman have primary jurisdiction, without limiting a claim before any other court the applicable law permits | 18.3 |
| T3 | Notice of price increases and material changes to the Terms or the service | At least 30 days, by email, with no exceptions | 7.1, 14.2, 15.3, 17.1 |
| T4 | A paid account Eulen closes | **The unused part is not refunded** | 15.4 |

Two refunds in the first draft, for a person who leaves because of a change to the service or the Terms, were not part of the question. They are removed under the founders' standing rule that a cancelled plan isn't refunded (§1), so 14.2 and 17.2 now offer cancelling only.

The refunds the law itself requires stay in 8.2, and the liabilities the law doesn't let anyone limit stay in 16.5: the founders' instruction is to respect every law in force, and a clause without them would be void in that part. The risk each decision carries is in §7 (P1).

## 3. The Privacy Policy

Fifteen sections, fifty clauses; `site/src/pages/privacy-policy-words.ts`. It says in the company's "we" what Privacy and security says in Eulen's "I", from the same checked facts (`53` §5). It is the text a person accepts, so it is shorter and more exact: each kind of data, each purpose with its ground, who receives data, processing outside the Kingdom with the statement on lower protection, periods, erasure, rights, complaints.

Most sections take their provisions from Privacy and security's own words, so the two pages can't cite the law differently. A change of fact has to be made in both pages' words.

## 4. The Terms

Nineteen sections, sixty clauses; `site/src/pages/terms-words.ts`. They lean Eulen's way as far as Jordanian law allows. A clause that claims more than the law allows is void (Consumer Protection Law, Article 21) or may be struck out as unfair (Article 22), and then protects nothing, so each protection stops where the law does.

| Protection | How far it goes | Why it stops there |
|---|---|---|
| No refunds (8) | None, for any reason, except where the law gives a right to one | Consumer Protection Law, Article 7(b): a defective service, or one not provided |
| Answers can be wrong (3.2, 16.1, 16.2) | Said plainly before the person relies on them; no promise of a result; no liability for relying without checking | Article 3 (full information) and Article 8 (misleading claims); Article 19 excludes harm the person caused |
| Liability (16) | Actual harm only; no lost profit; a cap, zero for free users | Civil Code, Articles 270, 358 and 363; Consumer Protection Law, Articles 21 and 22. Fraud, gross fault and harmful acts are left out of the limit |
| Changing the Terms (17) and prices (7) | Eulen may change both, with notice and a free way out | Article 22(b)(4): a one-sided right to amend is unfair |
| Closing an account (15) | For a serious or repeated breach, non-payment, or the law; at once when waiting would do harm; no refund beyond the law's own | Civil Code, Article 246: notice first. Article 7(b), through 8.2. Article 22(b)(4) |
| Disputes (18) | Jordan's law; Amman | Article 22(b)(7): the right to go to court stays |
| The person's work (4) | Permission enough to run Eulen, for the Privacy Policy's purposes | Copyright Law, Article 13: a transfer names each right, purpose, duration and place. Eulen takes a permission, not ownership |

What it states about the product was read in the code or in the founders' decisions: the renewal, a failed payment, credits taken back on a refund and held during a dispute, seats ending on the institution's paid date, a consented change to the student's own card, copies kept by study group members.

## 5. The law read for the Terms

Read on 2026-12-25, in Arabic. The laws behind the Privacy Policy are in `53` §4.

| Law | Read from |
|---|---|
| Consumer Protection Law No. 7 of 2017 | the Ministry of Industry, Trade and Supply's copy |
| Electronic Transactions Law No. 15 of 2015 | the regulator's copy |
| Copyright Protection Law No. 22 of 1992 | WIPO's copy |
| Civil Code No. 43 of 1976 | **a law office's copy, not an official one** |
| Civil Procedure Law No. 24 of 1988 | **a secondary page, not an official one** |

## 6. What must be true before publishing

`53` §6 applies to both texts. The Terms add:

| # | What | Why |
|---|---|---|
| L1 | **Built** (`eulen-backend` #237). **A way to suspend or close an account** for a breach, with the reason sent and a review by a person. Backend | 15.2 and 15.5 |
| L2 | **The notice is built** (`eulen-backend` #238); a new price at renewal only has to be checked before the first price change. **A way to email everyone** a notice 30 days before a change, and to move people to a new price only at their renewal. Backend and billing | 7.1, 14.2, 15.3 and 17.1 |
| L3 | **A way to refund a payment the law says must be returned**. It can be done by hand in the payment provider's dashboard | 8.2 |
| L4 | **Built** (§9). The version a person accepted stays readable: each published version is kept, with its date | 1.2, and `53` D1, which records the version |
| L5 | **Watched** (founders, 2026-12-27). Someone answers `support@eulen.ai` and `institutions@eulen.ai` | Both are named as ways to reach us |

## 7. Open points for the founders and counsel

| # | Point | Recommendation |
|---|---|---|
| P1 | Where the decisions of §2 are most open to challenge by a consumer: **no refund when Eulen closes an account that broke no rule, or stops altogether** (Consumer Protection Law, Articles 7(b) and 22), most of all early in a yearly plan; and **a limit of zero** for free users (Article 2 covers a service given without payment; Articles 21 and 22) | Counsel confirms how far each holds. If a court sets one aside, 19.2 keeps the rest in force |
| P2 | Whether bought credits ever expire. No rule was found in the backend, and the Terms say only that they end with the account | Say nothing until decided |
| P3 | The Civil Code and the Civil Procedure Law were read in unofficial copies | Counsel checks those articles in the Gazette's text |
| P4 | Withdrawing consent to processing outside the Kingdom means closing the account (Privacy Policy 6.3), because Eulen can't run without it | Counsel confirms the wording; `53` O2 asks for a way to withdraw in Settings |
| P5 | People who live outside Jordan have their own consumer and data laws, which these texts do not address by name. Terms 16.5 and 18.3 keep the rights that can't be given up | Decide with counsel before marketing beyond Jordan |
| P6 | Institutions' own agreement (Terms 10.4) is not written | A separate document |
| P7 | How the name Aimware Labs relates to the registered name (`53` D5) | Check against the registration certificate |

## 8. The page

One template for both: `site/src/components/legal/LegalText.tsx`, `legal.css`; placed on its address by `site/src/pages/LegalPages.tsx`.

- **The quietest page on the site**: no pen, no character, no closing band, no action. The person came to read or to find one clause.
- **Head**: the title, two lines, the version's day, and which language prevails.
- **Contents**: beside the text and marking the section being read; a closed row above it when narrow. Longer than a short window, the list scrolls in its own place and keeps the marked section in view (`contents/Contents.tsx`; Product and Privacy and security share it).
- **Every section and clause has a number and an address** (`/terms#ending`, `/terms#ending-4`), so support can point to one. A clause reached by its address is marked by its edge.
- **A reference to another section is written by its name, not its number**, so the number shown is always right.
- **"In the law"** closes a section that rests on a provision.

Section addresses are fixed once published. A clause's address follows its place in its section, so in a later version it can point to a different clause; L4 keeps the old version's.

## 9. Verification

Run on 2026-12-25, in Chromium, against the development server, on both texts in both languages.

| Check | Result |
|---|---|
| axe, WCAG 2.2 AA, at 1440 and 390 px, and at 320 px with text at 200% | no violations |
| Sideways scroll at the same sizes | none |
| Links to sections and clauses | all resolve; a clause lands clear of the header |
| Keyboard | every link reached in the page's order, each with a focus ring |
| Narrow contents | opens, goes to the section chosen, closes |
| A 640 px high window, at the last section, then back at the top | its line in the contents is in view; then the list is back at its start and marks nothing |
| Forced colors with reduced motion | draws, no errors |
| Words (`legal-words.test.ts`): the same clauses, references, laws and article numbers in both languages; links and sections exist; no company named in Arabic; each language's digits | 16 tests pass |
| The site's unit tests | 22 files, 162 tests pass |
| Type check, oxlint, stylelint, Prettier | clean |

An early scan reported every link as too small: for a moment after loading, the development server drops the page's styles. The scan now waits for them.

Not verified: nothing further in the browser: since 2026-12-26 the end-to-end suite covers both pages in Chromium, Firefox and WebKit, increased contrast was looked at, and an independent review read both texts in both languages and found no difference in meaning. Not owed for the site: a screen reader, a real phone, low-end frame times (`CLAUDE.md` §4.4). **No lawyer has read either text.**

## 9. Versions

Each version has its own address, `/terms/<day>` and `/privacy/<day>`, in both languages, from before it comes into force and for good. `/terms` and `/privacy` show the one in force, and say above the text which one is coming and which came before. A version's own page says how it stands to the one in force, and is kept out of search results.

`site/src/legal-days.ts` lists the versions and names the one in force. The words files hold the first version and no longer change. `site/src/pages/legal-versions.ts` holds what each later version replaces, sentence by sentence, in the Terms, the Privacy Policy and Privacy and security.

**Version of 2027-02-08** (founder decision, 2026-12-31): Eulen searches the web unless the person turns that off. Until then it does so only if they turn it on. The Terms promise 30 days' notice by email, so accounts are told by 8 January 2027 (`eulen-backend` `OPERATIONS.md`, "Telling every account about a change").

**On the day**, `DAY_IN_FORCE` moves here and `VERSION` moves in `eulen-backend`, `eulen/accounts/consent.py`, the site first: people are asked to accept the version the site shows. Nothing else changes on the site.
