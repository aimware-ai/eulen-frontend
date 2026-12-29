import { createFileRoute } from "@tanstack/react-router";
import { InstitutionPage } from "../institutions/InstitutionPage";

export const Route = createFileRoute("/institutions/$institutionId")({ component: Page });

function Page() {
  return <InstitutionPage institutionId={Route.useParams().institutionId} />;
}
