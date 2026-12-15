import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useSession } from "../../lib/auth";
import { CAPABILITIES_KEY, USAGE_KEY } from "../capabilities";
import "../shell/shell.css";
import {
  clearPending,
  markReturned,
  readPending,
  setRestoredBlock,
  setReturnNotice,
} from "./state";
import { SEAT_FALLBACK_KEY } from "./queries";
import { planReturn } from "./routing";
import type { ReturnSearch } from "./search";

/** Focuses the destination's heading once it is drawn: the page changed without the student pressing on it. */
function focusHeading() {
  requestAnimationFrame(() => {
    const heading = document.querySelector<HTMLElement>("main h1, h1[tabindex='-1']");
    heading?.focus();
  });
}

/**
 * The payment pages' return (21-plans-usage-billing-architecture.md §8.3): refreshes the plan and the
 * allowance, records how this tab's purchase came back, and replaces its own address with where the
 * student goes next, so Back never returns here.
 */
export function BillingReturn() {
  const session = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search: ReturnSearch = useSearch({ strict: false });
  const done = useRef(false);

  useEffect(() => {
    if (done.current || session.status !== "signed_in") return;
    done.current = true;
    void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
    void queryClient.invalidateQueries({ queryKey: USAGE_KEY });
    void queryClient.invalidateQueries({ queryKey: SEAT_FALLBACK_KEY });

    const pending = readPending(session.userId);
    const plan = planReturn(search.outcome, pending);
    if (pending?.kind === "overage" && pending.block !== null && plan.pending !== "kept") {
      setRestoredBlock({ ...pending.block, overageCredits: pending.baseline.overageCredits });
    }
    if (plan.pending === "returned" && search.outcome !== undefined) markReturned(search.outcome);
    if (plan.pending === "cleared") clearPending();
    setReturnNotice(plan.notice);
    void navigate({ href: plan.to, replace: true }).then(focusHeading);
  }, [navigate, queryClient, search.outcome, session]);

  // The workspace bar names this moment ("Coming back to Eulen"); the page itself holds nothing, and is
  // replaced at once. It imports no words of its own, so it does not change how the first page's script
  // is split (FRONTEND_TECH_STACK.md §8.1).
  return <div className="eulen-settings-page" aria-busy="true" />;
}
