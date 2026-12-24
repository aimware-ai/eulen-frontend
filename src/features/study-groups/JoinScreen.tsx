import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Facts } from "../../components/facts";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { useOnline } from "../../lib/network/online";
import { useCapabilities } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { joinGroup, previewInvite } from "./api";
import { forgetInvite, waitingInvite } from "./invite";
import { GROUPS_KEY } from "./useStudyGroups";
import { isGone, refusal, roleWords } from "./words";
import "./groups.css";

const EXPIRY = { dateStyle: "medium", timeStyle: "short" } as const;

/** The group a refusal names (`already_member`'s `details.group_id`), or null. */
function groupOf(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.details === null) return null;
  const id = error.details.group_id;
  return typeof id === "string" ? id : null;
}

function NotWorking({ opened }: { opened: boolean }) {
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  return (
    <StateMessage
      tone="unavailable"
      headingLevel={2}
      title={intl.formatMessage({ id: opened ? "groups.join.invalid" : "groups.join.none" })}
      description={intl.formatMessage({ id: "groups.join.invalid.description" })}
      action={
        <ButtonLink href="/" render={renderLink} variant="outline">
          {intl.formatMessage({ id: "groups.join.toChat" })}
        </ButtonLink>
      }
    />
  );
}

/**
 * An invite, shown before it is used (24-study-groups.md §4.5, G6): what group, whose, how many are in
 * it, the role it admits at and when it expires; then Join group, or Not now.
 */
export function JoinScreen() {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const online = useOnline();
  const joins = useCapabilities().data?.capabilities.study_group_membership;
  // Read once: answering the invite forgets it, and the screen keeps showing what was answered.
  const [token] = useState(() => waitingInvite());
  const [joining, setJoining] = useState(false);
  const key = useRef(crypto.randomUUID());
  const preview = useQuery({
    queryKey: ["invite-preview", token],
    queryFn: ({ signal }) => {
      if (token === null) throw new Error("no invite");
      return previewInvite(client, token, signal);
    },
    enabled: token !== null,
    retry: (count, error) => !isGone(error) && count < 2,
    staleTime: Infinity,
  });

  // An invite that no longer works is not kept for the next visit.
  const invalid = preview.isError && isGone(preview.error);
  useEffect(() => {
    if (invalid) forgetInvite();
  }, [invalid]);

  const open = (groupId: string) => {
    forgetInvite();
    void navigate({ to: "/groups/$groupId", params: { groupId }, replace: true });
  };

  async function join() {
    if (token === null || joining) return;
    setJoining(true);
    try {
      const member = await joinGroup(client, token, key.current);
      await queryClient.invalidateQueries({ queryKey: GROUPS_KEY });
      toast({
        id: "groups-joined",
        status: "success",
        title: intl.formatMessage(
          { id: "groups.join.done" },
          { group: isolate(preview.data?.group_name ?? "") },
        ),
      });
      open(member.group_id);
    } catch (error) {
      const groupId = refusal(error, "already_member") ? groupOf(error) : null;
      if (groupId !== null) {
        open(groupId);
        return;
      }
      if (isGone(error)) {
        void preview.refetch();
      } else {
        toast(failureToast(error, intl, intl.formatMessage({ id: "groups.join.failed" }), null));
      }
    } finally {
      setJoining(false);
    }
  }

  let body;
  if (token === null) {
    body = <NotWorking opened={false} />;
  } else if (preview.data === undefined) {
    if (preview.isError && isGone(preview.error)) {
      body = <NotWorking opened />;
    } else if (preview.isError) {
      body = (
        <StateMessage
          tone="failure"
          headingLevel={2}
          title={intl.formatMessage({ id: "groups.join.previewFailed" })}
          action={
            <Button variant="outline" onClick={() => void preview.refetch()}>
              {intl.formatMessage({ id: "chat.tryAgain" })}
            </Button>
          }
          reference={preview.error instanceof ApiError ? preview.error.correlationId : null}
        />
      );
    } else {
      body = <Placeholder variant="lines" count={4} />;
    }
  } else {
    const invite = preview.data;
    const group = <bdi key="group">{invite.group_name}</bdi>;
    body = (
      <>
        <h2 className="eulen-groups-heading" dir="auto">
          {intl.formatMessage(
            { id: invite.already_member ? "groups.join.already" : "groups.join.question" },
            { group },
          )}
        </h2>
        <Facts
          facts={[
            {
              id: "owner",
              label: intl.formatMessage({ id: "groups.join.owner" }),
              dir: "auto",
              value:
                invite.owner_display_name ?? intl.formatMessage({ id: "groups.member.unnamed" }),
            },
            {
              id: "members",
              label: intl.formatMessage({ id: "groups.join.members" }),
              value: intl.formatMessage(
                { id: "groups.join.memberCount" },
                { count: invite.member_count },
              ),
            },
            !invite.already_member && {
              id: "role",
              label: intl.formatMessage({ id: "groups.join.role" }),
              value: roleWords(invite.role, intl),
            },
            !invite.already_member && {
              id: "expires",
              label: intl.formatMessage({ id: "groups.join.expires" }),
              value: intl.formatDate(new Date(invite.expires_at), EXPIRY),
            },
          ]}
        />
        {invite.already_member ? null : (
          <p className="eulen-groups-note">
            {intl.formatMessage({ id: "groups.join.consequence" })}
          </p>
        )}
        {!invite.already_member && joins === false ? (
          <p className="eulen-groups-note" role="note">
            {intl.formatMessage({ id: "groups.join.plan" })}
          </p>
        ) : null}
        <div className="eulen-groups-join-actions">
          {invite.already_member ? (
            <Button variant="primary" loading={joining} onClick={() => void join()}>
              {intl.formatMessage({ id: "groups.join.open" })}
            </Button>
          ) : joins === false ? null : (
            <Button
              variant="primary"
              disabled={!online || joins === undefined}
              loading={joining}
              loadingLabel={intl.formatMessage({ id: "groups.join.pending" })}
              onClick={() => void join()}
            >
              {intl.formatMessage({ id: "groups.join.confirm" })}
            </Button>
          )}
          <ButtonLink href="/" render={renderLink} variant="ghost" onClick={forgetInvite}>
            {intl.formatMessage({ id: "groups.join.notNow" })}
          </ButtonLink>
        </div>
      </>
    );
  }

  return (
    <div className="eulen-groups-page">
      <div className="eulen-groups-join">{body}</div>
    </div>
  );
}
