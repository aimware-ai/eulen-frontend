import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { CAPABILITIES_KEY, USAGE_KEY } from "../capabilities";

/**
 * Telling this browser's other tabs that the plan or the credits changed
 * (21-plans-usage-billing-architecture.md §13.2), the way the interface's preferences already cross tabs:
 * a value written to local storage, heard as a `storage` event everywhere else. It carries a time and
 * nothing about the account: a tab of another account just reads its own plan again.
 */

const KEY = "eulen.billing.changed";

export function signalBillingChanged(now: number = Date.now()): void {
  try {
    window.localStorage.setItem(KEY, String(now));
  } catch {
    // Storage refused: other tabs see the change when their own reads go stale.
  }
}

/** In every signed-in tab: another tab's confirmed change refreshes this one's plan and allowance. */
export function useBillingChangedElsewhere(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== KEY) return;
      void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
      void queryClient.invalidateQueries({ queryKey: USAGE_KEY });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [queryClient]);
}
