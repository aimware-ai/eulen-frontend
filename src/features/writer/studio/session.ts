import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "../../../components/toast/toast";
import { useApiClient } from "../../../lib/api";
import { fetchDocument, type Proposal, saveContent, type WriterDocument } from "../api";
import { Autosave, readKept, type SaveState } from "../autosave";
import type { Kind } from "../kinds";
import { documentKey, refreshLists, useOpenProposals } from "../queries";
import { unsavedKey } from "../unsaved";
import { useT } from "../words";
import type { Mode, ProposalEvent } from "../Workspace";

/**
 * One open document's session (31-writer-architecture.md §7, §8.4), as the workspace holds it: its
 * autosave and save state, the generation of content the editor is showing, the mode and panel, the
 * suggestion under review or found stale, and settling a conflict. The rules are the Writer's own for a
 * document (`../DocumentScreen.tsx`, `OpenDocument`), stated once more here because that screen keeps
 * them inside its component. Every plan writes documents, so that screen's rules for a kind the plan
 * cannot edit (no kept draft sent, a waiting suggestion offered only to discard) have no case here;
 * they come with the spreadsheet and the slides, when the workspace is applied to them.
 */
export interface DocumentSession<C> {
  autosave: Autosave<C>;
  state: SaveState;
  /** The content the editor starts from; a new key remounts the editor on it. */
  generation: { key: number; content: C };
  mode: Mode;
  setMode: (mode: Mode) => void;
  panel: "ask" | null;
  setPanel: (panel: "ask" | null) => void;
  settling: boolean;
  settle: (choice: "mine" | "theirs") => Promise<void>;
  asking: boolean;
  setAsking: (asking: boolean) => void;
  proposal: Proposal | null;
  stale: Proposal | null;
  staleReason: "version" | "unreadable";
  onProposal: (event: ProposalEvent) => void;
  reset: (next: WriterDocument, content: C) => void;
  /** Opens or closes the history, saving first so it shows what is on the page. */
  toggleHistory: () => Promise<void>;
  /** Saves what is waiting; true when the backend then holds what is on the page. */
  saved: () => Promise<boolean>;
}

export function useDocumentSession<C, U>({
  document,
  content,
  userId,
  kind,
}: {
  document: WriterDocument;
  content: C;
  userId: string;
  kind: Kind<C, U>;
}): DocumentSession<C> {
  const t = useT();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const storageKey = unsavedKey(userId, document.id);
  const [setup] = useState(() => {
    const storage = typeof sessionStorage === "undefined" ? null : sessionStorage;
    const kept = readKept(storage, storageKey, kind.parse);
    const autosave = new Autosave<C>(
      {
        kind,
        save: (next, version) => saveContent(client, document.id, next, version),
        fetch: () => fetchDocument(client, document.id),
        contentOf: (stored) => kind.parse(stored.content),
        storage,
        storageKey,
        online: () => navigator.onLine,
        onOnline: (listener) => {
          window.addEventListener("online", listener);
          return () => window.removeEventListener("online", listener);
        },
        // The cache of the document follows every version stored, so reopening it opens it as it is.
        onStored: (stored) =>
          queryClient.setQueryData<WriterDocument>(documentKey(stored.id), (previous) =>
            previous === undefined ? stored : { ...stored, title: previous.title },
          ),
      },
      { version: kept?.version ?? document.version, content },
    );
    return { autosave, kept };
  });
  const { autosave } = setup;
  const state = useSyncExternalStore(autosave.subscribe, autosave.getState, autosave.getState);
  const [generation, setGeneration] = useState({ key: 0, content: setup.kept?.content ?? content });
  const [mode, setMode] = useState<Mode>("edit");
  const [panel, setPanel] = useState<"ask" | null>(null);
  const [settling, setSettling] = useState(false);
  const [asking, setAsking] = useState(false);

  // Suggestions: one made in this visit, those decided, and one found stale on accepting; a suggestion
  // still waiting from an earlier visit is picked up from the backend's list (A §8.4).
  const open = useOpenProposals(document.id);
  const [made, setMade] = useState<Proposal | null>(null);
  const [staleMade, setStaleMade] = useState<Proposal | null>(null);
  const [handled, setHandled] = useState<ReadonlySet<string>>(() => new Set());
  const waiting = open.data?.find((each) => !handled.has(each.id)) ?? null;
  const waitingReadable = waiting !== null && kind.parse(waiting.content) !== null;
  const waitingFits = waitingReadable && waiting.base_version === autosave.currentVersion();
  const proposal = made ?? (waitingFits ? waiting : null);
  const stale = staleMade ?? (made === null && waiting !== null && !waitingFits ? waiting : null);
  // A suggestion this page cannot read is said to be so, not to be out of date.
  const staleReason: "version" | "unreadable" =
    stale !== null && kind.parse(stale.content) === null ? "unreadable" : "version";
  const onProposal = (event: ProposalEvent) => {
    if (event.kind === "made") {
      setMade(event.proposal);
      return;
    }
    setMade(null);
    setHandled((previous) => new Set(previous).add(event.proposal.id));
    setStaleMade(event.kind === "stale" ? event.proposal : null);
  };

  // Started while the screen shows the document, stopped when it goes (StrictMode may do both twice).
  // Writing kept from an earlier visit in this tab is saved once, at the start (or met as a conflict).
  const keptSent = useRef(false);
  useEffect(() => {
    autosave.start();
    if (setup.kept !== null && !keptSent.current) {
      keptSent.current = true;
      autosave.edit(setup.kept.content);
      void autosave.flush();
    }
  }, [autosave, setup.kept]);

  // Leaving sends what is waiting; closing the tab with something unsaved asks first.
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      autosave.persist();
      if (!autosave.isClean()) event.preventDefault();
    };
    const pageHide = () => autosave.persist();
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("pagehide", pageHide);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("pagehide", pageHide);
      autosave.dispose();
      void refreshLists(queryClient, document.id);
    };
  }, [autosave, queryClient, document.id]);

  const reset = useCallback(
    (next: WriterDocument, nextContent: C) => {
      autosave.reset(next, nextContent);
      queryClient.setQueryData(documentKey(next.id), next);
      setGeneration((previous) => ({ key: previous.key + 1, content: nextContent }));
    },
    [autosave, queryClient],
  );

  const settle = async (choice: "mine" | "theirs") => {
    setSettling(true);
    try {
      if (choice === "mine") {
        if (!(await autosave.keepMine()))
          toast({ status: "failure", title: t("writer.conflict.failed"), id: "writer-conflict" });
      } else {
        const result = await autosave.takeTheirs();
        const theirs = result === null ? null : kind.parse(result.content);
        if (result !== null && theirs !== null) reset(result, theirs);
        else
          toast({ status: "failure", title: t("writer.conflict.failed"), id: "writer-conflict" });
      }
    } finally {
      setSettling(false);
    }
  };

  const toggleHistory = async () => {
    if (mode === "history") {
      setMode("edit");
      return;
    }
    await autosave.flush();
    setPanel(null);
    setMode("history");
  };

  return {
    autosave,
    state,
    generation,
    mode,
    setMode,
    panel,
    setPanel,
    settling,
    settle,
    asking,
    setAsking,
    proposal,
    stale,
    staleReason,
    onProposal,
    reset,
    toggleHistory,
    saved: () => autosave.flush().then((ok) => ok || autosave.isClean()),
  };
}
