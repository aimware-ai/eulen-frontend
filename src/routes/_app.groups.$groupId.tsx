import { createFileRoute } from "@tanstack/react-router";
import { GroupScreen } from "../features/study-groups/GroupScreen";

/** A study group's page (24-study-groups.md §4.3). */
export const Route = createFileRoute("/_app/groups/$groupId")({
  component: function Group() {
    const { groupId } = Route.useParams();
    return <GroupScreen key={groupId} groupId={groupId} />;
  },
});
