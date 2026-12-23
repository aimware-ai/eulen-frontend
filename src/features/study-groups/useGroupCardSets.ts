import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import {
  copyCardSet,
  fetchGroupCards,
  fetchGroupCardSets,
  fetchGroupsOfCardSet,
  type GroupCardSetPage,
  shareCardSet,
  unshareCardSet,
} from "./api";
import { GROUPS_KEY } from "./useStudyGroups";

/** Card sets shared with study groups (24-study-groups.md §4.8), under the groups' own key. */
const SHARED_KEY = [...GROUPS_KEY, "card-sets"] as const;

/** The sets shared with a group, the last shared first, a page at a time. */
export function useGroupCardSets(groupId: string) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: [...SHARED_KEY, "of-group", groupId],
    queryFn: ({ pageParam, signal }) => fetchGroupCardSets(client, groupId, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page: GroupCardSetPage) => page.next_cursor,
  });
}

/** One shared set's cards, read when the student opens it. */
export function useGroupCards(groupId: string, setId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: [...SHARED_KEY, "cards", groupId, setId],
    queryFn: ({ signal }) => fetchGroupCards(client, groupId, setId, signal),
  });
}

/** The groups one of the student's own sets is shared with. */
export function useGroupsOfCardSet(setId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: [...SHARED_KEY, "groups-of", setId],
    queryFn: ({ signal }) => fetchGroupsOfCardSet(client, setId, signal),
  });
}

/** Sharing, stopping, and taking a copy. */
export function useCardSetActions() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: SHARED_KEY });
  const share = useMutation({
    mutationFn: ({ groupId, setId }: { groupId: string; setId: string }) =>
      shareCardSet(client, groupId, setId),
    onSettled: refresh,
  });
  const unshare = useMutation({
    mutationFn: ({ groupId, setId }: { groupId: string; setId: string }) =>
      unshareCardSet(client, groupId, setId),
    onSettled: refresh,
  });
  const copy = useMutation({
    mutationFn: ({ groupId, setId, key }: { groupId: string; setId: string; key: string }) =>
      copyCardSet(client, groupId, setId, key),
  });
  return { share: share.mutateAsync, unshare: unshare.mutateAsync, copy: copy.mutateAsync };
}
