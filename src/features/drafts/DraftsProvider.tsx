import { useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, use, useEffect, useState } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { useApiClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { AttachmentCapabilities } from "../attachments/api";
import { forgetUnsavedWriting } from "../writer/unsaved";
import { ATTACHMENT_CAPABILITIES_KEY, attachmentKey } from "../attachments/queries";
import { createUploads, type Uploads } from "../attachments/uploads";
import {
  createDraftsStore,
  type Draft,
  type DraftsActions,
  type DraftsStore,
  draftsStorageKey,
  EMPTY_DRAFT,
} from "./store";

interface Drafts {
  store: DraftsStore;
  uploads: Uploads;
}

const DraftsContext = createContext<Drafts | null>(null);

const STORAGE_PREFIX = draftsStorageKey("");

/** Drops what any other account left in this tab: one account's unsent words never reach another. */
function forgetOtherAccounts(storage: Storage, userId: string) {
  const own = draftsStorageKey(userId);
  for (let index = storage.length - 1; index >= 0; index -= 1) {
    const key = storage.key(index);
    if (key !== null && key.startsWith(STORAGE_PREFIX) && key !== own) storage.removeItem(key);
  }
}

/**
 * One account's drafts and the uploads on their way (19-workspace-architecture.md §7). Mounted in the
 * signed-in scope, keyed by the account; signing out stops every upload and removes the drafts from the
 * tab, so a shared computer keeps none of the student's unsent writing.
 */
export function DraftsProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const auth = useAuth();

  const [drafts] = useState<Drafts>(() => {
    forgetOtherAccounts(sessionStorage, userId);
    forgetUnsavedWriting(sessionStorage, userId);
    const store = createDraftsStore(userId, sessionStorage);
    const uploads = createUploads({
      client,
      drafts: store,
      capabilities: () =>
        queryClient.getQueryData<AttachmentCapabilities>(ATTACHMENT_CAPABILITIES_KEY),
      onUploaded: (attachmentId) =>
        void queryClient.invalidateQueries({ queryKey: attachmentKey(attachmentId) }),
    });
    return { store, uploads };
  });

  useEffect(() => {
    const stop = auth.onSignOut(() => {
      drafts.uploads.dispose();
      drafts.store.getState().clear();
      sessionStorage.removeItem(draftsStorageKey(userId));
      // The Writer's unsaved writing goes with the composer's drafts (31-writer-architecture.md §7.3).
      forgetUnsavedWriting(sessionStorage);
    });
    return () => {
      stop();
      drafts.uploads.dispose();
    };
  }, [auth, drafts, userId]);

  return <DraftsContext value={drafts}>{children}</DraftsContext>;
}

function useDraftsContext(): Drafts {
  const drafts = use(DraftsContext);
  if (drafts === null) throw new Error("The drafts hooks need a <DraftsProvider> above.");
  return drafts;
}

/** One draft: a thread's, or the new chat's (`NEW_DRAFT`). */
export function useDraft(key: string): Draft {
  const { store } = useDraftsContext();
  return useStore(store, (state) => state.drafts[key] ?? EMPTY_DRAFT);
}

/** The backend's ids of what this tab sent from the draft `key` and the backend accepted to wait. */
export function useWaitingSends(key: string): readonly string[] {
  const { store } = useDraftsContext();
  return useStore(
    store,
    useShallow((state) =>
      Object.keys(state.waiting).filter((requestId) => state.waiting[requestId]?.key === key),
    ),
  );
}

/** Changing drafts. */
export function useDraftActions(): DraftsActions {
  const { store } = useDraftsContext();
  return store.getState();
}

/** The files on their way. */
export function useUploads(): Uploads {
  return useDraftsContext().uploads;
}

/** The store itself, for reading a draft at the moment of an action rather than while rendering. */
export function useDraftsStore(): DraftsStore {
  return useDraftsContext().store;
}
