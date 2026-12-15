import type { LucideIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { ItemHighlight } from "../highlight/ItemHighlight";
import "./timeline.css";

/**
 * Timeline: the points something passed through, newest first, on one line, any of which can be
 * chosen to look at (docs/design/components/Timeline.md): a document's versions. Each point is a
 * button on the line, with what made it, when, and what was asked; the chosen one is lit. One tab
 * stop: the arrow keys, Home and End move between points, and the sliding highlight follows
 * (09-motion.md §4.10).
 */

export interface TimelinePoint {
  /** Stable for the point's life. */
  id: string;
  /** What made this point, drawn in its bead: never a sparkle or an AI cliché (02-direction §7.3). */
  icon: LucideIcon;
  /** What happened, in a few words ("Your edits", "Eulen’s change"), a whole catalog message. */
  title: string;
  /** When, as an ISO 8601 instant: written in the interface's language and the given time zone. */
  at: string;
  /** One more line under the time, such as what the student asked for. */
  detail?: ReactNode;
  /** A short mark of where the point stands ("Current version"). */
  note?: string | undefined;
}

export interface TimelineProps {
  /** Newest first. */
  points: readonly TimelinePoint[];
  /** The chosen point's id, or `null` while none is. */
  selected: string | null;
  onSelect: (id: string) => void;
  /** Names the list ("Versions"). */
  label: string;
  /** The time zone points are written in; the browser's when absent. */
  timeZone?: string | undefined;
  className?: string | undefined;
}

const BUTTONS = ".eulen-timeline-point";

/** A date and a time, as each version is told apart: "Dec 13, 2026, 9:41 AM". */
const MOMENT: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };

export function Timeline({
  points,
  selected,
  onSelect,
  label,
  timeZone,
  className,
}: TimelineProps) {
  const intl = useIntl();
  const list = useRef<HTMLOListElement>(null);
  const moment = useMemo(
    () =>
      new Intl.DateTimeFormat(intl.locale, {
        ...MOMENT,
        ...(timeZone === undefined ? {} : { timeZone }),
      }),
    [intl.locale, timeZone],
  );
  // The point holding the one tab stop: the last one the keyboard reached, while it is still shown;
  // otherwise the chosen one; otherwise the newest.
  const [reached, setReached] = useState<string | null>(null);
  const stop =
    (reached !== null && points.some((point) => point.id === reached) ? reached : null) ??
    (selected !== null && points.some((point) => point.id === selected) ? selected : null) ??
    points[0]?.id ??
    null;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const moves: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: points.length - 1,
    };
    const to = moves[event.key];
    if (to === undefined) return;
    event.preventDefault();
    // Past either end, focus stays where it is.
    const at = Math.min(Math.max(to, 0), points.length - 1);
    const target = points[at];
    if (target === undefined || at === index) return;
    setReached(target.id);
    list.current
      ?.querySelectorAll<HTMLButtonElement>(BUTTONS)
      .item(at)
      ?.focus({ focusVisible: true });
  };

  return (
    <div className={["eulen-timeline", className].filter(Boolean).join(" ")}>
      <ItemHighlight items={BUTTONS} className="eulen-timeline-highlight" />
      <ol ref={list} className="eulen-timeline-list" aria-label={label}>
        {points.map((point, index) => {
          const Icon = point.icon;
          const chosen = point.id === selected;
          const time = moment.format(Date.parse(point.at));
          return (
            <li key={point.id} className="eulen-timeline-item">
              <button
                type="button"
                className="eulen-timeline-point"
                tabIndex={point.id === stop ? 0 : -1}
                aria-current={chosen ? "true" : undefined}
                data-selected={chosen ? "" : undefined}
                onKeyDown={(event) => onKeyDown(event, index)}
                onFocus={() => setReached(point.id)}
                onClick={() => {
                  if (!chosen) cue("select", { emphasis: "subtle" });
                  onSelect(point.id);
                }}
              >
                <span className="eulen-timeline-bead" aria-hidden="true">
                  <Icon strokeWidth={2} />
                </span>
                {/* Named by what it shows, so the name holds every word seen (WCAG 2.5.3). */}
                <span className="eulen-timeline-text">
                  <span className="eulen-timeline-title" dir="auto">
                    {point.title}
                  </span>
                  {/* Each line after the title begins with a space, which keeps the words apart in the
                      name however it is put together: a grid of lines draws none. */}
                  <>
                    {" "}
                    <time className="eulen-timeline-meta" dateTime={point.at}>
                      {time}
                    </time>
                  </>
                  {point.detail === undefined ? null : (
                    <>
                      {" "}
                      <span className="eulen-timeline-meta" dir="auto">
                        {point.detail}
                      </span>
                    </>
                  )}
                  {point.note === undefined ? null : (
                    <>
                      {" "}
                      <span className="eulen-timeline-meta" dir="auto">
                        {point.note}
                      </span>
                    </>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
