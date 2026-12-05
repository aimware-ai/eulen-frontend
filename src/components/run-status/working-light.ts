import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

/**
 * The working light's rules (docs/design/09-motion.md §4.6, D8), kept in one place:
 * 1. one lap when the work starts, and one each time real progress arrives (never merely because a
 *    surface appeared with its work already running);
 * 2. at most one lap every 15 s on a surface: progress inside that gap updates the words only;
 * 3. never two laps on screen at once: a lap due while another surface's is running is skipped;
 * 4. no laps when motion is reduced: the still working edge and the words carry it.
 * A lap lasts `motion.working` (about 3 s), under WCAG 2.2.2's 5 s.
 */

/** The least time between two laps on one surface. */
export const LAP_GAP_MS = 15_000;
/** A lap's length when the token cannot be read (a test environment): `motion.working`. */
const LAP_FALLBACK_MS = 3_000;

/** Whether any surface's lap is running now. Module-wide: one page, one light at a time. */
let lapRunning = false;

/** Takes the page's one lap, or `null` when another surface holds it. */
export function claimLap(): (() => void) | null {
  if (lapRunning) return null;
  lapRunning = true;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lapRunning = false;
  };
}

/**
 * `motion.working` in milliseconds, as the stylesheet sets it. A built stylesheet may write it in
 * seconds ("3s" for "3000ms"), so the unit is read too.
 */
export function lapLength(element: Element | null): number {
  if (!element) return LAP_FALLBACK_MS;
  const raw = getComputedStyle(element).getPropertyValue("--motion-working").trim();
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value <= 0) return LAP_FALLBACK_MS;
  if (raw.endsWith("ms")) return value;
  return raw.endsWith("s") ? value * 1000 : LAP_FALLBACK_MS;
}

/**
 * Drives one surface's light. `working` is whether the work runs now; `progress` changes each time
 * real progress arrives (rounds completed, a stage finished). Returns the lap's number while a lap
 * runs (to key it, so each lap starts from the beginning), or `null` between laps.
 */
export function useWorkingLight(
  surface: RefObject<Element | null>,
  working: boolean,
  progress: string | number,
  reduced: boolean,
): number | null {
  const [lap, setLap] = useState<number | null>(null);
  const lastLap = useRef<number>(Number.NEGATIVE_INFINITY);
  const release = useRef<(() => void) | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const laps = useRef(0);

  const end = useCallback(() => {
    window.clearTimeout(timer.current);
    release.current?.();
    release.current = null;
    setLap(null);
  }, []);

  const tryLap = useCallback(() => {
    if (reduced) return;
    const now = performance.now();
    if (now - lastLap.current < LAP_GAP_MS) return;
    const claim = claimLap();
    if (!claim) return;
    release.current = claim;
    lastLap.current = now;
    laps.current += 1;
    setLap(laps.current);
    // Ended by time, not by `animationend`, which never fires where the light is not drawn (forced
    // colors) and would hold the page's one lap for good.
    timer.current = window.setTimeout(end, lapLength(surface.current));
  }, [reduced, end, surface]);

  // A lap when the work starts, and on each step of real progress while it runs. A surface that
  // appears with its work already running (a page opened again) has seen neither: it holds still.
  const seen = useRef<{ working: boolean; progress: string | number } | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = { working, progress };
    if (!working || before === null) return;
    if (!before.working || before.progress !== progress) tryLap();
  }, [working, progress, tryLap]);

  // Work that settles or motion that becomes reduced: the lap stops showing at once, frees the page's
  // one lap, and is cleared (on the next task), so motion turned back on never redraws a lap that no
  // longer holds the page's claim.
  useEffect(() => {
    if (working && !reduced) return;
    release.current?.();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(end, 0);
  }, [working, reduced, end]);
  // A surface that goes gives the lap back.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      release.current?.();
    },
    [],
  );

  return working && !reduced ? lap : null;
}
