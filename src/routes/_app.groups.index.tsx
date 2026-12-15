import { createFileRoute } from "@tanstack/react-router";
import { GroupsScreen } from "../features/study-groups/GroupsScreen";

/** The student's study groups (24-study-groups.md §4.2). */
export const Route = createFileRoute("/_app/groups/")({
  component: GroupsScreen,
});
