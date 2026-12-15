import { createFileRoute } from "@tanstack/react-router";
import { WriterScreen } from "../features/writer/WriterScreen";

/** The student's documents, most recently edited first (32-writer.md §4.1). */
export const Route = createFileRoute("/_app/writer/")({
  component: WriterScreen,
});
