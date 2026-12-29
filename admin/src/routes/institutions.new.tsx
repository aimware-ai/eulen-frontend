import { createFileRoute } from "@tanstack/react-router";
import { OpenInstitution } from "../institutions/OpenInstitution";

export const Route = createFileRoute("/institutions/new")({ component: OpenInstitution });
