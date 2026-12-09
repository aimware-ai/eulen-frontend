import type { Capabilities } from "./api";

/**
 * Whether a Max surface is the student's (30-council-and-tasks.md K1):
 * - `entitled`: the plan in force includes it;
 * - `dormant`: the account holds a plan that includes it, paused for now. Its record is still theirs to
 *   read, nothing is deleted (eulen-backend §14.5, §19.5), and starting new work waits for the plan;
 * - `none`: no plan the account holds includes it, so the surface is absent, not greyed out (blueprint
 *   §4.6).
 * The backend still decides every request; this only chooses between shown, paused and absent.
 */
export type SurfaceAccess = "entitled" | "dormant" | "none";

export function surfaceAccess(
  capabilities: Capabilities | undefined,
  surface: "council" | "agent_tasks",
): SurfaceAccess | undefined {
  if (capabilities === undefined) return undefined;
  if (capabilities.capabilities[surface]) return "entitled";
  if (capabilities.dormant && capabilities.tiers[capabilities.held_tier]?.[surface] === true) {
    return "dormant";
  }
  return "none";
}
