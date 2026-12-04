function nothing(): void {
  // Nothing scheduled yet, so nothing to cancel.
}

/** How long after load deferred work waits for a first screen that has not rendered, before it runs anyway. */
const FIRST_SCREEN_WAIT_MS = 5000;

let firstScreenRendered = false;
const awaitingFirstScreen = new Set<() => void>();

/**
 * Marks the first screen as rendered: the router calls it once its first matched routes are on screen
 * (`src/main.tsx`). Deferred work waits for it, because the page's `load` event comes before the route's
 * own code and fonts have arrived, and work started then would compete with the first screen.
 */
export function firstScreenShown(): void {
  if (firstScreenRendered) return;
  firstScreenRendered = true;
  for (const resume of awaitingFirstScreen) resume();
  awaitingFirstScreen.clear();
}

/**
 * Runs `task` once the page has loaded, its first screen has rendered, and the main thread is idle: for
 * work the first screen does not need (error monitoring, the captcha, the toast stack), which would
 * otherwise compete with it for the network and the main thread (FRONTEND_TECH_STACK.md §8.1 B: LCP and
 * Total Blocking Time). A first screen that never renders holds the task back 5 s after load at most.
 * Returns a function that cancels the task if it has not run yet.
 */
export function whenIdle(task: () => void): () => void {
  let cancelled = false;
  let cancelPending = nothing;
  const runWhenIdle = () => {
    cancelPending();
    if (cancelled) return;
    if (typeof window.requestIdleCallback === "function") {
      // An idle period comes soon after the first screen; the timeout bounds the wait on a page that never rests.
      const handle = window.requestIdleCallback(() => task(), { timeout: 4000 });
      cancelPending = () => window.cancelIdleCallback(handle);
    } else {
      // Safari has no requestIdleCallback: a moment after the first screen stands in for the first idle period.
      const handle = window.setTimeout(task, 500);
      cancelPending = () => window.clearTimeout(handle);
    }
  };
  const afterLoad = () => {
    if (cancelled) return;
    if (firstScreenRendered) {
      runWhenIdle();
      return;
    }
    awaitingFirstScreen.add(runWhenIdle);
    const cap = window.setTimeout(runWhenIdle, FIRST_SCREEN_WAIT_MS);
    cancelPending = () => {
      awaitingFirstScreen.delete(runWhenIdle);
      window.clearTimeout(cap);
    };
  };
  if (document.readyState === "complete") afterLoad();
  else window.addEventListener("load", afterLoad, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener("load", afterLoad);
    cancelPending();
  };
}
