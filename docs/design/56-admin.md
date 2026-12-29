# The admin: accounts, institutions, announcements

status: approved by the founders on 2026-12-29, on the first previewable build. They asked for the design and the build in one step, so this brief records the direction instead of preceding it (`CLAUDE.md` §4.1)
inputs: the founders' plan and access rules of 2026-12-29; `eulen-backend` `eulen/console/` and the operator modules behind it; `02-direction.md`; `17-character.md`; `32-sound.md`
unknowns: none
grounding: WCAG 1.4.1, WCAG 1.4.10, WCAG 2.1.1, WCAG 2.4.3, WCAG 2.5.8, WCAG 3.3.1, WCAG 4.1.3

## 1. What it is for

Eulen's own staff run Eulen here, at `admin.eulen.ai`: find an account and act on it, open an institution and look after its seats, tell everyone something. Three screens and no more. It is its own package (`admin/`) with its own server, session and staff list, apart from the student's app and from Aimware's admin. It takes the app's shared components and tokens and nothing of its data.

**The idea: the perch.** Each page's work happens on one line, and Eulen stands on it. What is true is written as a sentence. What someone does is written as a sentence too, and ends in "because".

**Refused:** tables of numbers, cards, tiles, status badges, a dialog for each act, charts that decorate.

## 2. The shell and the door

The workspace the student's app has: its rail, bar, account and appearance switch. The rail holds the three places, with no New chat and no conversations.

Signed out, every address is the door: Eulen on its line and one button, to Google. A refused account, a failed answer and an ended session each say so in their own words. Someone let in lands on Accounts.

## 3. The perch

One Eulen to a page, feet on the line. Its state follows what is happening: waiting while an act is written, working while it is sent, pleased or failed when the answer comes, asleep where the account is shut or the institution has lapsed. The words beside it always say the same. Between pages it flies from one perch to the next in `motion.outcome`; with reduced motion it is simply there.

## 4. Truths, acts and the record

- **A truth** is a line saying how something stands, with the acts that change it at its end.
- **An act** opens in place under what it changes, never in a dialog. Its joining words ("lasting", "until", "because") run down the start and its fields stand beside them. The reason is required and is kept. A field that cannot be right is marked and takes the keyboard before anything is sent. A refusal shows in the act, with everything written still there. Cancelling returns the keyboard to the button that opened it; finishing moves it to the sentence that changed, in view, and what was done is announced.
- **The record**, "What happened", is the same on every page: dated sentences, each with the reason it was given.

## 5. Accounts

**Finding.** One line to write an email address on. One account found opens at once; several under the same address are listed with when each was opened or deleted.

**The plan line.** Four rungs, Idle to Max. The line walks through every plan the account has had, up to today, where Eulen stands. What lies ahead is dashed. Each past stretch can be pressed, or walked with the arrow keys, to read it. Time is drawn to be read, not to scale: a short stretch still gets 44 px.

Where a free plan may be given, the rungs ahead of today are the choice, and the plan being written is drawn there in Royal Blue before it is sent. Where it may not, the page says why and offers what there is: stopping a card's renewal, or going to the institution that pays. The API holds every rule; the page only shows them.

Under it: whether they can use Eulen (suspend, close, let back in; what they are told is written in both languages, and an email about it that may not have gone out can be sent again), what is left of their use, and their picture.

## 6. Institutions

**The hall.** Each institution is a hall of seats in curved rows: filled where someone sits, a ring where nobody does yet. Above the number of marks that can be told apart, each mark stands for several seats and the page says how many. Seats being written appear in Royal Blue as they are typed. The count is always written out beside the drawing.

**Opening one** is a single sentence: for whom, with how many seats, until when, at what discount, because. The discount is the price list's own; one agreed above it can be written only where the API allows it.

**Keys** are shown once, because Eulen keeps only what recognises them. Until they are copied or saved, leaving asks first, and so do signing out and a session that ends. If the answer carrying them is lost, the page says so and leads to new ones: for a new institution all of them, for added seats those seats' alone, so keys already given out keep working. Replacing unused keys can always be kept to the seats of one entry in the record, whichever list was lost and whenever.

**Nothing is sold twice.** Sending either again after a lost answer is safe. An institution's id is chosen once, when the page to open it is, and the API opens one under it. Added seats are sent as the total they make, counted from the pool as it was when the act was opened. Where the pool turns out to hold that many already, the record says whose addition it was, and the page says either that the seats are there without their keys or that nothing was added.

## 7. Announcements

A spread of two facing pages, English and Arabic, with Eulen at the fold. The words are written at the size and in the direction they are read. Both titles are required; a description is written in both languages or in neither. What is showing now is drawn with the app's own `Announcement`, in both languages, and can be taken down.

## 8. Language, sound and what the system gained

- **English only**, by the founders' choice: the staff read it, and no student does. Words students receive are written in both languages. Styles are logical throughout, so Arabic can follow.
- **Sound** is the app's own cues: a find `ready`, a plan or a stretch `select`, an act done `success`, an act that takes something away `close`, a refusal `error`.
- **One new token:** `--motion-line` (700 ms), the time the plan line takes to draw itself once.
- **`Rail`** takes New chat and the conversations as optional parts.

## 9. How it is served and tested

- **Its own image** (`admin/Dockerfile`) and its own Railway service at `admin.eulen.ai` (`FRONTEND_TECH_STACK.md` §8.3). Caddy serves the built pages and passes `/api` to the console over Railway's private network (`CONSOLE_URL`), so the browser talks to one origin and the console has no public address. The staff list, the session and every rule live in the console and the API; nothing in these pages is a secret or a decision.
- **No answer is not a refusal.** When a change gets no answer (the network, or the web server's own `502`), the page says it may or may not have happened, reads itself again, and never sends it twice by itself. A rejected form, and a console the API turns away, changed nothing, and the page says that instead.
- **The keyboard's start.** Another page's heading takes the keyboard, at once or as soon as the page has loaded, unless the page starts at a field.
- **Tested** against the production image in Chromium, Firefox and WebKit (`e2e/admin`: every screen under the enforced policy, axe in light, dark and more contrast, 320 px and large text, the acts by keyboard, refusals and lost answers, a session ending, no console), and against the real console and API (`e2e/backend/admin.spec.ts`). Google's own page is the one part no test goes through.
