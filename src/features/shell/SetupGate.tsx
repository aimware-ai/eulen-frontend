import { lazy, type ReactNode, Suspense, useEffect, useState } from "react";
import { keepRole, lastRole, LastRoleProvider } from "../preferences/last-role";
import { useMe, useSetLanguage } from "../preferences/usePreferences";
import { BootSkeleton } from "./BootSkeleton";
import { useLooking } from "./ConsentGate";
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
 * setup existed; only the first visit waits for the account to be read, and only until the first answer.
 * A read that failed opens the workspace, and reading it again there keeps the workspace: the query goes
 * back to pending on every new read of an account it holds no data for, which would otherwise put the
 * wait back and take away the workspace that asked.
 */
export function SetupGate({ userId, children }: { userId: string; children: ReactNode }) {
  const me = useMe();
  const looking = useLooking();
  const setLanguage = useSetLanguage();
  const [last] = useState(() => lastRole(userId));
  // Once finished here, setup never returns in this visit: a slower answer to an earlier write (the
  // language chosen on the way) may still describe the account as it was before.
  const [finished, setFinished] = useState(false);
  const [answered, setAnswered] = useState(false);
  if (!answered && (me.data !== undefined || me.isError)) setAnswered(true);
  const complete = me.data !== undefined && me.data.profile_missing.length === 0;

  const role = complete ? me.data.role : null;
  useEffect(() => {
    if (role !== null) keepRole(userId, role);
  }, [role, userId]);

  if (me.data !== undefined && !complete && !finished && !looking) {
    return (
      <Suspense fallback={<BootSkeleton />}>
        <PublicLayout onLanguageChange={setLanguage}>
          <SetupScreen me={me.data} onFinished={() => setFinished(true)} />
        </PublicLayout>
      </Suspense>
    );
  }
  if (me.data === undefined && !me.isError && !answered && last === null) return <BootSkeleton />;
  return <LastRoleProvider value={last}>{children}</LastRoleProvider>;
}
