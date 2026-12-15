import { createFileRoute } from "@tanstack/react-router";
import { PlanScreen } from "../features/billing/PlanScreen";

/**
 * Plan and usage: the student's plan and its state, the allowance, extra credits, billing settings, an
 * institution's plan and its fallback card, and an activation key (22-plans-brief.md §4.2).
 */
export const Route = createFileRoute("/_app/plan")({
  component: PlanScreen,
});
