import { useState } from "react";

/**
 * One `Idempotency-Key` per distinct save (A §8.5): the same words or answers sent again reuse their
 * key, so a retry after a lost response is the same save; different ones (a part saved, then the whole)
 * get their own, so the backend never hands back the earlier save in place of the later one.
 */
export function useKeys(): (payload: unknown) => string {
  const [keys] = useState(() => new Map<string, string>());
  return (payload) => {
    const identity = JSON.stringify(payload);
    const known = keys.get(identity);
    if (known !== undefined) return known;
    const key = crypto.randomUUID();
    keys.set(identity, key);
    return key;
  };
}
