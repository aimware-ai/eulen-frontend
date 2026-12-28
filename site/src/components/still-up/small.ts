import { useSyncExternalStore } from "react";

/** Where a scene's parts stack, as its own stylesheet has it. */
const SMALL = "(width < 60rem)";

const subscribe = (changed: () => void) => {
  const query = matchMedia(SMALL);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

/**
 * Whether the screen is small, so a scene shows less of what it has: a taste of it, not all. The pre-rendered
 * page has it all, so what is left out is also hidden by the scene's own stylesheet: the page is as long
 * before the scene's code arrives as after.
 */
export function useSmall(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(SMALL).matches,
    () => false,
  );
}
