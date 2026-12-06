import { Brain, Shapes } from "lucide-react";
import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Chip, ChipGroup } from "../chip";
import { Disclosure } from "../disclosure";

// ---------- Who wrote it ----------

/** Who wrote a message in a shared thread (eulen-backend `author_user_id`, named by the group). */
export interface MessageAuthor {
  /** Their name as the group shows it; ignored when `you`. */
  name: string;
  /** Their avatar (`PersonAvatar`), decorative here: the name is beside it. */
  avatar?: ReactNode;
  /** The reader wrote it: "You". */
  you?: boolean | undefined;
}

/**
 * The start of a run of messages by one member of a shared thread: their avatar and name ("You" for
 * the reader). Only in shared threads, and once per run (20-chat.md §5.4, A1).
 */
export function AuthorLine({ author }: { author: MessageAuthor }) {
  const intl = useIntl();
  return (
    <div className="eulen-message-author">
      {author.avatar ? (
        <span className="eulen-message-author-avatar" aria-hidden="true">
          {author.avatar}
        </span>
      ) : null}
      <bdi className="eulen-message-author-name" dir="auto">
        {author.you ? intl.formatMessage({ id: "message.author.you" }) : author.name}
      </bdi>
    </div>
  );
}

// ---------- Skills ----------

/**
 * The skills a message carried (`MessageResponse.skills`, named by `GET /v1/skills`): on the student's
 * message the chips they chose, on an answer a line naming the ones it followed (blueprint §7.5). It
 * states, it does not act.
 */
export function SkillsLine({
  skills,
  chips = false,
}: {
  skills: readonly string[];
  chips?: boolean;
}) {
  const intl = useIntl();
  if (skills.length === 0) return null;
  const label = intl.formatMessage({ id: "message.skills.label" });
  if (chips) {
    return (
      <ChipGroup className="eulen-message-skills" data-chips="" aria-label={label}>
        {skills.map((skill) => (
          <Chip key={skill} variant="outline" size="sm" leadingIcon={<Shapes strokeWidth={2} />}>
            {skill}
          </Chip>
        ))}
      </ChipGroup>
    );
  }
  return (
    <p className="eulen-message-skills" dir="auto">
      <Shapes className="eulen-message-skills-icon" strokeWidth={2} aria-hidden="true" />
      <span>
        {intl.formatMessage(
          { id: "message.skills.followed" },
          { skills: intl.formatList(skills, { type: "conjunction" }) },
        )}
      </span>
    </p>
  );
}

// ---------- Reasoning ----------

export interface MessageReasoning {
  /** The thinking as written so far (`reasoning_content`, or the live turn's reasoning channel). */
  text: string;
  /** Still arriving: the label shimmers and reads "Thinking". */
  streaming?: boolean | undefined;
}

/**
 * Eulen's thinking above its answer, for the turn's author only (eulen-backend §16.5.1): closed by
 * default, its label shimmering while it streams; opened, the thinking in the secondary color, each
 * paragraph in its own direction (20-chat.md §5.4). Whether it is open is the reader's, not stored.
 */
export function ReasoningDisclosure({ reasoning }: { reasoning: MessageReasoning }) {
  const intl = useIntl();
  const paragraphs = reasoning.text.split(/\n{2,}/u).filter((part) => part.trim() !== "");
  return (
    <Disclosure
      className="eulen-message-reasoning"
      icon={<Brain strokeWidth={2} />}
      pending={reasoning.streaming === true}
      label={(open) =>
        intl.formatMessage({
          id: reasoning.streaming
            ? "message.reasoning.streaming"
            : open
              ? "message.reasoning.hide"
              : "message.reasoning.show",
        })
      }
    >
      <div className="eulen-message-reasoning-text">
        {paragraphs.map((paragraph, index) => (
          // Paragraphs are only appended while the thinking streams: their order is their identity.
          // oxlint-disable-next-line react/no-array-index-key
          <p key={index} dir="auto">
            {paragraph}
          </p>
        ))}
      </div>
    </Disclosure>
  );
}
