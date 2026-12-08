import { createFileRoute } from "@tanstack/react-router";
import { JoinScreen } from "../features/study-groups/JoinScreen";

/** An invite, shown before it is used (24-study-groups.md §4.5); the token waits in this browser (G1). */
export const Route = createFileRoute("/_app/groups/join")({
  component: JoinScreen,
});
