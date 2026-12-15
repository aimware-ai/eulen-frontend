import "./placeholder.css";

/**
 * - `lines`: a paragraph's place (`count` lines, the last one short).
 * - `rows`: a list's place, one 44 px row per `count` (a thread list loading).
 * - `conversation`: a conversation's place, `count` exchanges of a short message at the inline end and
 *   an answer of a few lines.
 * - `block`: a picture's place, at `ratio` (width over height).
 */
export type PlaceholderVariant = "lines" | "rows" | "conversation" | "block";

export interface PlaceholderProps {
  variant: PlaceholderVariant;
  /** Lines, rows or exchanges. Default 3. */
  count?: number | undefined;
  /** For `block`: width over height. Default 4 / 3. */
  ratio?: number | undefined;
  className?: string | undefined;
}

/** Widths that vary the way text does, fixed so the placeholder is the same on every render. */
const LINE_WIDTHS = ["100%", "94%", "97%", "88%", "92%"];

function Lines({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <span
          // The lines never reorder: their index is their identity.
          // oxlint-disable-next-line react/no-array-index-key
          key={index}
          className="eulen-placeholder-line"
          style={{
            inlineSize:
              index === count - 1 && count > 1 ? "62%" : LINE_WIDTHS[index % LINE_WIDTHS.length],
          }}
        />
      ))}
    </>
  );
}

/**
 * Holds the place of content that is loading, in its shape, so nothing moves when it arrives
 * (components/Placeholder.md; CLS budget, FRONTEND_TECH_STACK.md §8.1). It is still: no shimmer, since
 * a held place is not work the student watches (L5), and the surface around it says it is loading in
 * words (`aria-busy`, a status). Decorative and silent. Never used for a streamed answer, which shows
 * as it arrives (08-interaction.md §6).
 */
export function Placeholder({ variant, count = 3, ratio = 4 / 3, className }: PlaceholderProps) {
  const classes = ["eulen-placeholder", className].filter(Boolean).join(" ");
  if (variant === "block") {
    return (
      <div
        className={classes}
        data-variant="block"
        aria-hidden="true"
        style={{ aspectRatio: String(ratio) }}
      />
    );
  }
  return (
    <div className={classes} data-variant={variant} aria-hidden="true">
      {variant === "lines" ? <Lines count={count} /> : null}
      {variant === "rows"
        ? Array.from({ length: count }, (_, index) => (
            // oxlint-disable-next-line react/no-array-index-key
            <span key={index} className="eulen-placeholder-row">
              <span
                className="eulen-placeholder-line"
                style={{ inlineSize: LINE_WIDTHS[(index + 2) % LINE_WIDTHS.length] }}
              />
            </span>
          ))
        : null}
      {variant === "conversation"
        ? Array.from({ length: count }, (_, index) => (
            // oxlint-disable-next-line react/no-array-index-key
            <span key={index} className="eulen-placeholder-exchange">
              <span className="eulen-placeholder-bubble" />
              <span className="eulen-placeholder-answer">
                <Lines count={3 + (index % 2)} />
              </span>
            </span>
          ))
        : null}
    </div>
  );
}
