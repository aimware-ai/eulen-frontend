import { createFileRoute } from "@tanstack/react-router";
import { EditTaskScreen } from "../features/tasks/TaskFormScreen";

/** Change a standing task (30-council-and-tasks.md §6.3). */
export const Route = createFileRoute("/_app/tasks/$taskId/edit")({
  component: function EditTask() {
    const { taskId } = Route.useParams();
    return <EditTaskScreen key={taskId} taskId={taskId} />;
  },
});
