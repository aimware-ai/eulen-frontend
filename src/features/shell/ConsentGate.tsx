import { useQueryClient } from "@tanstack/react-query";
import { createContext, lazy, type ReactNode, Suspense, use, useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { onAccountCall } from "../consent/refused";
import type { Me } from "../preferences/api";
import { ME_KEY, useMe, useSetLanguage } from "../preferences/usePreferences";
import { BootSkeleton } from "./BootSkeleton";
import { focusMain } from "./focus-main";
import { PublicLayout } from "./PublicFrame";

const ConsentScreen = lazy(() =>
  import("../consent/ConsentScreen").then((module) => ({ default: module.ConsentScreen })),
);

const Looking = createContext(false);

/** Whether the person opened their work without agreeing: setup, which could save nothing, waits too. */
export const useLooking = () => use(Looking);

/**
 * Whether the account may hold work: it agreed to an earlier version, went through setup, or is from
 * before the version it is asked for (an account from before setup existed may lack part of its profile).
 */
function mayHaveWork(me: Me): boolean {
  const { consent } = me;
  return (
    me.profile_missing.length === 0 ||
    (consent !== undefined &&
      (consent.accepted_version !== null || me.created_at.slice(0, 10) < consent.version))
  );
}

/**
 * The consent step in the workspace's place (docs/design/55-consent.md) until the account has accepted the
 * texts in force (`Me.consent`), however it was made, and before setup, whose answers the backend refuses
 * until then. The address is left as it is, so agreeing opens the page they came for. As with setup,
 * nothing waits on the account's read.
 *
 * Someone with work here may open it without agreeing, to read and export it. What the backend then
 * refuses them, a message explains and leads back to the step, as Settings does; what the app sends on its
 * own is refused in silence.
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
      onAccountCall((call) => {
        if (call === "shut_out") return;
        if (call === "asked") {
          setLooking(false);
          return;
        }
        if (looking) {
          if (call === "refused_automatic") return;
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
  // Agreed since, in another tab: a later version is asked for as it is of anyone.
  if (looking && consent?.required === false) setLooking(false);
  const asking =
    me.data !== undefined &&
    consent !== undefined &&
    consent.required &&
    consent.version !== accepted &&
    !looking;
  const [asked, setAsked] = useState(false);
  if (asking && !asked) setAsked(true);
  useEffect(() => {
    if (asked && !asking) focusMain();
  }, [asked, asking]);

  if (!asking) return <Looking value={looking}>{children}</Looking>;
  return (
    <Suspense fallback={<BootSkeleton />}>
      <PublicLayout onLanguageChange={setLanguage}>
        <ConsentScreen
          me={me.data}
          consent={consent}
          onAccepted={setAccepted}
          onLook={mayHaveWork(me.data) ? () => setLooking(true) : undefined}
        />
      </PublicLayout>
    </Suspense>
  );
}
