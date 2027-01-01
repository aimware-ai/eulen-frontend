import { ChevronUp, TriangleAlert } from "lucide-react";
import { type MouseEvent, useRef } from "react";
import { useIntl } from "react-intl";
import { cue, soundInput } from "../../lib/sound/sound";
import { Disclosure } from "../disclosure";
import { ItemHighlight } from "../highlight/ItemHighlight";
import { SourcePassage } from "./SourcePassage";
import "./source.css";

/** What the highlight slides between: the sources, then the list's own way to close. */
const ROWS = ".eulen-source-row, .eulen-source-list-close";

/** One verified source of an answer (eulen-backend `CitationResponse`), as the list shows it. */
export interface SourceItem {
  /** Stable: the citation's id. */
  id: string;
  /** The number the answer cites it by ("2"), as written, when it has one. */
  label?: string | undefined;
  title: string;
  page?: number | null | undefined;
  /** The quoted words, shown beneath, two lines at most. */
  quote?: string | undefined;
  /** It is a paper known to have been retracted. */
  retracted?: boolean | undefined;
}

export interface SourceListProps {
  sources: readonly SourceItem[];
  /** Opens a source at its passage. Without it, the list is read only. */
  onOpen?: ((id: string) => void) | undefined;
  /**
   * Whether the list is shown. Closed until the student opens it; held by the screen, since an answer
   * can be drawn again as its conversation scrolls.
   */
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}

/**
 * The sources beneath an answer, closed to one line that counts them until the student opens it: each
 * one's number, title, page and quoted words, in the answer's own order. A second way to close it stands
 * at the list's foot, as its last row, so a long list needs no scrolling back; it returns to the line.
 * Where they can be opened, each row is one button (its title, whose reach covers the row), and one
 * highlight slides between the rows, the last included, under the pointer and the keyboard (D31).
 */
export function SourceList({ sources, onOpen, expanded, onExpandedChange }: SourceListProps) {
  const intl = useIntl();
  const trigger = useRef<HTMLButtonElement>(null);
  if (sources.length === 0) return null;
  const openable = onOpen !== undefined;
  const retracted = sources.filter((source) => source.retracted === true).length;

  const open = (id: string) => (event: MouseEvent<HTMLButtonElement>) => {
    // Opening a source shows its passage: `open`, subtle (12-design-system.md §8).
    cue("open", { input: soundInput(event), emphasis: "subtle" });
    onOpen?.(id);
  };

  const closeFromFoot = (event: MouseEvent<HTMLButtonElement>) => {
    // The same sound as the line's own closing.
    cue("toggle", { emphasis: "subtle", direction: "back", input: soundInput(event) });
    onExpandedChange(false);
    // This button leaves with the list: focus and the view return to the line that opens it.
    trigger.current?.focus({ preventScroll: true });
    trigger.current?.scrollIntoView({ block: "nearest" });
  };

  return (
    <section className="eulen-source-list" aria-label={intl.formatMessage({ id: "source.list" })}>
      <Disclosure
        // Said on the line itself: the list is closed until it is asked for.
        label={
          retracted === 0
            ? intl.formatMessage({ id: "source.count" }, { count: sources.length })
            : intl.formatMessage(
                { id: "source.count.retracted" },
                { count: sources.length, retracted },
              )
        }
        icon={
          retracted === 0 ? undefined : (
            <TriangleAlert className="eulen-source-retracted-sign" strokeWidth={2} />
          )
        }
        open={expanded}
        onOpenChange={onExpandedChange}
        triggerRef={trigger}
      >
        <div className="eulen-source-rows-frame" data-openable={openable ? "" : undefined}>
          {/* Reduced motion places it without gliding (09-motion.md §4.10). */}
          {openable ? <ItemHighlight items={ROWS} className="eulen-source-highlight" /> : null}
          <ol className="eulen-source-rows">
            {sources.map((source) => (
              <li key={source.id} className="eulen-source-row">
                {source.label === undefined ? null : (
                  <span className="eulen-source-number" dir="auto">
                    {source.label}
                  </span>
                )}
                <div className="eulen-source-passage">
                  <SourcePassage
                    title={source.title}
                    page={source.page}
                    quote={source.quote}
                    retracted={source.retracted}
                    onOpen={openable ? open(source.id) : undefined}
                  />
                </div>
              </li>
            ))}
          </ol>
          <button type="button" className="eulen-source-list-close" onClick={closeFromFoot}>
            <ChevronUp strokeWidth={2} aria-hidden="true" />
            {intl.formatMessage({ id: "source.hide" })}
          </button>
        </div>
      </Disclosure>
    </section>
  );
}
