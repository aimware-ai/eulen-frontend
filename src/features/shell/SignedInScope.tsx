import { type ReactNode, useEffect, useState } from "react";
import { ApiProvider, type ApiClient, createQueryClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PresenceProvider } from "../people/presence";
import { AccountGate } from "./AccountGate";
import {
  useAccountLanguage,
  useAccountPreferences,
  useAccountTimeZone,
} from "../preferences/usePreferences";

/**
 * Applies the account's language, sounds and motion while it is signed in, and saves this device's time
 * zone once if the account has none (21-settings-account.md §5).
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
 *   restricted or deleted, in the workspace's place.
 */
export function SignedInScope({ client, children }: { client: ApiClient; children: ReactNode }) {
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
        <PresenceProvider>
          <AccountPreferences />
          {children}
        </PresenceProvider>
      </AccountGate>
    </ApiProvider>
  );
}
