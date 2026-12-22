/**
 * The Dashboard's server state, one key. Its own module so the notifications' stream can read it again
 * when something arrives without drawing the Dashboard's code into its chunk.
 */
export const DASHBOARD_KEY = ["dashboard"] as const;
