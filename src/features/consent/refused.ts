import type { ApiError } from "../../lib/api/errors";

/**
 * The backend refuses everything that creates or changes work until the account has accepted the texts in
 * force (`consent_required`; eulen-backend `eulen/accounts/consent.py`). It can say so to any request, in
 * the middle of a visit when a new version comes into force, so whoever shows the step (`ConsentGate`)
 * listens here rather than each caller knowing of it.
 */
const listeners = new Set<() => void>();

/** Given every refusal (`createApiClient`'s `onRefused`); passes on the ones about consent. */
export function tellConsentRefused(error: ApiError): void {
  if (error.code !== "consent_required") return;
  for (const listener of listeners) listener();
}

export function onConsentRefused(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
