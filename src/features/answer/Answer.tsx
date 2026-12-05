import { lazy, Suspense } from "react";
import type { AnswerProps } from "./types";
import "./answer-shell.css";

const AnswerBody = lazy(() => import("./AnswerBody"));

/**
 * Model output, completed or still streaming, rendered as safe, accessible reading text in either
 * language (FRONTEND_TECH_STACK.md §3.6, §5.2, §8.2). The renderer loads with its own chunk, never with
 * the first screen (§8.1 D); until it has, the answer shows as its plain words, never as nothing.
 *
 * Diagrams are drawn only where `diagrams` judges one, and need an `ApiProvider` above; an answer with
 * none needs no API at all.
 */
export function Answer(props: AnswerProps) {
  return (
    <div
      className="eulen-answer"
      data-reading-text=""
      aria-busy={props.streaming === true || undefined}
    >
      <Suspense fallback={<PlainAnswer content={props.content} />}>
        <AnswerBody {...props} />
      </Suspense>
    </div>
  );
}

/** The answer's words, paragraph by paragraph, while the renderer loads. */
function PlainAnswer({ content }: { content: string }) {
  return (
    <div className="eulen-answer-plain">
      {content
        .split(/\n{2,}/)
        .filter((paragraph) => paragraph.trim() !== "")
        .map((paragraph, index) => (
          // Paragraphs of one text, in order; the list is replaced whole when the renderer arrives.
          // oxlint-disable-next-line react/no-array-index-key
          <p key={index} dir="auto">
            {paragraph}
          </p>
        ))}
    </div>
  );
}
