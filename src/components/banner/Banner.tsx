import { CircleAlert, Info, TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import "./banner.css";

/**
 * `warning`: something limits the student but nothing has failed (a usage limit near or reached, a
 * connection being retried). `failure`: something was refused and needs them (a limit that stops the
 * work, a connection that could not be restored). `info`: a fact about the surface that holds for as
 * long as it is shown, needing nothing (a copy of a shared conversation, as it was on a day).
 */
export type BannerTone = "info" | "warning" | "failure";

export interface BannerProps {
  /** The banner's tone, or `null` while there is nothing to say: then nothing is drawn. */
  tone: BannerTone | null;
  /** What is happening and what to do, in the caller's words (backend copy where it exists). */
  children?: ReactNode;
  /** The one control that resolves it, if there is one ("Try again", "See plans"). */
  action?: ReactNode;
}

/**
 * A limit or a connection problem, stated in place across the top of the surface it affects
 * (12-design-system.md §8, "Limits and connectivity banners"). Keep it mounted on its surface and pass
 * `tone={null}` while all is well: it enters in place, without a shake, and sounds `warning` or
 * `error` when it appears or changes tone there. A banner already showing when its surface opens is
 * read, not heard (nothing sounds on load, 15-sound.md §4). A failure is announced at once; a warning
 * politely.
 */
export function Banner({ tone, children, action }: BannerProps) {
  const reduced = useReducedMotion();
  const toneHeard = useRef(tone);
  useEffect(() => {
    const before = toneHeard.current;
    toneHeard.current = tone;
    if (before === tone || tone === null || tone === "info") return;
    if (tone === "failure") cue("error");
    else cue("warning");
  }, [tone]);

  if (tone === null) return null;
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
        {tone === "failure" ? (
          <CircleAlert strokeWidth={2} />
        ) : tone === "info" ? (
          <Info strokeWidth={2} />
        ) : (
          <TriangleAlert strokeWidth={2} />
        )}
      </span>
      <div className="eulen-banner-message" dir="auto">
        {children}
      </div>
      {action ? <div className="eulen-banner-action">{action}</div> : null}
    </div>
  );
}
