import { createFileRoute } from "@tanstack/react-router";
import { TaskScreen } from "../features/tasks/TaskScreen";

/** One task (28-council-and-tasks.md §6.4). */
export const Route = createFileRoute("/_app/tasks/$taskId/")({
  component: function Task() {
    const { taskId } = Route.useParams();
    return <TaskScreen key={taskId} taskId={taskId} />;
  },
});
