# Sign-in: design brief

- **Status:** written 2026-12-04 with the application spine, under the founders' instruction to deliver it complete; **approved by the founders on 2026-12-06** (`CLAUDE.md` §4.1: a new surface's direction is approved by the founders).
- **Within:** the accepted direction "Quiet Editorial" (`02-direction.md`), the approved identity (`04-type.md`, `06-color.md`, `16-brand.md`), the components as approved, and the information architecture of `03-ia-map.md`.

## Why, how, what

- **Why.** A student opens Eulen to get to their work. Signing in is the door, not a destination: it should take the fewest decisions, explain any refusal in their terms, and never leave them guessing whether something happened.
- **How.** One narrow column. The page's one heading says the step. Google and Facebook first, since they need no typing; then "or", then the email form; the step's one primary action last; the way to the other step (sign in or create an account) under it, quieter.
- **What.** Sign in, create an account, "Check your email", forgot password, choose a new password, the link and provider landings, not-found.

## Decisions

1. **No new visual identity.** Every value comes from the tokens; the mark is drawn inline in `--color-brand`, so it follows the page's appearance and forced colors (`src/components/brand`). The providers' own marks appear as each requires on its sign-in button, at 1.125 rem, decorative; the button's words name it.
2. **Words that stay true.** The sign-in server answers alike whether or not an address has an account, so "Check your email" and "If an account uses …" never claim more than happened, and no address can be probed. A refusal names what the server said, from its error code, never from its message text.
3. **The captcha is invisible unless needed** (Turnstile, interaction-only). It loads when the student first touches, clicks or types on the page, or when a submit asks for it, and a submit waits for it. If it cannot load, the form says so and how to recover. (Until 2026-12-05 it loaded once the page was idle; run in the page's first seconds, its script, challenge page and widget were most of the sign-in page's lab Total Blocking Time.)
4. **Fields are checked for presence only.** What makes a password strong enough is the server's rule; its refusal is shown as it gives it (`CLAUDE.md` §1.1).
5. **Addresses read left to right** in both languages: the email fields are `dir="ltr"`, and an address inside a sentence is isolated.
6. **One language control before sign-in:** the other language, named in itself, so someone who cannot read the current one still finds it.
7. **An activation key is optional at sign-up** (2026-12-10, `36-institution.md` §6.1): one closed "Have an activation key?" above the three ways, kept in this browser when any of them is pressed, and offered once the account exists. It never gates creating an account.
8. **No motion of its own.** The components' own motion and sound apply (`09-motion.md`, `15-sound.md`); the pages do not animate in.

## Accessibility

One `h1` per step; every field labelled, with errors read as its description and focus moved to the first missing field; refusals in an alert, confirmations in a status; the busy button keeps focus; 44 × 44 px targets; full keyboard path with "Skip to content"; forced colors give the notices an edge. Verified with axe (WCAG 2.2 AA) in both languages and all four appearances, in Chromium, Firefox and WebKit (`e2e/app/a11y.spec.ts`).

## States

The full inventory is `03-ia-map.md` §4.
