import { useQuery } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import { fetchMembers, fetchStudyGroups } from "./api";

/** The account's study groups: the query's state, for a caller that shows loading and failure. */
export function useStudyGroups() {
  const client = useApiClient();
  return useQuery({
    queryKey: ["study-groups"],
    queryFn: ({ signal }) => fetchStudyGroups(client, signal),
  });
}

/** One group's members, with their names, pictures and presence as last shown. */
export function useGroupMembers(groupId: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["study-groups", groupId, "members"],
    queryFn: ({ signal }) => {
      if (groupId === null) throw new Error("not enabled");
      return fetchMembers(client, groupId, signal);
    },
    enabled: groupId !== null,
  });
}
