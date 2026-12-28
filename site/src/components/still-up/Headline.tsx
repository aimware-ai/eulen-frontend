import type { ReactNode } from "react";
import type { SiteLocale } from "../../locales";
import { penMark } from "../pen-marks/pen-mark";
import { EyeWord } from "./EyeWord";
import type { EyeRig } from "./rig";
import { WORD_SHAPES } from "./word-shapes";

/** In the words' files, where the eyes stand in a headline, and where its lines break. */
const EYES = "{}";
const BREAK = "|";

/** A headline as it is said: the eyes' letters in place, on one line. */
export function headlineText(text: string, locale: SiteLocale): string {
  return text.replaceAll(EYES, WORD_SHAPES[locale].text).replaceAll(BREAK, " ");
}

/** A headline's lines, each the text around the eyes, if they stand in it. */
export function headlineLines(text: string): readonly { before: string; after: string | null }[] {
  return text.split(BREAK).map((line) => {
    const at = line.indexOf(EYES);
    if (at < 0) return { before: line, after: null };
    return { before: line.slice(0, at), after: line.slice(at + EYES.length) };
  });
}

/**
 * A headline in the page's display type, whose eyes are alive. Assistive technology reads its words once,
 * whole; what is drawn is hidden from it.
 */
export function Headline({
  level = 2,
  id,
  text,
  locale,
  eyes,
  className,
  children,
  pen,
}: {
  level?: 1 | 2;
  id: string;
  text: string;
  locale: SiteLocale;
  eyes: EyeRig | null;
  className?: string;
  /** Drawn in place of the plain lines (the hero's falling letters). */
  children?: ReactNode;
  /** The line whose first word the pen underlines, on a scene that has one (PenMarks.tsx). */
  pen?: number;
}) {
  const Tag = level === 1 ? "h1" : "h2";
  return (
    <Tag id={id} className={className === undefined ? "up-display" : `up-display ${className}`}>
      <span className="up-said">{headlineText(text, locale)}</span>
      <span aria-hidden="true">
        {children ??
          headlineLines(text).map((line, index) => (
            <span key={`${line.before}${line.after ?? ""}`} className="up-line">
              {index === pen ? <Underlined text={line.before} /> : line.before}
              {line.after === null ? null : (
                <>
                  <EyeWord locale={locale} eyes={eyes} />
                  {line.after}
                </>
              )}
            </span>
          ))}
      </span>
    </Tag>
  );
}

/** A line whose first word the pen underlines. */
function Underlined({ text }: { text: string }) {
  const end = text.indexOf(" ");
  return (
    <>
      <span {...penMark("underline", { delay: 350, scale: 2.6 })}>{text.slice(0, end)}</span>
      {text.slice(end)}
    </>
  );
}
