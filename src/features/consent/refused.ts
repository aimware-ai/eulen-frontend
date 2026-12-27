import type { ApiError } from "../../lib/api/errors";

/**
 * The backend refuses everything that creates or changes work until the account has accepted the texts in
 * force (`consent_required`; eulen-backend `eulen/accounts/consent.py`). It can say so to any request, in
 * the middle of a visit when a new version comes into force, so whoever shows the step (`ConsentGate`)
 * listens here rather than each caller knowing of it.
 *
 * - `refused`: something the person did was refused.
 * - `refused_automatic`: something the app sent on its own was (`RequestOptions.automatic`).
 * - `shut_out`: Eulen has suspended or closed the account, which `AccountGate` shows.
 * - `asked`: the person wants the step (Settings).
 */
export type AccountCall = "refused" | "refused_automatic" | "shut_out" | "asked";

const listeners = new Set<(call: AccountCall) => void>();

function tell(call: AccountCall): void {
  for (const listener of listeners) listener(call);
}

/** Given every refusal (`createApiClient`'s `onRefused`); passes on the ones about the account itself. */
export function tellAccountRefused(error: ApiError, automatic: boolean): void {
  if (error.code === "consent_required") tell(automatic ? "refused_automatic" : "refused");
  if (error.code === "account_suspended" || error.code === "account_closed") tell("shut_out");
}

/** Brings the step to someone who opened their work without agreeing. */
export function askForConsent(): void {
  tell("asked");
}

export function onAccountCall(listener: (call: AccountCall) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
