import { createFileRoute } from "@tanstack/react-router";
import { ActivateScreen } from "../features/institution/ActivateScreen";

/** Use an activation key, filled in when one waits in this browser (36-institution.md §6.3). */
export const Route = createFileRoute("/_app/activate")({
  component: ActivateScreen,
});
