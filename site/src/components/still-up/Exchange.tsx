import { useState } from "react";
import { useIntl } from "react-intl";
import { FollowUps } from "../../../../src/components/follow-ups";
import { TurnStatus } from "../../../../src/components/message/TurnStatus";
import "../../../../src/components/message/message.css";
import { SourceList } from "../../../../src/components/source/SourceList";
import { CitedWords } from "./CitedWords";
import type { PageQuestion } from "./words";

/** Not asked yet, looking for the answer, the answer arriving, and all of it there. */
export type Phase = "waiting" | "looking" | "answering" | "done";

export interface CitedPassage {
  title: string;
  page: number;
  quote: string;
}

/**
 * One question and its answer, as the app's chat draws them (`src/features/chat/Conversation.tsx`): the
 * status line, the sources and the questions to ask next are the app's own components, and the two
 * messages its markup and styles, without the renderer and menus a real thread needs.
 */
export function Exchange({
  asked,
  phase,
  spoken,
  source,
  next,
  onAsk,
  onOpen,
}: {
  asked: PageQuestion;
  phase: Phase;
  /** Whether the visitor asked, so assistive technology reads the answer out. */
  spoken: boolean;
  /** The passage the answer cites, or null when the page doesn't say. */
  source: CitedPassage | null;
  next: readonly PageQuestion[];
  onAsk: (question: PageQuestion) => void;
  /** Points to the cited passage on the page. */
  onOpen: () => void;
}) {
  const intl = useIntl();
  /** The question whose answer's sources are open: each answer starts with them closed, as in the app. */
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <>
      <div
        key={asked.id}
        className="up-show-thread"
        role="log"
        aria-live={spoken ? "polite" : "off"}
      >
        <div className="eulen-message" data-author="student">
          <div className="eulen-message-bubble" dir="auto">
            {asked.ask}
          </div>
        </div>
        {phase === "looking" ? (
          <TurnStatus
            label={intl.formatMessage({ id: "chat.status.sources" })}
            character="working"
          />
        ) : null}
        {phase === "answering" || phase === "done" ? (
          <div className="eulen-message" data-author="eulen">
            <div className="eulen-answer" data-reading-text="">
              <CitedWords
                text={asked.answer}
                titles={source === null ? [] : [source.title]}
                arriving={phase === "answering"}
                onOpen={onOpen}
              />
            </div>
          </div>
        ) : null}
      </div>
      {phase === "done" ? (
        <div className="up-show-after">
          {source === null ? null : (
            <SourceList
              sources={[{ id: asked.id, label: intl.formatNumber(1), ...source }]}
              onOpen={onOpen}
              expanded={opened === asked.id}
              onExpandedChange={(open) => setOpened(open ? asked.id : null)}
            />
          )}
          <FollowUps
            questions={next.map((item) => item.ask)}
            onAsk={(question) => {
              const item = next.find((each) => each.ask === question);
              if (item !== undefined) onAsk(item);
            }}
          />
        </div>
      ) : null}
    </>
  );
}
