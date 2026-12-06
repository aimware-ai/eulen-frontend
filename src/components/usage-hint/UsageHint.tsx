import { Gauge } from "lucide-react";
import { useEffect, useRef } from "react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import "./usage-hint.css";

/** A usage pool the backend reports as near its limit (`BudgetResponse.near`, 20-chat.md §11, U1). */
export type UsagePool = "general" | "web_search";

export interface UsageHintProps {
  /** The pools the backend reports `near`; empty within the allowance, when nothing is drawn. */
  near: readonly UsagePool[];
}

/**
 * A quiet line under the Composer when a usage window is close to its limit (components/UsageHint.md,
 * blueprint §10.3): shown before a costly action, never as a countdown or a pressure line
 * (CLAUDE.md §6 item 3). Each pool has its own words, since messages and web searches are separate
 * budgets (blueprint §10.4). It is read politely and sounds `warning`, subtle, once when a pool reaches
 * near here; a hint already there when the screen opens is read, not heard (15-sound.md §4).
 */
export function UsageHint({ near }: UsageHintProps) {
  const intl = useIntl();
  // The pools already heard: a pool sounds once when it newly reaches near, so a new array holding the
  // same pools sounds nothing.
  const heard = useRef<ReadonlySet<UsagePool>>(new Set(near));
  useEffect(() => {
    const before = heard.current;
    const now = new Set(near);
    heard.current = now;
    if ([...now].some((pool) => !before.has(pool))) cue("warning", { emphasis: "subtle" });
  }, [near]);

  return (
    <output className="eulen-usage-hint">
      {near.map((pool) => (
        <span key={pool} className="eulen-usage-hint-line" dir="auto">
          <Gauge className="eulen-usage-hint-icon" strokeWidth={2} aria-hidden="true" />
          {intl.formatMessage({
            id: pool === "general" ? "usageHint.general" : "usageHint.webSearch",
          })}
        </span>
      ))}
    </output>
  );
}
