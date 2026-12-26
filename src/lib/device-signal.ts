import { logger } from "./log/log";

/** How long a request waits for the signal before it goes without one. */
export const DEVICE_SIGNAL_LIMIT_MS = 3_000;

const log = logger("device-signal");

/**
 * What FingerprintJS reads by itself, but for two sources that write a page or a handler from a string,
 * which the content policy refuses and reports (§8.2). Its own `load` cannot leave them out, and now and
 * then tells its maker's server that it ran. These parts are outside its version promises, so the version
 * is exact.
 */
async function read(): Promise<string> {
  const { hashComponents, loadSources, prepareForSources, sources } =
    await import("@fingerprintjs/fingerprintjs");
  await prepareForSources();
  const refused = ["domBlockers", "fontPreferences"] as const;
  return hashComponents(await loadSources(sources, { cache: {}, debug: false }, refused)());
}

async function readInTime(): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("It took too long")), DEVICE_SIGNAL_LIMIT_MS);
  });
  try {
    return await Promise.race([read(), late]);
  } catch (error) {
    log.warn("The device signal could not be read: {error}", { error });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let reading: Promise<string | null> | undefined;

/**
 * What tells this browser on this device from others: a hash of what it shows every page (its fonts, its
 * screen, how it draws), worked out here once per page load by FingerprintJS and kept nowhere. The backend
 * keeps only a hash of it, and uses it only to count the accounts opened on one device in a day (`main.tsx`
 * says when it is sent; eulen-backend `security/abuse.py`). Two phones of one model, set up alike, can give
 * the same. `null` where it cannot be read: a student is never kept out for want of it.
 */
export function deviceSignal(): Promise<string | null> {
  reading ??= readInTime();
  return reading;
}
