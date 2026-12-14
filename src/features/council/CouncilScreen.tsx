import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { type RefObject, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Banner } from "../../components/banner";
import { Button, ButtonLink } from "../../components/button";
import { Composer, type ComposerSkill } from "../../components/composer";
import {
  type SkillCategory,
  SkillsControl,
  ThinkingControl,
  type ThinkingLevel,
} from "../../components/composer-controls";
import { PagedList } from "../../components/paged-list";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { ApiError, RequestKey, useApiClient } from "../../lib/api";
import { isPlainClick } from "../../lib/layout/click";
import { useOnline } from "../../lib/network/online";
import { surfaceAccess, useCapabilities } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { UnverifiedBanner } from "../chat/UnverifiedBanner";
import { useThreadDetail } from "../conversation";
import { useMe, useSetAccountPreference } from "../preferences/usePreferences";
import { useSkillLibrary } from "../skills";
import { type CouncilSummary, startSession } from "./api";
import { CouncilI18n } from "./CouncilI18n";
import { clearDraft, useCouncilDraft } from "./draft";
import type { MessageId } from "./messages";
import { flattenSessions, SESSIONS_KEY, sessionKey, useSessions } from "./queries";
import { statusOf } from "./words";
import "./council.css";

/** A row's height before it is measured: the question's two lines, its details and padding. */
const ROW_ESTIMATE = 84;

export interface CouncilScreenProps {
  /** A conversation whose recent messages go with the question (`?thread=`, K4), or null. */
  threadId: string | null;
  /** Removes the conversation from the address, and so from the question. */
  onRemoveThread: () => void;
}

/** Council's landing (30-council-and-tasks.md §5.1): the question first, then the past sessions. */
export function CouncilScreen(props: CouncilScreenProps) {
  return (
    <CouncilI18n>
      <CouncilPage {...props} />
    </CouncilI18n>
  );
}

function CouncilPage({ threadId, onRemoveThread }: CouncilScreenProps) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const renderLink = useRouterAnchor();
  const scroller = useRef<HTMLDivElement>(null);
  const capabilities = useCapabilities();
  const access = surfaceAccess(capabilities.data, "council");
  const sessions = useSessions(access !== undefined);
  const rows = flattenSessions(sessions.data);

  // The plan could not be read: say so, never guess that Council is not the student's.
  if (capabilities.isError && access === undefined) {
    return (
      <div className="eulen-settings-page eulen-council-page">
        <div className="eulen-council-column">
          <StateMessage
            tone="failure"
            title={t("council.planFailed")}
            reference={
              capabilities.error instanceof ApiError ? capabilities.error.correlationId : null
            }
            headingLevel={2}
            action={
              <Button variant="outline" onClick={() => void capabilities.refetch()}>
                {t("council.tryAgain")}
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  if (capabilities.isPending || (access !== "entitled" && sessions.isPending)) {
    return (
      <div className="eulen-settings-page eulen-council-page">
        <div className="eulen-council-column">
          <Placeholder variant="block" />
          <Placeholder variant="rows" count={4} />
        </div>
      </div>
    );
  }

  // Another plan, and nothing of the student's here: say so, rather than an empty Council (C9).
  if (access === "none" && rows.length === 0) {
    return (
      <div className="eulen-settings-page eulen-council-page">
        <div className="eulen-council-column">
          <StateMessage
            tone="unavailable"
            title={t("council.notInPlan.title")}
            description={t("council.notInPlan.body")}
            headingLevel={2}
            action={
              <ButtonLink href="/plans" render={renderLink} variant="outline">
                {t("composerControls.seePlans")}
              </ButtonLink>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div ref={scroller} className="eulen-settings-page eulen-council-page">
      <div className="eulen-council-column">
        {access === "entitled" ? (
          <Ask threadId={threadId} onRemoveThread={onRemoveThread} />
        ) : (
          <Banner
            tone="info"
            action={
              <ButtonLink href="/plans" render={renderLink} variant="outline" size="sm">
                {t("composerControls.seePlans")}
              </ButtonLink>
            }
          >
            {t("council.dormant")}
          </Banner>
        )}
        <Past scroller={scroller} sessions={sessions} rows={rows} />
      </div>
    </div>
  );
}

/** The question, with Council's own Thinking and the skills (§5.1). */
function Ask({ threadId, onRemoveThread }: CouncilScreenProps) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const online = useOnline();
  const me = useMe().data;
  const capabilities = useCapabilities().data;
  const library = useSkillLibrary().data;
  const setThinking = useSetAccountPreference("council_reasoning_default");
  const thread = useThreadDetail(threadId);
  const [draft, setDraft] = useCouncilDraft();
  const [sending, setSending] = useState(false);
  // One key per question while its outcome is unknown: Try again can never convene Council twice, and
  // after the server refused, it is a real second attempt (`RequestKey`).
  const key = useRef(new RequestKey());

  const levels = useMemo<ThinkingLevel[]>(() => {
    if (capabilities === undefined) return [];
    return capabilities.reasoning.levels.map((id) => {
      const label = `composerControls.thinking.level.${id}`;
      const known = intl.messages[label] !== undefined;
      return {
        id,
        // A level with no words yet shows the backend's identifier rather than a guessed name (R2).
        label: known ? intl.formatMessage({ id: label }) : id,
        ...(known ? { description: intl.formatMessage({ id: `${label}.description` }) } : {}),
        locked: !capabilities.capabilities.reasoning_levels.includes(id),
      };
    });
  }, [capabilities, intl]);

  const categories = useMemo<SkillCategory[]>(
    () =>
      (library?.categories ?? []).map((category) => ({
        id: category.id,
        name: category.name,
        skills: category.skills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          description: skill.description,
        })),
      })),
    [library],
  );
  const chosenSkills: ComposerSkill[] = categories.flatMap((category) => {
    const skill = category.skills.find((option) => option.id === draft.skills[category.id]);
    return skill === undefined
      ? []
      : [
          {
            id: skill.id,
            label: skill.name,
            onRemove: () =>
              setDraft((current) => ({
                ...current,
                skills: { ...current.skills, [category.id]: null },
              })),
          },
        ];
  });

  const send = () => {
    const question = draft.text.trim();
    if (question === "" || sending) return;
    const skills = Object.values(draft.skills).filter(
      (skill): skill is string => typeof skill === "string",
    );
    setSending(true);
    const requestKey = key.current.for(JSON.stringify([threadId, question, skills]));
    startSession(client, { question, threadId, skills }, requestKey).then(
      (session) => {
        key.current.done();
        clearDraft();
        setDraft(() => ({ text: "", skills: {} }));
        queryClient.setQueryData(sessionKey(session.id), session);
        void queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
        void navigate({ to: "/council/$sessionId", params: { sessionId: session.id } });
      },
      (error: unknown) => {
        key.current.failed(error);
        setSending(false);
        toast(failureToast(error, intl, t("council.start.failed"), send, "council-start"));
      },
    );
  };

  // The conversation's title once read; "this conversation" when it has none yet or cannot be read.
  const threadTitle =
    threadId === null
      ? null
      : thread.data !== undefined
        ? (thread.data.thread.title ?? t("council.about.untitled"))
        : thread.isError
          ? t("council.about.untitled")
          : null;
  const unverified = me !== undefined && !me.email_verified;
  const level = me?.council_reasoning_default ?? capabilities?.reasoning.default ?? "";

  return (
    <section className="eulen-council-ask" aria-labelledby="eulen-council-ask">
      <h2 className="eulen-council-heading" id="eulen-council-ask">
        {t("council.ask.label")}
      </h2>
      <p className="eulen-council-muted">{t("council.how")}</p>
      {unverified ? <UnverifiedBanner email={me.email} /> : null}
      <Composer
        value={draft.text}
        onValueChange={(text) => setDraft((current) => ({ ...current, text }))}
        onSend={send}
        label={t("council.ask.label")}
        placeholder={t("council.ask.placeholder")}
        offline={!online}
        skills={chosenSkills}
        {...(threadId === null || threadTitle === null
          ? {}
          : {
              scopes: [
                {
                  id: threadId,
                  kind: "conversation" as const,
                  label: t("council.about", { title: threadTitle }),
                  onRemove: onRemoveThread,
                },
              ],
            })}
        {...(sending ? { blocked: { reason: t("council.sending") } } : {})}
        controls={
          <>
            {levels.length > 0 && level !== "" ? (
              <ThinkingControl
                levels={levels}
                value={level}
                onValueChange={setThinking}
                onSeePlans={() => void navigate({ to: "/plans" })}
              />
            ) : null}
            {categories.length > 0 ? (
              <SkillsControl
                categories={categories}
                value={draft.skills}
                onValueChange={(category, skill) =>
                  setDraft((current) => ({
                    ...current,
                    skills: { ...current.skills, [category]: skill },
                  }))
                }
              />
            ) : null}
          </>
        }
      />
    </section>
  );
}

