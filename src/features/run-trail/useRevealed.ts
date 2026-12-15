import { useEffect, useState } from "react";
import type { FollowedRun } from "./follow-store";
import type { PositionedStep } from "./reducer";
import { revealedText } from "./reveal";

/** The milliseconds between two steps of an answer's reveal: often enough to read as flowing. */
const REVEAL_TICK_MS = 60;

/** The answer as much as it is revealed now, re-rendering while the reveal runs. */
export function useRevealed<Step extends PositionedStep>(run: FollowedRun<Step>): string {
  const [now, setNow] = useState(() => performance.now());
  const from = run.revealFrom;
  const revealing = from !== null && !run.revealed && now < from + run.revealFor;
  useEffect(() => {
    const timer = revealing
      ? window.setInterval(() => setNow(performance.now()), REVEAL_TICK_MS)
      : undefined;
    return () => window.clearInterval(timer);
  }, [revealing]);
  if (from === null || run.revealed) return run.report;
  return revealedText(run.report, now - from, run.revealFor);
}
