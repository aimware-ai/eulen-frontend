import type { ReactNode, Ref } from "react";
import "./truth.css";

export interface TruthProps {
  /** What is so, as a sentence. */
  children: ReactNode;
  /** The sentence itself, which takes the keyboard once an act has changed it. */
  sentenceRef?: Ref<HTMLHeadingElement>;
  /** More about it, quieter. */
  more?: ReactNode;
  /** What can be done about it. Not shown while one of them is being written below. */
  acts?: ReactNode;
  /** The act being written, in place under what it changes. */
  writing?: ReactNode;
}

/** Something that is true now, said in a sentence, with what can be done about it at its end. */
export function Truth({ children, sentenceRef, more, acts, writing }: TruthProps) {
  return (
    <section className="admin-truth">
      <div className="admin-truth-row">
        <div className="admin-truth-words">
          <h2 ref={sentenceRef} tabIndex={sentenceRef === undefined ? undefined : -1}>
            {children}
          </h2>
          {more ? <div className="admin-truth-more">{more}</div> : null}
        </div>
        {/* Kept while one is written, so the keyboard can come back to the button that opened it. */}
        {acts ? (
          <div className="admin-truth-acts" hidden={Boolean(writing)}>
            {acts}
          </div>
        ) : null}
      </div>
      {writing}
    </section>
  );
}
