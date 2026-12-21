import { useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { Button, ButtonLink } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { type ThreadDetail, useThread } from "../conversation";
import { useMe } from "../preferences/usePreferences";
import { useGroupMembers, useStudyGroups } from "../study-groups/useStudyGroups";
import { ChatComposer } from "./ChatComposer";
import { useComposerField } from "./focus";
import { dayPartOf, greetingFor, untilNextPart } from "./greeting";
import { useStartPlace } from "./start-place";
import { keepStudiesNudgeState, missingStudies, studiesNudgeState } from "./studies";

import { useWorkspacePlace } from "./routing";
import { useComposerWriting } from "./writing";
import { useRouterAnchor } from "./WorkspaceRail";
import "./chat.css";

/** The conversation loads with the first thread opened, not with the new chat (§8.1 D). */
const Conversation = lazy(async () => ({ default: (await import("./Conversation")).Conversation }));
/** The studies nudge and the archived thread's banner load only where they are shown (§8.1 D). */
const StudiesNudge = lazy(async () => ({ default: (await import("./StudiesNudge")).StudiesNudge }));
/** Ways to start, for a student with no conversation yet (46-courses.md §7). */
const Starters = lazy(async () => ({ default: (await import("./Starters")).Starters }));
const ArchivedBanner = lazy(async () => ({
  default: (await import("./ArchivedBanner")).ArchivedBanner,
}));

/** Whether a thread could not be read because it is not there for this student (doc 19 §10). */
function isUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === "not_found" || error.status === 404 || error.status === 403)
  );
}

/**
 * The studies nudge on the new chat (20-chat.md §16): offered while the profile lacks the university or
 * the major and the student has not answered it on this device. Decided once, when the profile is known,
 * so the offer does not leave while it is being answered.
 */
function NewChatNudge() {
  const me = useMe().data;
  const field = useComposerField();
  const [offered, setOffered] = useState<boolean | null>(null);
  if (offered === null && me !== undefined) {
    setOffered(missingStudies(me) && studiesNudgeState(me.id) === null);
  }
  if (!offered || me === undefined) return null;
  return (
    <Suspense fallback={null}>
      <StudiesNudge
        me={me}
        onSkip={() => {
          keepStudiesNudgeState(me.id, "skipped");
          setOffered(false);
          // The button that held focus is gone: the composer is where the student goes on.
          field.current?.focus();
        }}
      />
    </Suspense>
  );
}

/**
 * The new chat's opening line (20-chat.md §4.4): one of the lines for the time of day on the student's
 * clock, chosen as the new chat opens and kept while it stays, so it never changes under them; if the
 * page is still open when the next part of the day begins, a line for that part takes its place.
 */
