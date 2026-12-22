import { lazy, type ReactNode, Suspense, useEffect, useState } from "react";
import { keepRole, lastRole, LastRoleProvider } from "../preferences/last-role";
import { useMe, useSetLanguage } from "../preferences/usePreferences";
import { BootSkeleton } from "./BootSkeleton";
import { PublicLayout } from "./PublicFrame";

const SetupScreen = lazy(() =>
  import("../setup/SetupScreen").then((module) => ({ default: module.SetupScreen })),
);

/**
 * Setup in the workspace's place (47-setup.md) while the profile lacks something the person's role needs
 * (`Me.profile_missing`, which the backend works out from the profile itself). The address is left as it
 * is, so finishing opens the page they came for. An account that cannot be read opens the workspace,
 * whose own screens say so.
 *
 * An account seen set up on this device opens the workspace at once on every later visit, as it did before
 * setup existed; only the first visit waits for the account to be read.
 */
export function SetupGate({ userId, children }: { userId: string; children: ReactNode }) {
  const me = useMe();
  const setLanguage = useSetLanguage();
  const [last] = useState(() => lastRole(userId));
  // Once finished here, setup never returns in this visit: a slower answer to an earlier write (the
  // language chosen on the way) may still describe the account as it was before.
  const [finished, setFinished] = useState(false);
  // Once the account could not be read in this visit, the workspace stays open while it is asked again.
  // Its screens read the account as they mount, and asking again for one that never had data puts it
  // back to pending (TanStack Query v5): waiting on that would take the workspace away from the screen
  // saying the read failed, and the two would take turns for good.
  const [unreadable, setUnreadable] = useState(false);
  if (me.isError && !unreadable) setUnreadable(true);
  const complete = me.data !== undefined && me.data.profile_missing.length === 0;

  const role = complete ? me.data.role : null;
  useEffect(() => {
    if (role !== null) keepRole(userId, role);
  }, [role, userId]);

  if (me.data !== undefined && !complete && !finished) {
    return (
      <Suspense fallback={<BootSkeleton />}>
        <PublicLayout onLanguageChange={setLanguage}>
          <SetupScreen me={me.data} onFinished={() => setFinished(true)} />
        </PublicLayout>
      </Suspense>
    );
  }
  if (me.data === undefined && !me.isError && !unreadable && last === null) return <BootSkeleton />;
  return <LastRoleProvider value={last}>{children}</LastRoleProvider>;
}
