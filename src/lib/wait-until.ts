/** The longest delay one timer holds: past it, a browser fires the timer at once. */
const LONGEST_TIMER_MS = 2 ** 31 - 1;

/**
 * Runs `then` at `moment`, or right away if it has passed, however far off it is (a limit can lift a
 * month from now). Returns a function that stops waiting.
 */
export function waitUntil(moment: Date, then: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    const left = moment.getTime() - Date.now();
    timer =
      left > LONGEST_TIMER_MS
        ? setTimeout(wait, LONGEST_TIMER_MS)
        : setTimeout(then, Math.max(0, left));
  };
  wait();
  return () => clearTimeout(timer);
}
