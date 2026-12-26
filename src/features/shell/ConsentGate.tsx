import { useQueryClient } from "@tanstack/react-query";
import { lazy, type ReactNode, Suspense, useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { onConsentRefused } from "../consent/refused";
import { ME_KEY, useMe, useSetLanguage } from "../preferences/usePreferences";
import { BootSkeleton } from "./BootSkeleton";
import { PublicLayout } from "./PublicFrame";

const ConsentScreen = lazy(() =>
  import("../consent/ConsentScreen").then((module) => ({ default: module.ConsentScreen })),
);

/**
 * The consent step in the workspace's place (docs/design/55-consent.md) until the account has accepted the
 * texts in force (`Me.consent`), however it was made, and before setup, whose answers the backend refuses
 * until then. The address is left as it is, so agreeing opens the page they came for. As with setup,
 * nothing waits on the account's read.
 *
 * Someone with work here may open it without agreeing, to read and export it. What the backend then
 * refuses says why itself; a message leads back to the step.
 */
export function ConsentGate({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const me = useMe();
  const queryClient = useQueryClient();
  const setLanguage = useSetLanguage();
  // The version accepted here: a slower answer to an earlier request may still describe the account as it
  // was before, and must not ask again.
  const [accepted, setAccepted] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);

  useEffect(
    () =>
      onConsentRefused(() => {
        if (looking) {
          toast({
            id: "consent",
            title: intl.formatMessage({ id: "consent.needed" }),
            action: {
              label: intl.formatMessage({ id: "consent.needed.action" }),
              onAction: () => setLooking(false),
            },
          });
          return;
        }
        // The texts changed during the visit: the account says which version is asked for now.
        void queryClient.invalidateQueries({ queryKey: ME_KEY });
      }),
    [intl, looking, queryClient],
  );

  const consent = me.data?.consent;
  if (
    me.data === undefined ||
    consent === undefined ||
    !consent.required ||
    consent.version === accepted ||
    looking
  ) {
    return children;
  }
  return (
    <Suspense fallback={<BootSkeleton />}>
      <PublicLayout onLanguageChange={setLanguage}>
        <ConsentScreen
          me={me.data}
          consent={consent}
          onAccepted={setAccepted}
          onLook={me.data.profile_missing.length === 0 ? () => setLooking(true) : undefined}
        />
      </PublicLayout>
    </Suspense>
  );
}
