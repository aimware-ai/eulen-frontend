import { useQuery } from "@tanstack/react-query";
import { ApiError, useApiClient } from "../../lib/api";
import { fetchCourseActivity, fetchDashboard } from "./api";
import { COURSE_ACTIVITY_KEY, DASHBOARD_KEY } from "./keys";

/**
 * `GET /v1/dashboard`. Read again when the student comes back to the tab (TanStack Query's default) and
 * when a notification arrives (`NotificationsStream`): a task's finding or the week's recap changes it.
 * Not polled: nothing on it changes on its own between those moments except the clock, and the dates it
 * shows are relative to the moment it was read.
 */
export function useDashboard() {
  const client = useApiClient();
  return useQuery({
    queryKey: DASHBOARD_KEY,
    queryFn: ({ signal }) => fetchDashboard(client, signal),
  });
}

/**
 * `GET /v1/course-activity`, for "Courses you're working in". Read with the Dashboard, and again on the
 * same occasions (focus, a notification). A `404` is the backend saying Courses are not for this
 * person (a researcher): an answer, not a failure to retry, and the section is simply not shown.
 */
export function useCourseActivity() {
  const client = useApiClient();
  return useQuery({
    queryKey: COURSE_ACTIVITY_KEY,
    queryFn: ({ signal }) => fetchCourseActivity(client, signal),
    retry: (failures, error) =>
      !(error instanceof ApiError && error.status === 404) && failures < 3,
  });
}
