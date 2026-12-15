import { createFileRoute } from "@tanstack/react-router";
import { ActivateScreen } from "../features/institution/ActivateScreen";
import { safeReturnPath } from "../lib/auth";
import { validateNext } from "./-public";

/**
 * Use an activation key, filled in when one waits in this browser (36-institution.md §6.3). `?next=` is
 * where the student was going when the signed-in guard offered the key: Not now and Start a chat lead
 * there, and only a path inside the app is ever followed.
 */
export const Route = createFileRoute("/_app/activate")({
  validateSearch: validateNext,
  component: () => <ActivateScreen next={safeReturnPath(Route.useSearch().next) ?? "/"} />,
});
