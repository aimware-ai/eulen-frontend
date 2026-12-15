import { useIntl } from "react-intl";
import { cue, soundInput } from "../../lib/sound/sound";
import "./source.css";

/** Between the parts, so its name reads as words; the flex layout draws no gap from it. */
const SPACE = " ";

export interface SourceChipProps {
  /** The source's title. */
  title: string;
  /** The number the answer cites it by ("2"), as written. */
  label?: string | undefined;
  /** Its page, where it has one. */
  page?: number | null | undefined;
  /** Opens the source at its passage. */
  onOpen: () => void;
}

/**
 * A source named in a line of text, as a small chip that opens its passage (12-design-system.md §8,
 * "Inline citation / source chip"): its number in the evidence color, its title cut short, its page.
 * Pointing at it or focusing it lights it in the evidence accent; opening it plays `open`, subtle.
 */
export function SourceChip({ title, label, page, onOpen }: SourceChipProps) {
  const intl = useIntl();
  return (
    <button
      type="button"
      className="eulen-source-chip"
      onClick={(event) => {
        cue("open", { input: soundInput(event), emphasis: "subtle" });
        onOpen();
      }}
    >
      {label === undefined ? null : (
        <span className="eulen-source-number" dir="auto">
          {label}
        </span>
      )}
      {SPACE}
      <bdi className="eulen-source-chip-title" dir="auto">
        {title}
      </bdi>
      {SPACE}
      {page === undefined || page === null ? null : (
        <span className="eulen-source-page">
          {intl.formatMessage({ id: "source.page" }, { page: String(page) })}
        </span>
      )}
    </button>
  );
}
