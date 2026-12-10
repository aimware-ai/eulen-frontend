import { createFileRoute } from "@tanstack/react-router";
import { InstitutionScreen } from "../features/institution/InstitutionScreen";

/** The institution's page, for its one designated admin (36-institution.md §5). */
export const Route = createFileRoute("/_app/institution")({
  component: InstitutionScreen,
});
