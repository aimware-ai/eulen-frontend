import { lazy, Suspense } from "react";
import { useIntl } from "react-intl";
import { useBillingChangedElsewhere, usePendingPurchase } from "./state";

const PurchaseFollower = lazy(async () => ({
  default: (await import("./PurchaseFollower")).PurchaseFollower,
}));

/**
 * The plan's part of every signed-in tab (21-plans-usage-billing-architecture.md §4): it hears another
 * tab's confirmed change, and follows a pending purchase. The follower's code is loaded only while a
 * purchase is pending, so it never reaches a first paint.
 */
export function BillingSlot({ userId }: { userId: string }) {
  useBillingChangedElsewhere();
  const intl = useIntl();
  const pending = usePendingPurchase(userId);
  if (pending === null) return null;
  return (
    <Suspense fallback={null}>
      <PurchaseFollower userId={userId} intl={intl} />
    </Suspense>
  );
}
