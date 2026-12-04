# The local sign-in stack

A real, self-hosted sign-in stack for development and the whole-app tests (`e2e/app`): Postgres, the
GoTrue release `eulen-backend` deploys, a mail sink, and this repository's production image. How to run
it is in the repository's `README.md` ("Signing in locally").

- **GoTrue** is pinned by tag and digest to `eulen-backend`'s `vendors/supabase_auth/pins.py`, with that
  repository's settings (`config/auth.env.example`): email confirmation required, Turnstile required on
  sign-up, password sign-in, recovery and resend, PKCE, the `email_verified` access-token hook, Google and
  Facebook enabled (with placeholder clients, whose sign-in pages the tests stop at).
- **`sql/0001_auth_roles.sql` and `sql/0002_email_verified_hook.sql`** are copied unchanged from
  `eulen-backend` `vendors/supabase_auth/sql/` (commit `aff88958`), and applied in the order its entrypoint
  applies them (`sql/apply.sh`). When `eulen-backend` changes them, copy them again.
- **`keys.mjs`** makes a fresh ES256 signing key and admin secret on every start, into `.env.generated`
  (ignored by git): no signing key is ever committed. The tests use the admin secret to make confirmed
  accounts quickly (`e2e/app/stack.ts`).
- **The captcha** uses Cloudflare's documented test keys, which always pass. Never valid outside tests.
- **The web image** is built with monitoring on, against a DSN on a reserved name that resolves nowhere,
  so the leak test captures every payload Sentry would send.
