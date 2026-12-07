import { createFileRoute } from "@tanstack/react-router";
import { PlansScreen } from "../features/billing/PlansScreen";
import { validatePlansSearch } from "../features/billing/routing";

/**
 * Plans: the paid plans compared, yearly or monthly, and choosing one (22-plans-brief.md §4.1). The
 * billing period is in the address, so a link to the monthly prices survives a reload
 * (21-plans-usage-billing-architecture.md §5).
 */
export const Route = createFileRoute("/_app/plans")({
  validateSearch: validatePlansSearch,
  component: PlansScreen,
});
