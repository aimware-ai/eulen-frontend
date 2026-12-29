import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "../../../src/components/button";
import { StateMessage } from "../../../src/components/state-message";
import { readFailureText } from "../components/act-form";
import { mayLeave } from "../components/leaving";
import { onSessionEnd } from "../lib/api";
import { leaveSession, sessionQuery } from "../lib/queries";
import { useT } from "../lib/t";
import { AdminFrame } from "./AdminFrame";
import { SignIn, type SignInReason } from "./SignIn";

/** What the console says of a sign-in it turned away, taken off the address once read. */
function readRefusal(): SignInReason {
  const address = new URL(window.location.href);
  const said = address.searchParams.get("sign_in");
  return said === "not_allowed" || said === "failed" ? said : "start";
}

/**
 * Nothing of the admin is on screen until the console has said who is signed in. Without a session every
 * address is the door, and the console sends whoever it lets in to the start.
 */
export function Admin() {
  const t = useT();
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery);
  const [reason, setReason] = useState<SignInReason>(readRefusal);

  useEffect(
    () =>
      onSessionEnd(() => {
        // Keys nobody has kept yet stay on screen until whoever is there has kept or given them up.
        void mayLeave().then((leave) => {
          if (!leave) return;
          setReason("ended");
          leaveSession(queryClient);
        });
      }),
    [queryClient],
  );
  useEffect(() => {
    const address = new URL(window.location.href);
    if (!address.searchParams.has("sign_in")) return;
    address.searchParams.delete("sign_in");
    window.history.replaceState(window.history.state, "", address);
  }, []);

  if (session.data) return <AdminFrame session={session.data} />;
  if (session.data === null) return <SignIn reason={reason} />;
  if (session.isError) {
    return (
      <main id="main" className="admin-door">
        <StateMessage
          tone="failure"
          character="failed"
          headingLevel={1}
          title={t("app.unreachable")}
          description={readFailureText(t, session.error)}
          action={
            <Button variant="primary" onClick={() => void session.refetch()}>
              {t("problem.retry")}
            </Button>
          }
        />
      </main>
    );
  }
  return (
    <main id="main" aria-busy="true">
      <output className="eulen-visually-hidden">{t("app.opening")}</output>
    </main>
  );
}
