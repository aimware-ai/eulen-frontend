import { Fragment } from "react";
import { useIntl } from "react-intl";
import "../../../../src/features/answer/answer-shell.css";
import "../../../../src/features/answer/answer.css";
import { isolate } from "../../../../src/lib/i18n/isolate";
import type { CssVariables } from "../../../../src/lib/layout/css-variables";

/** The time from one arriving word to the next. */
export const WORD_MS = 42;

/** Between words, so what is drawn keeps its spaces. */
const SPACE = " ";

/** Where an answer cites a source, as it is written: `[1]`, and what follows it. */
const MARKER = /^(\[(\d+)\])(.*)$/;

const wordsIn = (paragraphs: readonly string[]) =>
  paragraphs.reduce((total, paragraph) => total + paragraph.split(SPACE).length, 0);

/** How long an answer takes to arrive, in milliseconds. */
export const arrivalOf = (paragraphs: readonly string[]) => wordsIn(paragraphs) * WORD_MS;

/** An answer's paragraphs, one arriving after the other. */
export function CitedAnswer({
  paragraphs,
  titles = [],
  arriving = false,
  onOpen,
}: {
  paragraphs: readonly string[];
  titles?: readonly string[];
  arriving?: boolean;
  onOpen?: ((number: number) => void) | undefined;
}) {
  return (
    <div className="eulen-answer" data-reading-text="">
      {paragraphs.map((paragraph, index) => (
        <CitedWords
          key={paragraph}
          text={paragraph}
          titles={titles}
          arriving={arriving}
          from={wordsIn(paragraphs.slice(0, index))}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}

/**
 * A paragraph of an answer as the app draws it, its citations in place, arriving word by word while
 * `arriving`. A citation is a button where pressing it shows its source.
 */
export function CitedWords({
  text,
  titles,
  arriving,
  from = 0,
  onOpen,
}: {
  text: string;
  /** The sources' titles, in the order the answer numbers them. */
  titles: readonly string[];
  arriving: boolean;
  /** How many words arrive before these. */
  from?: number;
  onOpen?: ((number: number) => void) | undefined;
}) {
  const intl = useIntl();
  return (
    <p dir="auto" data-arriving={arriving ? "" : undefined}>
      {text.split(SPACE).map((word, index) => {
        const [, marker, digits, rest] = MARKER.exec(word) ?? [];
        const number = Number(digits);
        return (
          // The words of one paragraph, in order: replaced whole with the next.
          // oxlint-disable-next-line react/no-array-index-key
          <Fragment key={index}>
            {index === 0 ? null : SPACE}
            <span
              className="up-word"
              style={{ "--at": `${(from + index) * WORD_MS}ms` } as CssVariables}
            >
              {marker === undefined ? (
                word
              ) : (
                <>
                  {onOpen === undefined ? (
                    <bdi className="up-cited" dir="auto">
                      {marker}
                    </bdi>
                  ) : (
                    <button
                      type="button"
                      className="eulen-answer-citation"
                      aria-label={intl.formatMessage(
                        { id: "answer.citation.one" },
                        { label: isolate(marker), title: isolate(titles[number - 1] ?? "") },
                      )}
                      onClick={() => onOpen(number)}
                    >
                      <bdi dir="auto">{marker}</bdi>
                    </button>
                  )}
                  {rest}
                </>
              )}
            </span>
          </Fragment>
        );
      })}
    </p>
  );
}
