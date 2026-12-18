/**
 * What error monitoring may never carry (FRONTEND_TECH_STACK.md §3.16, §8.2 item 4): bearer tokens,
 * refresh tokens, auth-link one-time values, passwords, cookies and email addresses, by field name;
 * any JWT-shaped string, wherever it sits; and every address's query string and fragment, which is
 * where one-time values travel. The same denylist as the backend's Sentry scrubber
 * (`eulen-backend` `eulen/observability/sentry.py`), applied to every event, transaction and
 * breadcrumb before it leaves the browser.
 */

export const REDACTED = "[redacted]";

/** Field names whose values are dropped, matched case-insensitively anywhere in a field's name. */
const SENSITIVE_FIELD =
  /authorization|access_?token|refresh_?token|id_?token|token_?hash|^code$|code_?verifier|password|passwd|secret|api_?key|cookie|e-?mail|captcha/i;

/** Three base64url segments, the first beginning `eyJ`: a JWT, signed or not. */
const JWT = /eyJ[\w-]*\.[\w-]+\.[\w-]*/g;

/** An absolute URL or a path, with whatever query or fragment follows it. */
const URL_WITH_QUERY =
  /((?:https?:\/\/[^\s"'<>?#]+)|(?:^|(?<=[\s"'(]))\/[^\s"'<>?#]*)[?#][^\s"'<>]*/g;

/** `value` with its query string and fragment removed: `https://app.eulen.ai/verify?code=…` → `https://app.eulen.ai/verify`. */
export function withoutQuery(value: string): string {
  return value.replace(URL_WITH_QUERY, "$1");
}

/** `value` with every JWT-shaped string and every address's query string removed. */
export function scrubText(value: string): string {
  return withoutQuery(value.replace(JWT, REDACTED));
}

/**
 * Scrubs `target` in place, to any depth: sensitive fields are replaced, every string is scrubbed.
 * An object reached twice (a cycle) is scrubbed once.
 */
export function scrubInPlace(target: object, seen: WeakSet<object> = new WeakSet()): void {
  if (seen.has(target)) return;
  seen.add(target);
  if (Array.isArray(target)) {
    for (let index = 0; index < target.length; index += 1) {
      const item: unknown = target[index];
      if (typeof item === "string") target[index] = scrubText(item);
      else if (item !== null && typeof item === "object") scrubInPlace(item, seen);
    }
    return;
  }
  for (const [key, item] of Object.entries(target) as [string, unknown][]) {
    if (SENSITIVE_FIELD.test(key)) Reflect.set(target, key, REDACTED);
    else if (typeof item === "string") Reflect.set(target, key, scrubText(item));
    else if (item !== null && typeof item === "object") scrubInPlace(item, seen);
  }
}
