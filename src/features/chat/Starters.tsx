import {
  BookMarked,
  FileUp,
  FlaskConical,
  FileCheck,
  GalleryVerticalEnd,
  ListChecks,
  Presentation,
  Search,
  Speech,
} from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { ActionCard } from "../../components/action-card";
import { toast } from "../../components/toast/toast";
import type { MessageId } from "../../lib/i18n/messages";
import { pickerAccept, useAttachmentCapabilities } from "../attachments";
import { useUsage } from "../capabilities";
import { useThreads } from "../conversation";
import {
  type Draft,
  NEW_DRAFT,
  TEACH_BACK,
  useDraft,
  useDraftActions,
  useUploads,
} from "../drafts";
import type { Role } from "../preferences";
import { useMe } from "../preferences/usePreferences";
import { useRouterAnchor } from "./anchor";
import { useComposerField } from "./focus";

/** A way to start: words for the draft, after a file where it needs one. */
interface Starter {
  id: string;
  title: MessageId;
  icon: ReactNode;
  text: MessageId;
  file: boolean;
  /** The way of working it starts, chosen for the message. */
  skills?: Draft["skills"];
}

/** What each role comes to do: a student learns from a lecture, a lecturer examines on it. */
const STARTERS: Record<Role, readonly Starter[]> = {
  student: [
    {
      id: "lecture",
      title: "chat.starters.lecture",
      icon: <FileUp strokeWidth={2} />,
      text: "chat.starters.lecture.text",
      file: true,
    },
    {
      id: "topic",
      title: "chat.starters.topic",
      icon: <BookMarked strokeWidth={2} />,
      text: "chat.starters.topic.text",
      file: false,
    },
  ],
  lecturer: [
    {
      id: "questions",
      title: "chat.starters.questions",
      icon: <FileUp strokeWidth={2} />,
      text: "chat.starters.questions.text",
      file: true,
    },
    {
      id: "exam",
      title: "chat.starters.exam",
      icon: <ListChecks strokeWidth={2} />,
      text: "chat.starters.exam.text",
      file: false,
    },
    {
      id: "plan",
      title: "chat.starters.plan",
      icon: <Presentation strokeWidth={2} />,
      text: "chat.starters.plan.text",
      file: false,
    },
  ],
  researcher: [
    {
      id: "paper",
      title: "chat.starters.paper",
      icon: <FileUp strokeWidth={2} />,
      text: "chat.starters.paper.text",
      file: true,
    },
    {
      id: "evidence",
      title: "chat.starters.evidence",
      icon: <Search strokeWidth={2} />,
      text: "chat.starters.evidence.text",
      file: false,
    },
    {
      id: "design",
      title: "chat.starters.design",
      icon: <FlaskConical strokeWidth={2} />,
      text: "chat.starters.design.text",
      file: false,
    },
  ],
};

/**
 * What each role comes to do in a course they chose (CR10): a student practises, has their own
 * work checked or explains a topic back; a lecturer examines and teaches it.
 * Courses are not for a researcher.
 */
const COURSE_STARTERS: Record<Role, readonly Starter[]> = {
  student: [
    {
      id: "quiz",
      title: "chat.starters.quiz",
      icon: <ListChecks strokeWidth={2} />,
      text: "chat.starters.quiz.text",
      file: false,
    },
    {
      id: "check",
      title: "chat.starters.check",
      icon: <FileCheck strokeWidth={2} />,
      text: "chat.starters.check.text",
      file: true,
    },
    {
      id: "teach",
      title: "chat.starters.teach",
      icon: <Speech strokeWidth={2} />,
      text: "chat.starters.teach.text",
      file: false,
      skills: TEACH_BACK,
    },
  ],
  lecturer: [
    {
      id: "exam",
      title: "chat.starters.exam",
      icon: <ListChecks strokeWidth={2} />,
      text: "chat.starters.exam.course.text",
      file: false,
    },
    {
      id: "questions",
      title: "chat.starters.questions",
      icon: <FileUp strokeWidth={2} />,
      text: "chat.starters.questions.text",
      file: true,
    },
    {
      id: "plan",
      title: "chat.starters.plan",
      icon: <Presentation strokeWidth={2} />,
      text: "chat.starters.plan.course.text",
      file: false,
    },
  ],
  researcher: [],
};

