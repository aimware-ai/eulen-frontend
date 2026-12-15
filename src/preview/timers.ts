import { useEffect, useRef } from "react";

/** How long the playground's simulated work takes, so pending states can be seen. */
export const SIMULATED_WORK_MS = 1600;

/** `setTimeout` that is cleared when the component unmounts. */
export function useLater(): (run: () => void, ms: number) => void {
  const pending = useRef(new Set<number>());
  useEffect(() => {
    const timers = pending.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);
  return (run, ms) => {
    const id = window.setTimeout(() => {
      pending.current.delete(id);
      run();
    }, ms);
    pending.current.add(id);
  };
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
