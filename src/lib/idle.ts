function nothing(): void {
  // Nothing scheduled yet, so nothing to cancel.
}

/**
 * Runs `task` once the page has loaded and the main thread is idle: for work the first screen does not
 * need (error monitoring, the captcha, the toast stack), which would otherwise compete with it for the
 * network and the main thread (FRONTEND_TECH_STACK.md §8.1 B: LCP and Total Blocking Time). Returns a
 * function that cancels the task if it has not run yet.
 */
export function whenIdle(task: () => void): () => void {
  let cancelled = false;
  let cancelIdle = nothing;
  const schedule = () => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === "function") {
      // An idle period comes soon after load; the timeout bounds the wait on a page that never rests.
      const handle = window.requestIdleCallback(() => task(), { timeout: 4000 });
      cancelIdle = () => window.cancelIdleCallback(handle);
    } else {
      // Safari has no requestIdleCallback: a moment after load stands in for the first idle period.
      const handle = window.setTimeout(task, 500);
      cancelIdle = () => window.clearTimeout(handle);
    }
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener("load", schedule);
    cancelIdle();
  };
}