/**
 * Ways to start, on the new chat of someone with no conversation yet (46-courses.md §7), by what they do:
 * a student adds their last lecture for its three main ideas, has a topic from their major explained, or
 * writes three things they remember as flashcards; a lecturer writes an exam or plans a lecture; a
 * researcher reads a paper, sees the evidence or tests a design. A starter writes into the new chat's
 * draft (a file and the words) and leaves the sending to them; nothing is spent until they press Send.
 * What a free answer covers is said plainly where it applies.
 *
 * With a course chosen for the message, the ways to start are that course's, for a returning student as
 * for a new one (CR10): they come with the choice and leave with it.
 */
export function Starters() {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  const me = useMe().data;
  const threads = useThreads();
  const usage = useUsage().data;
  const registry = useAttachmentCapabilities().data;
  const uploads = useUploads();
  const actions = useDraftActions();
  const field = useComposerField();
  const renderLink = useRouterAnchor();
  const picker = useRef<HTMLInputElement>(null);

  // Decided once, when what they have is known, so the starters never leave while being read.
  const [offered, setOffered] = useState<boolean | null>(null);
  if (offered === null && threads.data !== undefined && usage !== undefined) {
    setOffered(threads.data.pages[0]?.threads.length === 0);
  }
  const inCourse = useDraft(NEW_DRAFT).scope?.kind === "course";
  if ((offered !== true && !inCourse) || me === undefined || usage === undefined) return null;

  const free = usage.free_allowance;
  // An Idle account whose one free answer is used can still write flashcards; nothing else answers.
  const answers = free === null || !free.session_used;

  /** Puts words into the new chat's draft (only if it holds none) and takes the student to it. */
  const write = (text: string, skills: Draft["skills"] = {}) => {
    actions.update(NEW_DRAFT, (current) =>
      current.text.trim() === ""
        ? { ...current, text, skills: { ...current.skills, ...skills } }
        : current,
    );
    requestAnimationFrame(() => field.current?.focus());
  };

  // The profile is always whole by here (setup asks for the role first); this only settles the type.
  const role = me.role ?? "student";
  // Writing flashcards costs nothing and is a student's way to study: with no answer left, anyone
  // else has nothing here to start with.
  const cards = role === "student";
  if (!answers && !cards) return null;
  const starters = inCourse ? COURSE_STARTERS[role] : STARTERS[role];
  // Remembering three things is a first way in; a course chosen by a returning student is past it.
  const remember = cards && offered === true && (!inCourse || !answers);
  if (!remember && (!answers || starters.length === 0)) return null;

  const major = cards ? (me.major?.name ?? null) : null;
  const titleOf = (starter: Starter) =>
    starter.id === "topic" && major !== null ? t("chat.starters.topic.major") : t(starter.title);
  const textOf = (starter: Starter) =>
    starter.id === "topic" && major !== null
      ? t("chat.starters.topic.textMajor", { major })
      : t(starter.text);
  const withFile = starters.find((starter) => starter.file);
  const note =
    free === null
      ? null
      : t(
          !cards || (inCourse && !free.session_used)
            ? "chat.starters.freeUnused.work"
            : free.session_used
              ? "chat.starters.freeUsed"
              : "chat.starters.freeUnused",
        );

  return (
    <section className="eulen-starters" aria-labelledby="eulen-starters-title">
      <h3 className="eulen-visually-hidden" id="eulen-starters-title">
        {t("chat.starters.title")}
      </h3>
      <div className="eulen-starters-cards">
        {answers
          ? starters.map((starter) => (
              <ActionCard
                key={starter.id}
                size="sm"
                preview={starter.icon}
                {...(starter.file
                  ? {
                      disabled: registry === undefined,
                      onClick: () => picker.current?.click(),
                    }
                  : { onClick: () => write(textOf(starter), starter.skills) })}
              >
                {titleOf(starter)}
              </ActionCard>
            ))
          : null}
        {remember ? (
          <ActionCard
            size="sm"
            preview={<GalleryVerticalEnd strokeWidth={2} />}
            href="/cards/new?start=remember"
            render={renderLink}
          >
            {t("chat.starters.remember")}
          </ActionCard>
        ) : null}
      </div>
      {note === null ? null : <p className="eulen-starters-note">{note}</p>}
      <input
        ref={picker}
        type="file"
        hidden
        accept={registry === undefined ? undefined : pickerAccept(registry.accepted)}
        onChange={(event) => {
          const chosen = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = "";
          if (chosen.length === 0) return;
          const maximum = uploads.attach(NEW_DRAFT, chosen);
          if (maximum !== null) {
            toast({
              status: "failure",
              title: intl.formatMessage({ id: "attachment.tooMany" }, { count: maximum }),
            });
            return;
          }
          if (withFile !== undefined) write(textOf(withFile));
        }}
      />
    </section>
  );
}
