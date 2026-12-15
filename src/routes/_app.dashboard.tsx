import { createFileRoute } from "@tanstack/react-router";
import { DashboardScreen } from "../features/dashboard/DashboardScreen";

/**
 * The Dashboard: what needs the student now, the conversations to pick up, their study days, the week's
 * recap and their allowance (33-dashboard.md). Plus, Pro and Max; Idle is told it is not in the plan.
 */
export const Route = createFileRoute("/_app/dashboard")({
  component: DashboardScreen,
});
