import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "../accounts/AccountPage";

export const Route = createFileRoute("/accounts/$userId")({ component: Page });

function Page() {
  return <AccountPage userId={Route.useParams().userId} />;
}