/** The student's past sessions, newest first (§5.1). */
function Past({
  scroller,
  sessions,
  rows,
}: {
  scroller: RefObject<HTMLDivElement | null>;
  sessions: ReturnType<typeof useSessions>;
  rows: readonly CouncilSummary[];
}) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const navigate = useNavigate();

  let body;
  if (sessions.isPending) body = <Placeholder variant="rows" count={4} />;
  else if (sessions.isError && rows.length === 0) {
    body = (
      <StateMessage
        tone="failure"
        title={t("council.past.failed")}
        reference={sessions.error instanceof ApiError ? sessions.error.correlationId : null}
        headingLevel={3}
        action={
          <Button variant="outline" onClick={() => void sessions.refetch()}>
            {t("council.tryAgain")}
          </Button>
        }
      />
    );
  } else if (rows.length === 0) {
    body = <p className="eulen-council-muted">{t("council.past.empty")}</p>;
  } else {
    body = (
      <PagedList
        items={rows}
        getKey={(row) => row.id}
        label={t("council.past.label")}
        scroller={scroller}
        estimate={ROW_ESTIMATE}
        hasMore={sessions.hasNextPage}
        loadingMore={sessions.isFetchingNextPage}
        moreFailed={sessions.isFetchNextPageError}
        onLoadMore={() => void sessions.fetchNextPage()}
        words={{
          loadingMore: t("council.loadingMore"),
          moreFailed: t("council.past.moreFailed"),
          tryAgain: t("council.tryAgain"),
        }}
        renderRow={(row) => {
          const status = statusOf(row.status);
          return (
            <a
              href={`/council/${encodeURIComponent(row.id)}`}
              className="eulen-council-row"
              onClick={(event) => {
                if (!isPlainClick(event)) return;
                event.preventDefault();
                void navigate({ to: "/council/$sessionId", params: { sessionId: row.id } });
              }}
            >
              <span className="eulen-council-row-question" dir="auto">
                {row.question}
              </span>
              <span className="eulen-council-row-details">
                <Badge variant={status.badge} size="sm">
                  {t(status.words)}
                </Badge>
                <span>
                  {t("council.asked", {
                    date: intl.formatDate(row.created_at, { dateStyle: "medium" }),
                  })}
                </span>
              </span>
            </a>
          );
        }}
      />
    );
  }

  return (
    <section className="eulen-council-past" aria-labelledby="eulen-council-past">
      <h2 className="eulen-council-heading" id="eulen-council-past">
        {t("council.past.title")}
      </h2>
      {body}
    </section>
  );
}
