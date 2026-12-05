import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";

/**
 * The recorded answer streaming on a page of its own, for its interaction budget (FRONTEND_TECH_STACK.md
 * §8.1 C). Like the design playground, it exists in the development server and in `--mode
 * design-preview` builds only; a production build compiles it out.
 */
const AnswerStreamPage =
  import.meta.env.VITE_DESIGN_PREVIEW === "true"
    ? lazy(async () => ({
        default: (await import("../preview/AnswerStreamPage")).AnswerStreamPage,
      }))
    : null;

export const Route = createFileRoute("/preview/answer-stream")({
  component: () => (AnswerStreamPage ? <AnswerStreamPage /> : null),
});
