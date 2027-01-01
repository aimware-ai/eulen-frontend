# The security check for the iOS app

`/security-check` (`src/features/auth/SecurityCheckScreen.tsx`). Founder instruction, 2027-01-02.

The sign-in server needs a security check's token for email sign-up, email sign-in, a password reset and resending a confirmation, and the backend may ask for one before it opens an account (`captcha_required`). The check exists only for web pages, so the iOS app opens this page in a `WKWebView` and is handed the token.

## The contract

1. Register a script message handler named `eulenSecurityCheck`, then load `https://app.eulen.ai/security-check?lang=en` or `?lang=ar`. The page follows the web view's light or dark appearance.
2. The page runs the check at once and posts messages:

| Message | Meaning | What the app does |
|---|---|---|
| `{type: "interaction"}` | The check needs the person | Show the web view, if it was kept hidden |
| `{type: "token", token}` | Passed | Use the token once, within five minutes, and close the web view |
| `{type: "unavailable"}` | The check could not load or run | Show the web view: it says so and offers Try again. Or offer that in the app |

3. Each load gives one answer, `token` or `unavailable`, and the check is then taken off the page. For another token, load it again.

Usually the check passes unseen, so the app can keep the web view out of sight, but in the window, until `interaction` or `unavailable`. That it passes while out of sight has not been tried on a device: try it first, and show the web view from the start if it does not.

## Decisions

- **The token goes only to the app that opened the page**, through the channel that app registered. It is never put in the address, stored or logged, and the page cannot be framed (`frame-ancestors 'none'`).
- **In a browser no check runs.** The page says it belongs to the iOS app and links to Eulen.
- **No language control and no way out of its own.** The app names the language and owns the sheet around the page.
- **No limit on the person's time.** A check that never answers is given up after 30 seconds, but once it asks the person something it waits for them. This holds on the sign-in forms too.
- It is the sign-in forms' own check (`useCaptcha`), panel and words, with no new visual value.

## Accessibility

One `h1`; each step is announced in a status, a failure in an alert; Try again is a full-size button. axe (WCAG 2.2 AA) runs on the asking and failed steps and the browser notice in both languages, light, dark and with more contrast, and on the passed step in both languages (`e2e/app/security-check.spec.ts`, `a11y.spec.ts`). The page holds at 200% text and 320 px. VoiceOver has not been tried.
