import { createFileRoute } from "@tanstack/react-router";
import { PublicFrame } from "../features/shell/PublicFrame";

/** The sign-in steps, in their own frame: the mark and the language switch, one centered column. */
export const Route = createFileRoute("/_public")({
  component: PublicFrame,
});
