import { useEffect, useRef } from "react";
import { cssVariables } from "../../lib/layout/css-variables";
import { cue } from "../../lib/sound/sound";
import "./rolling-number.css";

/**
 * A number whose changed digits roll to their new value, the last digit first (09-motion.md,
 * motion.number). It is drawn in the formatter's own digits (Arabic-Indic in Arabic) and keeps its
 * words in place: only the number's digits move, inside a left-to-right run, so a unit or a percent
 * sign sits where the language puts it. On first draw, and with reduced motion, it shows the value at
 * once. The drawing is hidden from assistive technology; the exact value is read instead. Shared by
 * the Bar Chart's summary and the Usage Meter's figures (components/BarChart.md, UsageMeter.md).
 */

/** The ten digits in the formatter's numbering system, so each strip holds the glyphs it will show. */
function digitsOf(formatter: Intl.NumberFormat): string[] {
  const { locale, numberingSystem } = formatter.resolvedOptions();
  const plain = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false });
  return Array.from({ length: 10 }, (_, digit) => plain.format(digit));
}

/**
 * Parts of a number that sit in its left-to-right run: digits and the marks between them. A sign is
 * not one of them: it stays where the language puts it, before the digits in English and at their
 * start, on the right, in Arabic (whose sign carries its own bidi mark).
 */
const NUMBER_PARTS = new Set<Intl.NumberFormatPartTypes>([
  "integer",
  "group",
  "decimal",
  "fraction",
]);

type Token =
  | { kind: "digit"; digit: number; key: string; place: number }
  | { kind: "mark"; text: string; key: string };

interface Segment {
  kind: "number" | "text";
  key: string;
  tokens: Token[];
  text: string;
}

/** The characters of a part, whole (a grapheme each), with the side of the decimal point they sit on. */
interface Character {
  text: string;
  fraction: boolean;
}

function charactersOf(text: string, fraction: boolean): Character[] {
  return Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text),
    ({ segment }) => ({ text: segment, fraction }),
  );
}

/**
 * The formatted value as runs: the number and the words around it, each word kept whole so Arabic
 * letters still join. A digit is keyed by its place from the decimal point (the ones stay the ones as the
 * number grows, and decimals that appear leave the whole part where it is), and is staggered by its
 * place from the end, so the last digit turns first.
 */
function segmentsOf(formatter: Intl.NumberFormat, value: number, digits: string[]): Segment[] {
  const segments: (Segment & { characters: Character[] })[] = [];
  for (const part of formatter.formatToParts(value)) {
    const isNumber = NUMBER_PARTS.has(part.type);
    const fraction = part.type === "decimal" || part.type === "fraction";
    const last = segments.at(-1);
    if (last && (last.kind === "number") === isNumber) {
      last.text += part.value;
      last.characters.push(...charactersOf(part.value, fraction));
    } else {
      const kind = isNumber ? "number" : "text";
      segments.push({
        kind,
        // Counted within its kind, so a sign that appears before the number leaves its digits in place.
        key: `${kind}${segments.filter((segment) => segment.kind === kind).length}`,
        tokens: [],
        text: part.value,
        characters: charactersOf(part.value, fraction),
      });
    }
  }
  for (const segment of segments) {
    if (segment.kind !== "number") continue;
    const whole = segment.characters.filter((character) => !character.fraction).length;
    segment.tokens = segment.characters.map((character, index) => {
      // Whole part: counted back from the decimal point; fraction: counted on from it.
      const key = character.fraction ? `f${index - whole}` : `w${whole - index}`;
      const fromEnd = segment.characters.length - index;
      const digit = digits.indexOf(character.text);
      return digit >= 0
        ? { kind: "digit", digit, key: `${segment.key}:${key}`, place: fromEnd }
        : { kind: "mark", text: character.text, key: `${segment.key}:${key}:${character.text}` };
    });
  }
  return segments;
}

/** A number that changes more often than this is not heard (15-sound.md §4, "never sounded"). */
const QUIET_MS = 1000;

export interface RollingNumberProps {
  value: number;
  formatter: Intl.NumberFormat;
  /**
   * Rolls without its `count` sound: for the numbers beside a surface's main figure, so one change
   * is heard once (15-sound.md §5, one cue per moment).
   */
  silent?: boolean;
  className?: string;
}

export function RollingNumber({ value, formatter, silent = false, className }: RollingNumberProps) {
  const digits = digitsOf(formatter);
  const segments = segmentsOf(formatter, value, digits);
  const previous = useRef<{ value: number; at: number } | null>(null);
  const root = useRef<HTMLSpanElement>(null);

  // After the first draw, a digit place that appears (9 becoming 10) rolls up from zero (bar-chart.css);
  // on the first draw nothing moves.
  useEffect(() => {
    root.current?.setAttribute("data-live", "");
  }, []);

  useEffect(() => {
    const before = previous.current;
    const now = performance.now();
    previous.current = { value, at: now };
    if (silent || !before || before.value === value || now - before.at < QUIET_MS) return;
    cue("count", { emphasis: "subtle", direction: value < before.value ? "back" : "forward" });
  }, [value, silent]);

  return (
    <span ref={root} className={["eulen-rolling-number", className].filter(Boolean).join(" ")}>
      <span className="eulen-visually-hidden">{formatter.format(value)}</span>
      <span className="eulen-rolling-number-drawn" aria-hidden="true">
        {segments.map((segment) =>
          segment.kind === "text" ? (
            <span key={segment.key}>{segment.text}</span>
          ) : (
            <span key={segment.key} className="eulen-rolling-number-run" dir="ltr">
              {segment.tokens.map((token) =>
                token.kind === "mark" ? (
                  <span key={token.key}>{token.text}</span>
                ) : (
                  <span
                    key={token.key}
                    className="eulen-rolling-digit"
                    style={cssVariables({
                      "--rolling-digit": token.digit,
                      "--rolling-place": token.place - 1,
                    })}
                  >
                    <span className="eulen-rolling-strip">
                      {digits.map((glyph) => (
                        <span key={glyph}>{glyph}</span>
                      ))}
                    </span>
                  </span>
                ),
              )}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
