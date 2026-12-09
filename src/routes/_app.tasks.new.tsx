import { createFileRoute } from "@tanstack/react-router";
import { NewTaskScreen } from "../features/tasks/TaskFormScreen";
import { validateNewTaskSearch } from "../features/tasks/search";

/** Set up a task (30-council-and-tasks.md §6.3): `?kind=` and `?thread=` may preset it. */
export const Route = createFileRoute("/_app/tasks/new")({
  validateSearch: validateNewTaskSearch,
  component: function NewTask() {
    const search = Route.useSearch();
    return <NewTaskScreen search={search} />;
  },
});
