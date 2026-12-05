import { CircleAlert, TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import "./banner.css";

/**
 * `warning`: something limits the student but nothing has failed (a usage limit near or reached, a
 * connection being retried). `failure`: something was refused and needs them (a limit that stops the
 * work, a connection that could not be restored).
 */
export type BannerTone = "warning" | "failure";

export interface BannerProps {
  tone: BannerTone;
  /** What is happening and what to do, in the caller's words (backend copy where it exists). */
  children: ReactNode;
  /** The one control that resolves it, if there is one ("Try again", "See plans"). */
  action?: ReactNode;
}

/**
 * A limit or a connection problem, stated in place across the top of the surface it affects
 * (12-design-system.md §8, "Limits and connectivity banners"). It enters in place, without a shake,
 * and sounds `warning` or `error` when it appears. A failure is announced at once; a warning politely.
 */
export function Banner({ tone, children, action }: BannerProps) {
  const reduced = useReducedMotion();
  // Heard when it appears and when its tone changes; the sound module drops a repeat (15-sound.md §5).
  useEffect(() => {
    if (tone === "failure") cue("error");
    else cue("warning");
  }, [tone]);

  return (
    <div
      className="eulen-banner"
      data-tone={tone}
      data-reduced-motion={reduced ? "" : undefined}
      // A failure is urgent; a warning is polite. One element carries either role.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role={tone === "failure" ? "alert" : "status"}
    >
      <span className="eulen-banner-icon" aria-hidden="true">
        {tone === "failure" ? <CircleAlert strokeWidth={2} /> : <TriangleAlert strokeWidth={2} />}
      </span>
      <div className="eulen-banner-message" dir="auto">
        {children}
      </div>
      {action ? <div className="eulen-banner-action">{action}</div> : null}
    </div>
  );
}
