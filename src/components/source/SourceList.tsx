import { type MouseEvent, useId } from "react";
import { useIntl } from "react-intl";
import { cue, soundInput } from "../../lib/sound/sound";
import { ItemHighlight } from "../highlight/ItemHighlight";
import { SourcePassage } from "./SourcePassage";
import "./source.css";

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
}

export interface SourceListProps {
  sources: readonly SourceItem[];
  /** Opens a source at its passage. Without it, the list is read only. */
  onOpen?: ((id: string) => void) | undefined;
  /** Names the list and heads it. Default "Sources". */
  label?: string | undefined;
}

/**
 * The sources beneath an answer: each one's number, title, page and quoted words, in the answer's own
 * order. Where they can be opened, each row is one button (its title, whose reach covers the row), and
 * one highlight slides between the rows under the pointer and the keyboard (D31).
 */
export function SourceList({ sources, onOpen, label }: SourceListProps) {
  const intl = useIntl();
  const headingId = useId();
  if (sources.length === 0) return null;
  const heading = label ?? intl.formatMessage({ id: "source.list" });
  const openable = onOpen !== undefined;

  const open = (id: string) => (event: MouseEvent<HTMLButtonElement>) => {
    // Opening a source shows its passage: `open`, subtle (12-design-system.md §8).
    cue("open", { input: soundInput(event), emphasis: "subtle" });
    onOpen?.(id);
  };

  return (
    <section className="eulen-source-list" aria-labelledby={headingId}>
      <h4 id={headingId} className="eulen-source-list-heading">
        {heading}
      </h4>
      <div className="eulen-source-rows-frame" data-openable={openable ? "" : undefined}>
        {/* Reduced motion places it without gliding (09-motion.md §4.10). */}
        {openable ? (
          <ItemHighlight items=".eulen-source-row" className="eulen-source-highlight" />
        ) : null}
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
                  onOpen={openable ? open(source.id) : undefined}
                />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
