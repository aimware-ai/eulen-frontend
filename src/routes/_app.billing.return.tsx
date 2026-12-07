import { createFileRoute } from "@tanstack/react-router";
import { BillingReturn } from "../features/billing/BillingReturn";
import { validateReturnSearch } from "../features/billing/routing";

/**
 * Where the payment pages send the student back (21-plans-usage-billing-architecture.md §3, §8.3). Never
 * a page anyone stays on: it records how the student came back, refreshes the plan, and replaces its own
 * address with the destination.
 */
export const Route = createFileRoute("/_app/billing/return")({
  validateSearch: validateReturnSearch,
  component: BillingReturn,
});
