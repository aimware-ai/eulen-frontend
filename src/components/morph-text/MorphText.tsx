import { Fragment, useState } from "react";
import "./morph-text.css";

/** At most this many changed words are staggered (09-motion.md §3, `motion.text`). */
const MAX_STAGGERED = 4;
/** Words are rejoined with the same space they were split on. */
const WORD_SEPARATOR = " ";

function splitWords(text: string): string[] {
  // Spaces only: Arabic letters are never split, because splitting breaks letter joining (09 §4.3).
  return text.split(WORD_SEPARATOR).filter((word) => word.length > 0);
}

/** For each word, its stagger step if it changed, or null if it stayed the same. */
function staggerSteps(words: string[], previous: string[], morphing: boolean): (number | null)[] {
  const steps: (number | null)[] = [];
  let changed = 0;
  for (const [index, word] of words.entries()) {
    if (morphing && previous[index] !== word) {
      steps.push(Math.min(changed, MAX_STAGGERED - 1));
      changed += 1;
    } else {
      steps.push(null);
    }
  }
  return steps;
}

interface MorphTextProps {
  text: string;
  /**
   * The pending shimmer across the drawn words, running until the work settles
   * (src/styles/shimmer.css). Only for work the student started.
   */
  shimmer?: boolean;
}

/**
 * Text that changes in place. Only the words that changed animate in, staggered in reading order; the
 * words that stayed do not move. Assistive technology reads one plain string, never the animated words.
 */
export function MorphText({ text, shimmer = false }: MorphTextProps) {
  const [shown, setShown] = useState({ text, previous: text, generation: 0 });
  if (shown.text !== text) {
    setShown({ text, previous: shown.text, generation: shown.generation + 1 });
  }

  const words = splitWords(text);
  const steps = staggerSteps(words, splitWords(shown.previous), shown.generation > 0);

  return (
    <span className="eulen-morph">
      <span className="eulen-visually-hidden">{text}</span>
      <span
        className="eulen-morph-visual"
        aria-hidden="true"
        data-shimmer={shimmer ? "loop" : undefined}
      >
        {words.map((word, index) => {
          const step = steps[index] ?? null;
          return (
            <Fragment key={`${shown.generation}-${index}`}>
              {index > 0 ? WORD_SEPARATOR : null}
              <span
                className="eulen-morph-word"
                data-changed={step === null ? undefined : ""}
                data-stagger={step ?? undefined}
              >
                {word}
              </span>
            </Fragment>
          );
        })}
      </span>
    </span>
  );
}
