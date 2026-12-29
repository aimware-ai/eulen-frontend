let guard: (() => Promise<boolean>) | null = null;

/**
 * What asks before something on the page is lost to what the router does not see: signing out, or a
 * session that has ended.
 * One at a time: the page has one such thing, keys nobody has kept yet.
 */
export function askBeforeLeaving(ask: () => Promise<boolean>): () => void {
  guard = ask;
  return () => {
    if (guard === ask) guard = null;
  };
}

/** Whether the page may be left: at once, or once whoever is on it has said so. */
export function mayLeave(): Promise<boolean> {
  return guard?.() ?? Promise.resolve(true);
}
