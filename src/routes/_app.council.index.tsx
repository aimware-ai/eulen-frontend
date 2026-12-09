import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CouncilScreen } from "../features/council/CouncilScreen";
import { validateCouncilSearch } from "../features/council/search";

/** Ask Council, and the past sessions (28-council-and-tasks.md §5.1); `?thread=` a conversation (K4). */
export const Route = createFileRoute("/_app/council/")({
  validateSearch: validateCouncilSearch,
  component: function Council() {
    const { thread } = Route.useSearch();
    const navigate = useNavigate();
    return (
      <CouncilScreen
        threadId={thread ?? null}
        onRemoveThread={() => void navigate({ to: "/council", search: {}, replace: true })}
      />
    );
  },
});
