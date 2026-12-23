/**
 * The Dashboard's server state. Its own module so the notifications' stream can read it again
 * when something arrives without drawing the Dashboard's code into its chunk.
 */
export const DASHBOARD_KEY = ["dashboard"] as const;
/** Every recap, a page at a time. Under the Dashboard's key, so a new recap refreshes both. */
export const RECAPS_KEY = [...DASHBOARD_KEY, "recaps"] as const;
