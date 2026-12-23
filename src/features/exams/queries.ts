import { type QueryClient, useQuery } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import { CARDS_KEY } from "../cards/queries";
import { DASHBOARD_KEY } from "../dashboard/keys";
import { fetchExams } from "./api";

const EXAMS_KEY = ["exams"] as const;

/** The person's exams, or one course's. "In 9 days" moves with the day: read again on coming back. */
export function useExams(course: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: [...EXAMS_KEY, course],
    queryFn: ({ signal }) => fetchExams(client, course, signal),
    refetchOnWindowFocus: true,
  });
}

/** Reads again what an exam's date decides: the lists, the Dashboard and the cards before it. */
export async function refreshExams(queryClient: QueryClient): Promise<void> {
  await Promise.all(
    [EXAMS_KEY, DASHBOARD_KEY, CARDS_KEY].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}
