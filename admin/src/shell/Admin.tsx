import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "../../../src/components/button";
import { StateMessage } from "../../../src/components/state-message";
import { failureText } from "../components/act-form";
import { onSessionEnd } from "../lib/api";
import { sessionQuery } from "../lib/queries";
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
 * address is the door, and the page comes back at the same address once someone is let in.
 */
export function Admin() {
  const t = useT();
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery);
  const [reason, setReason] = useState<SignInReason>(readRefusal);

  useEffect(
    () =>
      onSessionEnd(() => {
        setReason("ended");
        // What was read under the session goes with it.
        queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
        queryClient.setQueryData(sessionQuery.queryKey, null);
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
          description={failureText(t, session.error)}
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
