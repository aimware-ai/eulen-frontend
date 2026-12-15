import { type ReactNode, useMemo } from "react";
import { useIntl } from "react-intl";
import { RollingNumber } from "../rolling-number";
import "./facts.css";

/**
 * Facts: labeled facts about one thing, read at a glance (docs/design/components/Facts.md), as a
 * description list. `rows` sets each label beside its value, and above it where the list is narrow;
 * `figures` sets a few numbers large, each under its label. A number is written in the interface's
 * digits and, when it changes while shown, its changed digits roll (motion.number). Silent.
 */

export type FactsLayout = "rows" | "figures";

export interface Fact {
  /** Stable while the fact is shown, so a changing number rolls rather than being redrawn. */
  id: string;
  /** What the value is ("Schedule", "Members"), a whole catalog message. */
  label: string;
  /**
   * The value. A number is written by `format` in the interface's digits; words, dates and links are
   * shown as given, already in the interface's language.
   */
  value: ReactNode;
  /** How a number value is written ("1,204", "12.5 credits"). Ignored for any other value. */
  format?: Intl.NumberFormatOptions | undefined;
  /**
   * The value's direction: `auto` for words someone wrote (a name, a title), so each resolves its own;
   * `ltr` for a code or an address that reads left to right in either language (a time zone, a DOI).
   * The interface's own words need neither. Either way the value stays at the start of its column in
   * the page's direction.
   */
  dir?: "auto" | "ltr" | undefined;
}

export interface FactsProps {
  /** In reading order. A fact that does not apply is left out with `null` or `false`. */
  facts: readonly (Fact | null | false)[];
  /** Default `rows`. */
  layout?: FactsLayout | undefined;
  /** Names the list where the page around it does not (one plan's facts among several). */
  "aria-label"?: string | undefined;
  className?: string | undefined;
}

/** A number in the interface's digits, rolling when it changes; anything else as given. */
function FactValue({ value, format }: Pick<Fact, "value" | "format">) {
  const intl = useIntl();
  const formatter = useMemo(
    () => new Intl.NumberFormat(intl.locale, format),
    [intl.locale, format],
  );
  if (typeof value !== "number" || !Number.isFinite(value)) return value;
  // One fact among several is not a moment of its own: the page that changed it is heard instead.
  return <RollingNumber value={value} formatter={formatter} silent />;
}

export function Facts({ facts, layout = "rows", "aria-label": ariaLabel, className }: FactsProps) {
  const shown = facts.filter((fact): fact is Fact => fact !== null && fact !== false);
  if (shown.length === 0) return null;
  return (
    <dl
      className={["eulen-facts", className].filter(Boolean).join(" ")}
      data-layout={layout}
      aria-label={ariaLabel}
    >
      {shown.map((fact) => (
        <div key={fact.id} className="eulen-fact">
          {/* Each label and value takes its direction from its own words in a span of its own, so the
              cell keeps the page's: a value read left to right still sits at the start of its column. */}
          <dt className="eulen-fact-label">
            <span dir="auto">{fact.label}</span>
          </dt>
          <dd className="eulen-fact-value">
            {fact.dir ? (
              <span dir={fact.dir}>
                <FactValue value={fact.value} format={fact.format} />
              </span>
            ) : (
              <FactValue value={fact.value} format={fact.format} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
