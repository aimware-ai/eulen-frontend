import { Link } from "@tanstack/react-router";
import { type ReactElement, type ReactNode, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { ConfirmModal } from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { Switch } from "../../components/switch";
import { toast } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import type { Member, Report, StudyGroup } from "./api";
import { InviteModal } from "./InviteModal";
import {
  useGroupActions,
  useGroupInvites,
  useGroupMembers,
  useGroupReports,
  useGroupThreads,
  useStudyGroups,
} from "./useStudyGroups";
import { isGone, isPaused, memberName, roleWords } from "./words";
import "./groups.css";

const DAY = { day: "numeric", month: "long", year: "numeric" } as const;
const MOMENT = { dateStyle: "medium", timeStyle: "short" } as const;

function Section({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="eulen-groups-section" aria-labelledby={id}>
      <div className="eulen-groups-section-head">
        <h2 className="eulen-groups-heading" id={id} tabIndex={-1}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Failed({ error, onRetry, title }: { error: unknown; onRetry: () => void; title: string }) {
  const intl = useIntl();
  return (
    <StateMessage
      tone="failure"
      headingLevel={3}
      title={title}
      action={
        <Button variant="outline" size="sm" onClick={onRetry}>
          {intl.formatMessage({ id: "chat.tryAgain" })}
        </Button>
      }
      reference={error instanceof ApiError ? error.correlationId : null}
    />
  );
}

/** Who a person is to this student: "You", their name, or the words for a former member. */
function useNameOf(members: Member[] | undefined) {
  const intl = useIntl();
  const me = useMe().data;
  return (userId: string): string => {
    if (me !== undefined && userId === me.id)
      return intl.formatMessage({ id: "groups.member.you" });
    const member = members?.find((each) => each.user_id === userId);
    if (member === undefined) return intl.formatMessage({ id: "groups.member.former" });
    return memberName(member.display_name, intl);
  };
}

/** The threads shared through the group, newest first (§4.3, 1). */
function Conversations({ group, members }: { group: StudyGroup; members: Member[] | undefined }) {
  const intl = useIntl();
  const threads = useGroupThreads(group.id);
  const nameOf = useNameOf(members);
  const list = threads.data?.pages.flatMap((page) => page.threads) ?? [];
  let content;
  if (threads.data === undefined) {
    content = threads.isError ? (
      <Failed
        error={threads.error}
        onRetry={() => void threads.refetch()}
        title={intl.formatMessage({ id: "groups.threads.failed" })}
      />
    ) : (
      <Placeholder variant="rows" count={3} />
    );
  } else if (list.length === 0) {
    content = (
      <p className="eulen-groups-note">
        {intl.formatMessage({
          id: group.role === "reader" ? "groups.threads.empty.reader" : "groups.threads.empty",
        })}
      </p>
    );
  } else {
    content = (
      <>
        <ul className="eulen-groups-list">
          {list.map((thread) => (
            <li key={thread.id} className="eulen-groups-row">
              <div className="eulen-groups-row-main">
                <Link
                  to="/chat/$threadId"
                  params={{ threadId: thread.id }}
                  className="eulen-groups-row-title"
                  dir="auto"
                >
                  {thread.title ?? intl.formatMessage({ id: "threadList.untitled" })}
                </Link>
                <span className="eulen-groups-row-meta">
                  {intl.formatMessage(
                    { id: "groups.threads.meta" },
                    {
                      name: <bdi key="name">{nameOf(thread.creator_user_id)}</bdi>,
                      date: intl.formatDate(new Date(thread.last_activity_at), DAY),
                    },
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
        {threads.hasNextPage ? (
          <div>
            <Button
              variant="ghost"
              size="sm"
              loading={threads.isFetchingNextPage}
              loadingLabel={intl.formatMessage({ id: "groups.threads.loadingMore" })}
              onClick={() => void threads.fetchNextPage()}
            >
              {intl.formatMessage({ id: "groups.threads.more" })}
            </Button>
          </div>
        ) : null}
      </>
    );
  }
  return (
    <Section id="eulen-group-threads" title={intl.formatMessage({ id: "groups.threads.heading" })}>
      {content}
    </Section>
  );
}

/** Removing a member, confirmed (G5): from the member list and from a report. */
function RemoveMember({
  group,
  userId,
  name,
  trigger,
  onRemoved,
}: {
  group: StudyGroup;
  userId: string;
  name: string;
  trigger: ReactElement;
  onRemoved: () => void;
}) {
  const intl = useIntl();
  const { removeMember } = useGroupActions();
  return (
    <ConfirmModal
      trigger={trigger}
      title={intl.formatMessage({ id: "groups.remove.title" }, { name, group: group.name })}
      description={intl.formatMessage({ id: "groups.remove.description" }, { name })}
      confirmLabel={intl.formatMessage({ id: "groups.remove.confirm" }, { name })}
      pendingLabel={intl.formatMessage({ id: "groups.remove.pending" })}
      onConfirm={() =>
        removeMember({ groupId: group.id, userId }).then(onRemoved, (error: unknown) => {
          toast(
            failureToast(error, intl, intl.formatMessage({ id: "groups.remove.failed" }), null),
          );
          throw error;
        })
      }
    />
  );
}

/** After a member is removed, focus goes to the section's heading (24-study-groups.md §7). */
function focusMembersHeading() {
  requestAnimationFrame(() => document.getElementById("eulen-group-members")?.focus());
}

/** Who is in the group, with picture, presence and role (§4.3, 2); the owner removes and invites. */
function Members({
  group,
  members,
}: {
  group: StudyGroup;
  members: ReturnType<typeof useGroupMembers>;
}) {
  const intl = useIntl();
  const me = useMe().data;
  const online = useOnline();
  const owner = group.role === "owner";
  let content;
  if (members.data === undefined) {
    content = members.isError ? (
      <Failed
        error={members.error}
        onRetry={() => void members.refetch()}
        title={intl.formatMessage({ id: "groups.members.failed" })}
      />
    ) : (
      <Placeholder variant="rows" count={3} />
    );
  } else {
    content = (
      <ul className="eulen-groups-list">
        {members.data.map((member) => {
          const self = me !== undefined && member.user_id === me.id;
          const name = memberName(member.display_name, intl);
          return (
            <li key={member.user_id} className="eulen-groups-row">
              <PersonAvatar person={member} size="md" />
              <div className="eulen-groups-row-main">
                <span className="eulen-groups-row-title">
                  {self ? (
                    intl.formatMessage(
                      { id: "groups.member.youNamed" },
                      { name: <bdi key="name">{name}</bdi> },
                    )
                  ) : (
                    <bdi>{name}</bdi>
                  )}
                </span>
                <span className="eulen-groups-row-meta">{roleWords(member.role, intl)}</span>
              </div>
              {owner && !self ? (
                <div className="eulen-groups-row-actions">
                  <RemoveMember
                    group={group}
                    userId={member.user_id}
                    name={name}
                    onRemoved={focusMembersHeading}
                    trigger={
                      <Button variant="ghost" size="sm" disabled={!online}>
                        {intl.formatMessage({ id: "groups.remove" })}
                        <span className="eulen-visually-hidden"> {name}</span>
                      </Button>
                    }
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <Section
      id="eulen-group-members"
      title={intl.formatMessage({ id: "groups.members.heading" })}
      action={owner ? <InviteModal groupId={group.id} disabled={!online} /> : undefined}
    >
      {content}
    </Section>
  );
}

/** The owner's open invites, each revoked at once (G9). */
function Invites({ group }: { group: StudyGroup }) {
  const intl = useIntl();
  const online = useOnline();
  const invites = useGroupInvites(group.id, true);
  const { revoke } = useGroupActions();
  const [revoking, setRevoking] = useState<string | null>(null);
  if (invites.data !== undefined && invites.data.length === 0) return null;
  return (
    <Section id="eulen-group-invites" title={intl.formatMessage({ id: "groups.invites.heading" })}>
      {invites.data === undefined ? (
        invites.isError ? (
          <Failed
            error={invites.error}
            onRetry={() => void invites.refetch()}
            title={intl.formatMessage({ id: "groups.invites.failed" })}
          />
        ) : (
          <Placeholder variant="lines" count={2} />
        )
      ) : (
        <ul className="eulen-groups-list">
          {invites.data.map((invite) => (
            <li key={invite.id} className="eulen-groups-row">
              <div className="eulen-groups-row-main">
                <span className="eulen-groups-row-title">{roleWords(invite.role, intl)}</span>
                <span className="eulen-groups-row-meta">
                  {intl.formatMessage(
                    { id: "groups.invites.expires" },
                    { date: intl.formatDate(new Date(invite.expires_at), MOMENT) },
                  )}
                </span>
              </div>
              <div className="eulen-groups-row-actions">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!online}
                  loading={revoking === invite.id}
                  loadingLabel={intl.formatMessage({ id: "groups.invites.revoking" })}
                  onClick={() => {
                    setRevoking(invite.id);
                    revoke({ groupId: group.id, inviteId: invite.id })
                      .then(
                        () =>
                          toast({
                            id: "groups-invite",
                            status: "success",
                            title: intl.formatMessage({ id: "groups.invites.revoked" }),
                          }),
                        (error: unknown) =>
                          toast(
                            failureToast(
                              error,
                              intl,
                              intl.formatMessage({ id: "groups.invites.revokeFailed" }),
                              null,
                            ),
                          ),
                      )
                      .finally(() => setRevoking(null));
                  }}
                >
                  {intl.formatMessage({ id: "groups.invites.revoke" })}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** One report, as the owner judges it (G8). */
function ReportRow({
  group,
  report,
  nameOf,
}: {
  group: StudyGroup;
  report: Report;
  nameOf: (userId: string) => string;
}) {
  const intl = useIntl();
  const online = useOnline();
  const { dismiss } = useGroupActions();
  const [dismissing, setDismissing] = useState(false);
  const key = useRef(crypto.randomUUID());
  const reported = nameOf(report.reported_user_id);
  const open = report.resolution === null;
  return (
    <li className="eulen-groups-row">
      <div className="eulen-groups-row-main">
        <span className="eulen-groups-row-title">
          {intl.formatMessage(
            { id: "groups.reports.about" },
            {
              name: <bdi key="name">{reported}</bdi>,
              reporter: <bdi key="reporter">{nameOf(report.reporter_user_id)}</bdi>,
            },
          )}
        </span>
        {report.message_text === null ? (
          <span className="eulen-groups-row-meta">
            {intl.formatMessage({ id: "groups.reports.hidden" })}
          </span>
        ) : (
          <blockquote className="eulen-groups-quote" dir="auto">
            {report.message_text}
          </blockquote>
        )}
        {report.note === null ? null : (
          <span className="eulen-groups-row-meta">
            {intl.formatMessage(
              { id: "groups.reports.note" },
              { note: <bdi key="note">{report.note}</bdi> },
            )}
          </span>
        )}
        <span className="eulen-groups-row-meta">
          {open
            ? intl.formatMessage(
                { id: "groups.reports.when" },
                {
                  date: intl.formatDate(new Date(report.created_at), MOMENT),
                  thread: report.thread_title ?? intl.formatMessage({ id: "threadList.untitled" }),
                },
              )
            : intl.formatMessage({
                id:
                  report.resolution === "member_removed"
                    ? "groups.reports.removed"
                    : report.resolution === "dismissed"
                      ? "groups.reports.dismissed"
                      : "groups.reports.closed",
              })}
        </span>
        {open ? (
          <div className="eulen-groups-row-actions">
            <RemoveMember
              group={group}
              userId={report.reported_user_id}
              name={reported}
              onRemoved={() => undefined}
              trigger={
                <Button variant="outline" size="sm" disabled={!online}>
                  {intl.formatMessage({ id: "groups.remove.confirm" }, { name: reported })}
                </Button>
              }
            />
            <Button
              variant="ghost"
              size="sm"
              disabled={!online}
              loading={dismissing}
              loadingLabel={intl.formatMessage({ id: "groups.reports.dismissing" })}
              onClick={() => {
                setDismissing(true);
                dismiss({ groupId: group.id, reportId: report.id, key: key.current })
                  .catch((error: unknown) =>
                    toast(
                      failureToast(
                        error,
                        intl,
                        intl.formatMessage({ id: "groups.reports.dismissFailed" }),
                        null,
                      ),
                    ),
                  )
                  .finally(() => setDismissing(false));
              }}
            >
              {intl.formatMessage({ id: "groups.reports.keep" })}
            </Button>
          </div>
        ) : null}
      </div>
    </li>
  );
}

/** The owner's reports, open ones first (§4.3, 4). */
function Reports({ group, members }: { group: StudyGroup; members: Member[] | undefined }) {
  const intl = useIntl();
  const reports = useGroupReports(group.id, true);
  const nameOf = useNameOf(members);
  if (reports.data !== undefined && reports.data.length === 0) return null;
  const sorted =
    reports.data === undefined
      ? []
      : reports.data.toSorted(
          (a, b) =>
            Number(a.resolution !== null) - Number(b.resolution !== null) ||
            b.created_at.localeCompare(a.created_at),
        );
  return (
    <Section id="eulen-group-reports" title={intl.formatMessage({ id: "groups.reports.heading" })}>
      {reports.data === undefined ? (
        reports.isError ? (
          <Failed
            error={reports.error}
            onRetry={() => void reports.refetch()}
            title={intl.formatMessage({ id: "groups.reports.failed" })}
          />
        ) : (
          <Placeholder variant="lines" count={2} />
        )
      ) : (
        <ul className="eulen-groups-list">
          {sorted.map((report) => (
            <ReportRow key={report.id} group={group} report={report} nameOf={nameOf} />
          ))}
        </ul>
      )}
    </Section>
  );
}

/** The owner's one setting (G13). */
function Settings({ group }: { group: StudyGroup }) {
  const intl = useIntl();
  const online = useOnline();
  const { update } = useGroupActions();
  const [pending, setPending] = useState(false);
  return (
    <Section
      id="eulen-group-settings"
      title={intl.formatMessage({ id: "groups.settings.heading" })}
    >
      <Switch
        label={intl.formatMessage({ id: "groups.settings.steer" })}
        description={intl.formatMessage({ id: "groups.settings.steer.description" })}
        checked={group.members_may_steer_others}
        disabled={pending || !online}
        onCheckedChange={(checked) => {
          setPending(true);
          update({
            groupId: group.id,
            change: { members_may_steer_others: checked },
            key: crypto.randomUUID(),
          })
            .catch((error: unknown) =>
              toast(
                failureToast(
                  error,
                  intl,
                  intl.formatMessage({ id: "groups.settings.failed" }),
                  null,
                ),
              ),
            )
            .finally(() => setPending(false));
        }}
      />
    </Section>
  );
}

function BackToGroups() {
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  return (
    <ButtonLink href="/groups" render={renderLink} variant="outline">
      {intl.formatMessage({ id: "groups.back" })}
    </ButtonLink>
  );
}

/** A study group's page (24-study-groups.md §4.3). */
export function GroupScreen({ groupId }: { groupId: string }) {
  const intl = useIntl();
  const groups = useStudyGroups();
  const group = groups.data?.find((each) => each.id === groupId);
  const members = useGroupMembers(group === undefined ? null : groupId);

  let body;
  if (groups.data === undefined) {
    body = groups.isError ? (
      <Failed
        error={groups.error}
        onRetry={() => void groups.refetch()}
        title={intl.formatMessage({ id: "groups.group.failed" })}
      />
    ) : (
      <Placeholder variant="lines" count={6} />
    );
  } else if (group === undefined || isGone(members.error)) {
    body = (
      <StateMessage
        tone="unavailable"
        headingLevel={2}
        title={intl.formatMessage({ id: "groups.group.gone" })}
        description={intl.formatMessage({ id: "groups.group.gone.description" })}
        action={<BackToGroups />}
      />
    );
  } else if (isPaused(members.error)) {
    body = (
      <>
        <StateMessage
          tone="unavailable"
          headingLevel={2}
          title={intl.formatMessage({ id: "groups.group.paused" })}
          description={intl.formatMessage({ id: "groups.group.paused.description" })}
        />
        {group.role === "owner" ? (
          <>
            <Invites group={group} />
            <Reports group={group} members={undefined} />
          </>
        ) : null}
      </>
    );
  } else {
    body = (
      <>
        <Conversations group={group} members={members.data} />
        <Members group={group} members={members} />
        {group.role === "owner" ? (
          <>
            <Invites group={group} />
            <Reports group={group} members={members.data} />
            <Settings group={group} />
          </>
        ) : null}
      </>
    );
  }

  return (
    <div className="eulen-groups-page">
      <div className="eulen-groups-column">{body}</div>
    </div>
  );
}
