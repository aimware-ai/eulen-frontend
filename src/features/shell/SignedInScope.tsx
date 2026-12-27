import { type ReactNode, useEffect, useState } from "react";
import { ApiProvider, type ApiClient, createQueryClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PresenceProvider } from "../people/presence";
import { AccountGate } from "./AccountGate";
import { ConsentGate } from "./ConsentGate";
import { SetupGate } from "./SetupGate";
import {
  useAccountLanguage,
  useAccountPreferences,
  useAccountTimeZone,
} from "../preferences/usePreferences";

/**
 * Applies the account's language, sounds and motion while it is signed in, and saves this device's time
 * zone once if the account has none (23-settings-account.md §5).
 */
function AccountPreferences() {
  useAccountLanguage();
  useAccountPreferences();
  useAccountTimeZone();
  return null;
}

/**
 * Everything that belongs to one signed-in account, and ends with it (FRONTEND_TECH_STACK.md §8.2,
 * "Sign-out"). Mounted once per account, keyed by its id, so a different account never sees this one's
 * data:
 *
 * - its own query cache, which is cancelled and emptied the moment the session ends, before any screen
 *   can read from it again;
 * - the presence stream and its store (`PresenceProvider`), closed and dropped when this unmounts;
 * - the account's preferences, applied while it is signed in and handed back to the device after;
 * - the account's own gate (`AccountGate`): a challenge before a new account is made, or an account
 *   restricted or deleted, in the workspace's place;
 * - the consent step (`ConsentGate`), until the account has accepted the texts in force;
 * - setup (`SetupGate`), until the profile holds what the person's role needs. The preferences apply
 *   there too, so the language and look they choose show as they choose them.
 */
export function SignedInScope({
  userId,
  client,
  children,
}: {
  userId: string;
  client: ApiClient;
  children: ReactNode;
}) {
  const auth = useAuth();
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    const forget = () => {
      void queryClient.cancelQueries();
      queryClient.clear();
    };
    const stop = auth.onSignOut(forget);
    return () => {
      stop();
      forget();
    };
  }, [auth, queryClient]);

  return (
    <ApiProvider client={client} queryClient={queryClient}>
      <AccountGate>
        <AccountPreferences />
        <ConsentGate>
          <SetupGate userId={userId}>
            <PresenceProvider>{children}</PresenceProvider>
          </SetupGate>
        </ConsentGate>
      </AccountGate>
    </ApiProvider>
  );
}
