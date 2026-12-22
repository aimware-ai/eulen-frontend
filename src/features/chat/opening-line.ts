import { useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { isolate } from "../../lib/i18n/isolate";
import { useMe } from "../preferences/usePreferences";
import { clockZone, dayPartOf, greetingFor, namedGreeting, untilNextPart } from "./greeting";

/**
 * The new chat's opening line (20-chat.md §4.4): one of the lines for the time of day on the student's
 * clock (their account's time zone, else this device's), chosen as the new chat opens and kept while
 * it stays, so it never changes under them; if the page is still open when the next part of the day
 * begins, a line for that part takes its place.
 */
function useGreeting(timeZone: string | undefined) {
  const [greeting, setGreeting] = useState(() => {
    const now = new Date();
    return { part: dayPartOf(now, timeZone), line: greetingFor(now, timeZone) };
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Only a new part of the day changes the line: a clock set back, a timer that fires early or
    // late, or the account's zone arriving in the same part of the day leaves the line as it is.
    const check = () => {
      clearTimeout(timer);
      const now = new Date();
      const part = dayPartOf(now, timeZone);
      setGreeting((current) =>
        part === current.part ? current : { part, line: greetingFor(now, timeZone) },
      );
      const wait = untilNextPart(now, timeZone);
      if (wait === null) return;
      // A second past the edge, so the clock is surely in the next part when it is read.
      timer = setTimeout(check, wait + 1000);
    };
    // A device that slept holds its timers; coming back to the page reads the clock again at once.
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [timeZone]);
  return greeting.line;
}

/**
 * The opening line as the student reads it: a salutation names them where the account has a name
 * ("Good evening, Sara"); every other line, and every line for an account without a name, stays as
 * written (20-chat.md §4.4).
 */
export function useOpeningLine(): string {
  const intl = useIntl();
  const me = useMe().data;
  const line = useGreeting(clockZone(me?.timezone));
  const name = me?.display_name ?? null;
  const named = name === null ? null : namedGreeting(line);
  return name === null || named === null
    ? intl.formatMessage({ id: line })
    : intl.formatMessage({ id: named }, { name: isolate(name) });
}
