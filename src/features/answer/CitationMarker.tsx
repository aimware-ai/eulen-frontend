import { useDirection } from "@base-ui/react/direction-provider";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import type { ResolvedMarker } from "./citations";

/** First Strong Isolate and Pop Directional Isolate: a value in its own direction inside a sentence. */
const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);

/**
 * A citation marker in an answer, as the control that shows what it cites: the passage's document, its
 * page and the quoted words, each verified by the backend (§10.12). The marker keeps the words and
 * digits it was written with, because a citation's locator is content, not interface (§5.4). Royal
 * Blue marks it as evidence (06-color.md §1), with its bracket and number, never color alone.
 */
export function CitationMarker({ marker }: { marker: ResolvedMarker }) {
  const intl = useIntl();
  const direction = useDirection();
  const [first] = marker.citations;
  // The name starts with the words the marker shows, so it can be spoken to as it reads (WCAG 2.5.3).
  // Each value is isolated (FSI … PDI), so one in the other direction cannot reorder the words around it.
  const label = `${FSI}${marker.label}${PDI}`;
  const name =
    marker.citations.length === 1 && first !== undefined
      ? intl.formatMessage(
          { id: "answer.citation.one" },
          { label, title: `${FSI}${first.document_title}${PDI}` },
        )
      : intl.formatMessage(
          { id: "answer.citation.many" },
          { label, count: marker.citations.length },
        );

  return (
    <BasePopover.Root
      onOpenChange={(open) => {
        if (open) cue("open", { emphasis: "subtle" });
        else cue("close", { emphasis: "subtle" });
      }}
    >
      <BasePopover.Trigger className="eulen-answer-citation" aria-label={name}>
        <bdi dir="auto">{marker.label}</bdi>
      </BasePopover.Trigger>
      <BasePopover.Portal>
        <BasePopover.Positioner
          className="eulen-menu-positioner"
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
        >
          <BasePopover.Popup
            className="eulen-menu eulen-answer-citation-popup"
            // The popup renders at the end of the page: it keeps the interface's language and
            // direction, which an answer in another language does not change.
            lang={new Intl.Locale(intl.locale).language}
            dir={direction}
            aria-label={name}
          >
            <ol className="eulen-answer-citation-list">
              {marker.citations.map((citation) => (
                <li key={citation.id} className="eulen-answer-citation-item">
                  <p className="eulen-answer-citation-source">
                    <bdi dir="auto" className="eulen-answer-citation-title">
                      {citation.document_title}
                    </bdi>
                    {citation.page === null ? null : (
                      <span className="eulen-answer-citation-page">
                        {intl.formatMessage(
                          { id: "answer.citation.page" },
                          // A page locator keeps its own digits (FRONTEND_TECH_STACK.md §5.4).
                          { page: String(citation.page) },
                        )}
                      </span>
                    )}
                  </p>
                  <blockquote className="eulen-answer-citation-quote" dir="auto">
                    {citation.quote}
                  </blockquote>
                </li>
              ))}
            </ol>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
