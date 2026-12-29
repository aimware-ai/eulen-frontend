import { createFileRoute } from "@tanstack/react-router";
import { InstitutionsHome } from "../institutions/InstitutionsHome";

export const Route = createFileRoute("/institutions/")({ component: InstitutionsHome });