function useGreeting() {
  const [greeting, setGreeting] = useState(() => {
    const now = new Date();
    return { part: dayPartOf(now), line: greetingFor(now) };
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Only a new part of the day changes the line: a clock set back, or a timer that fires early or
    // late, leaves the student's line as it is.
    const check = () => {
      clearTimeout(timer);
      const now = new Date();
      const part = dayPartOf(now);
      setGreeting((current) =>
        part === current.part ? current : { part, line: greetingFor(now) },
      );
      const wait = untilNextPart(now);
      if (wait === null) return;
      // A second past the edge, so the clock is surely in the next part when it is read.
      timer = setTimeout(check, wait + 1000);
    };
    // A device that slept holds its timers; coming back to the page reads the clock again at once.
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return greeting.line;
}

/**
 * The new chat (`/`): Eulen's character and its opening line above the composer, until the first
 * message. The character is ready, and waits on the student while they write (17-character.md §9). It
 * rests with the composer in the column's middle, and what opens in it makes room above and below (§4.2).
 */
function NewChat() {
  const intl = useIntl();
  const writing = useComposerWriting();
  const greeting = useGreeting();
  const content = useRef<HTMLDivElement>(null);
  useStartPlace(content);
  return (
    <div className="eulen-chat-empty">
      <div ref={content} className="eulen-chat-start">
        <StateMessage
          tone="empty"
          headingLevel={2}
          title={intl.formatMessage({ id: greeting })}
          character={writing ? "waiting" : "idle"}
        />
        <NewChatNudge />
        <Suspense fallback={null}>
          <Starters />
        </Suspense>
      </div>
    </div>
  );
}

/** A copy of a shared thread the student no longer has access to: exact as of its day (§9). */
function SnapshotBanner({ detail }: { detail: ThreadDetail }) {
  const intl = useIntl();
  const at = detail.thread.snapshot_at;
  if (detail.thread.snapshot_of_thread_id == null || at == null) return null;
  return (
    <div className="eulen-chat-banner">
      <Banner tone="info">
        {intl.formatMessage(
          { id: "chat.snapshot" },
          {
            date: intl.formatDate(new Date(at), { day: "numeric", month: "long", year: "numeric" }),
          },
        )}
      </Banner>
    </div>
  );
}

/** A thread's place while it opens: three still message shapes, and the words for a screen reader. */
function Loading() {
  const intl = useIntl();
  return (
    <div className="eulen-chat-loading" aria-busy="true">
      <Placeholder variant="conversation" count={3} />
      <output className="eulen-visually-hidden">
        {intl.formatMessage({ id: "chat.thread.opening" })}
      </output>
    </div>
  );
}

/** One thread, in every state it can be in (doc 19 §10, 20-chat.md §9). */
function Thread({
  threadId,
  branch,
  at,
  onGoDeeper,
  onDetail,
}: {
  threadId: string;
  branch: string | null;
  at: string | null;
  onGoDeeper: (question: string) => void;
  onDetail: (detail: ThreadDetail | undefined) => void;
}) {
  const intl = useIntl();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const thread = useThread(threadId, branch);
  const groupId = thread.data?.thread.study_group_id ?? null;
  const groups = useStudyGroups();
  const members = useGroupMembers(groupId);
  const group =
    groupId === null ? null : (groups.data?.find((each) => each.id === groupId) ?? null);

  useEffect(() => onDetail(thread.data), [thread.data, onDetail]);

  // A branch that no longer resolves (its message was hidden) falls back to the present, in place.
  const lostBranch = branch !== null && thread.isError && isUnavailable(thread.error);
  useEffect(() => {
    if (lostBranch) void navigate({ to: "/chat/$threadId", params: { threadId }, replace: true });
  }, [lostBranch, navigate, threadId]);

  if (thread.data === undefined) {
    if (thread.isPending || lostBranch) return <Loading />;
    if (isUnavailable(thread.error)) {
      return (
        <div className="eulen-chat-state">
          <StateMessage
            tone="unavailable"
            character="failed"
            title={intl.formatMessage({ id: "chat.thread.unavailable" })}
            description={intl.formatMessage({ id: "chat.thread.unavailable.description" })}
            action={
              <ButtonLink href="/" render={renderLink} variant="outline">
                {intl.formatMessage({ id: "rail.newChat" })}
              </ButtonLink>
            }
          />
        </div>
      );
    }
    return (
      <div className="eulen-chat-state">
        <StateMessage
          tone="failure"
          character="failed"
          title={intl.formatMessage({ id: "chat.thread.failed" })}
          action={
            <Button variant="outline" onClick={() => void thread.refetch()}>
              {intl.formatMessage({ id: "chat.tryAgain" })}
            </Button>
          }
          reference={thread.error instanceof ApiError ? thread.error.correlationId : null}
        />
      </div>
    );
  }

  return (
    <Suspense fallback={<Loading />}>
      <SnapshotBanner detail={thread.data} />
      {thread.data.thread.archived_at === null ? null : (
        // Its own boundary: loading it never takes the conversation back to its placeholder.
        <Suspense fallback={null}>
          <ArchivedBanner thread={thread.data.thread} />
        </Suspense>
      )}
      <Conversation
        threadId={threadId}
        detail={thread.data}
        branch={branch}
        group={group}
        members={members.data ?? []}
        onGoDeeper={onGoDeeper}
        openAt={at}
      />
    </Suspense>
  );
}

/**
 * Chat (20-chat.md): the conversation in one reading column, with the composer floating at its foot,
 * and in the column's middle on a new chat. The composer stays mounted from the new chat to the thread
 * its first message makes, so the student's focus and the answer starting to stream are not redrawn,
 * and it travels between the two places rather than appearing in the other.
 */
export function ChatScreen() {
  const intl = useIntl();
  const place = useWorkspacePlace();
  const [detail, setDetail] = useState<ThreadDetail | undefined>(undefined);
  const [research, setResearch] = useState<{ open: boolean; question: string | null }>({
    open: false,
    question: null,
  });
  const shownDetail =
    place.threadId !== null && detail?.thread.id === place.threadId ? detail : undefined;
  const me = useMe().data;
  const groups = useStudyGroups().data;
  // A reader in a shared thread they did not start (24-study-groups.md G11): what they can do is said
  // where the field would be, rather than learned from a refusal.
  const sharedGroupId = shownDetail?.thread.study_group_id ?? null;
  const readOnly =
    sharedGroupId !== null &&
    me !== undefined &&
    shownDetail?.thread.creator_user_id !== me.id &&
    groups?.find((group) => group.id === sharedGroupId)?.role === "reader";

  return (
    // A new chat holds itself and the composer together in the middle of the column; the first message
    // settles the composer at the conversation's foot, and a new chat raises it again (20-chat.md §4.2).
    <div className="eulen-chat" data-start={place.threadId === null ? "" : undefined}>
      <div className="eulen-chat-headroom" aria-hidden="true" />
      <div className="eulen-chat-conversation">
        {place.threadId === null ? (
          <NewChat />
        ) : (
          <Thread
            threadId={place.threadId}
            branch={place.branch}
            at={place.at}
            onGoDeeper={(question) => setResearch({ open: true, question })}
            onDetail={setDetail}
          />
        )}
      </div>
      {readOnly ? (
        <p className="eulen-chat-read-only">{intl.formatMessage({ id: "groups.readOnly" })}</p>
      ) : (
        <ChatComposer
          threadId={place.threadId}
          detail={shownDetail}
          branch={place.branch}
          research={research}
          onResearchChange={setResearch}
        />
      )}
      <div className="eulen-chat-rise" aria-hidden="true" />
    </div>
  );
}
