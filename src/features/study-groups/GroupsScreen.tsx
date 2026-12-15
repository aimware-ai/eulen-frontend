import { Link } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { useCapabilities } from "../capabilities";
import { CreateGroupModal } from "./CreateGroupModal";
import { useStudyGroups } from "./useStudyGroups";
import { roleWords } from "./words";
import "./groups.css";

/**
 * The student's study groups (24-study-groups.md §4.2): each group with the student's role in it, and
 * for its owner the reports waiting; New group where the plan creates groups.
 */
export function GroupsScreen() {
  const intl = useIntl();
  const groups = useStudyGroups();
  const capabilities = useCapabilities().data?.capabilities;
  const creates = capabilities?.study_groups === true;
  const joins = capabilities?.study_group_membership === true;

  let content;
  if (groups.data === undefined) {
    content = groups.isError ? (
      <StateMessage
        tone="failure"
        headingLevel={2}
        title={intl.formatMessage({ id: "groups.list.failed" })}
        action={
          <Button variant="outline" onClick={() => void groups.refetch()}>
            {intl.formatMessage({ id: "chat.tryAgain" })}
          </Button>
        }
        reference={groups.error instanceof ApiError ? groups.error.correlationId : null}
      />
    ) : (
      <Placeholder variant="rows" count={3} />
    );
  } else if (groups.data.length === 0) {
    content = (
      <StateMessage
        tone="empty"
        headingLevel={2}
        title={intl.formatMessage({ id: "groups.list.empty" })}
        description={intl.formatMessage({
          id:
            capabilities === undefined || joins
              ? "groups.list.empty.inviteOnly"
              : "groups.list.empty.plan",
        })}
      />
    );
  } else {
    content = (
      <ul className="eulen-groups-list">
        {groups.data.map((group) => {
          const reports = group.open_reports ?? 0;
          return (
            <li key={group.id} className="eulen-groups-row">
              <div className="eulen-groups-row-main">
                <Link
                  to="/groups/$groupId"
                  params={{ groupId: group.id }}
                  className="eulen-groups-row-title"
                  dir="auto"
                >
                  {group.name}
                </Link>
                <span className="eulen-groups-row-meta">
                  {reports > 0
                    ? intl.formatMessage(
                        { id: "groups.list.roleAndReports" },
                        { role: roleWords(group.role, intl), count: reports },
                      )
                    : roleWords(group.role, intl)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="eulen-groups-page">
      <div className="eulen-groups-column">
        <section className="eulen-groups-section" aria-labelledby="eulen-groups-list">
          <div className="eulen-groups-section-head">
            <h2 className="eulen-groups-heading" id="eulen-groups-list">
              {intl.formatMessage({ id: "groups.list.heading" })}
            </h2>
            {creates ? <CreateGroupModal /> : null}
          </div>
          {content}
        </section>
      </div>
    </div>
  );
}
