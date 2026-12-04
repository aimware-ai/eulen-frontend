import { redirect } from "@tanstack/react-router";
import { type Auth, safeReturnPath } from "../lib/auth";

/**
 * A route's `?next=`: a path inside the app to return to after signing in, or nothing. The key is
 * always written, so a rejected value replaces the one in the address rather than passing through
 * beside it (the router keeps search parameters a route does not name).
 */
export function validateNext(search: Record<string, unknown>): { next?: string | undefined } {
  return { next: safeReturnPath(search["next"]) ?? undefined };
}

/**
 * The guard of the steps for someone signed out (sign-in, sign-up, forgot password): a student who is
 * signed in, here or in another tab, goes on to where they were headed, or home. The address is checked
 * again here, so nothing but a path inside the app is ever followed.
 */
export async function leaveIfSignedIn(auth: Auth, next: unknown): Promise<void> {
  await auth.ready();
  if (auth.session.getState().status === "signed_in") {
    // TanStack Router's redirects are thrown by design.
    // oxlint-disable-next-line typescript/only-throw-error
    throw redirect({ href: safeReturnPath(next) ?? "/", replace: true });
  }
}
