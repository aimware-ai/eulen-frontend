import type { Capabilities } from "../capabilities/api";

/**
 * Where the student stands, as the plans pages show it (22-plans-brief.md §4), read from what the backend
 * reports and never decided here:
 * - `idle`: on Idle, never paused;
 * - `paused`: a plan held but not in force (§19.5's graceful pause), resumed by buying it again;
 * - `paying`: a card plan in force, active or being retried; changed in billing settings, not bought again
 *   (the backend refuses a second checkout, `already_subscribed`);
 * - `institutional`: on an institution's plan;
 * - `granted`: on a plan Eulen's staff gave free, until they end it or its day comes. Nothing bills it, so
 *   billing settings has nothing to change, and buying a plan replaces it.
 */
export type Standing = "idle" | "paused" | "paying" | "institutional" | "granted";

export function standingOf(capabilities: Capabilities): Standing {
  if (capabilities.dormant) return "paused";
  if (capabilities.status === "institutional") return "institutional";
  if (capabilities.status === "granted") return "granted";
  if (
    capabilities.tier !== "idle" &&
    (capabilities.status === "active" || capabilities.status === "past_due")
  ) {
    return "paying";
  }
  return "idle";
}
