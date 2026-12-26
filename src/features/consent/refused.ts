import type { ApiError } from "../../lib/api/errors";

/**
 * The backend refuses everything that creates or changes work until the account has accepted the texts in
 * force (`consent_required`; eulen-backend `eulen/accounts/consent.py`). It can say so to any request, in
 * the middle of a visit when a new version comes into force, so whoever shows the step (`ConsentGate`)
 * listens here rather than each caller knowing of it.
 *
 * - `refused`: something the person did was refused.
 * - `refused_automatic`: something the app sent on its own was (`RequestOptions.automatic`).
 * - `asked`: the person wants the step (Settings).
 */
export type ConsentCall = "refused" | "refused_automatic" | "asked";

const listeners = new Set<(call: ConsentCall) => void>();

function tell(call: ConsentCall): void {
  for (const listener of listeners) listener(call);
}

/** Given every refusal (`createApiClient`'s `onRefused`); passes on the ones about consent. */
export function tellConsentRefused(error: ApiError, automatic: boolean): void {
  if (error.code === "consent_required") tell(automatic ? "refused_automatic" : "refused");
}

/** Brings the step to someone who opened their work without agreeing. */
export function askForConsent(): void {
  tell("asked");
}

export function onConsentCall(listener: (call: ConsentCall) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
