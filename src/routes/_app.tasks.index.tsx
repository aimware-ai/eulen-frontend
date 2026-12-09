import { createFileRoute } from "@tanstack/react-router";
import { TasksScreen } from "../features/tasks/TasksScreen";

/** The student's tasks (28-council-and-tasks.md §6.2). */
export const Route = createFileRoute("/_app/tasks/")({
  component: TasksScreen,
});
