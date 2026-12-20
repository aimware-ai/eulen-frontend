import type { SiteLocale } from "./locales";

/** Where the app lives (FRONTEND_TECH_STACK.md §8.3): the site hands every way in over to it. */
export const APP_ORIGIN = "https://app.eulen.ai";

/** A billing period as the app's plans address names it (`/plans?interval=`). */
export type PlanInterval = "year" | "month";

/**
 * A link into the app's sign-in or sign-up, in the language the visitor is reading the site in: the app
 * opens in it and keeps it as the device's choice (`?lang=`, src/lib/i18n/preference.ts; 38-site-structure.md
 * Q8). `next` is a path in the app to go on to once signed in or signed up.
 */
export function appLink(path: "/sign-in" | "/sign-up", locale: SiteLocale, next?: string): string {
  const query = new URLSearchParams({ lang: locale });
  if (next !== undefined) query.set("next", next);
  return `${APP_ORIGIN}${path}?${query.toString()}`;
}

/**
 * Sign-up for a paid plan, going on to the app's plans in the period chosen (38-site-structure.md §4,
 * Q12): straight there after a provider's sign-in, and after the confirmation link of an email sign-up
 * opened in the same browser (src/lib/auth/redirect.ts, `rememberSignUpReturn`).
 */
export function planSignUp(locale: SiteLocale, interval: PlanInterval): string {
  return appLink("/sign-up", locale, `/plans?interval=${interval}`);
}
