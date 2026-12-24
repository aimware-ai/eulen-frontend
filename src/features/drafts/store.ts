import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "../../lib/api/zod";
import { createStore, type StoreApi } from "zustand/vanilla";
import type { AttachmentFailure } from "../attachments/failures";
import type { TurnMode } from "../conversation";

/**
 * The composer's unsent work, one draft per thread and one for the new chat (19-workspace-architecture.md
 * §7, W4): its words, its files (names, types, sizes and where each upload stands, never the bytes), its
 * narrowing, the skills chosen and the queue or steer choice. Kept for the tab's life in
 * `sessionStorage`, so a reload keeps the words; closing the tab, signing out or another account
 * signing in removes it (`DraftsProvider`).
 */

/** The new chat's draft, before its thread exists. */
export const NEW_DRAFT = "new";

/**
 * Where one file stands on its way to the backend. The backend's own reading of it, once it has it
 * (`uploaded`), is read from `GET /v1/attachments/{id}`, never kept here.
 * - `hashing`: its digest is being computed;
 * - `opening`: the backend is being told about it;
 * - `uploading`: its bytes are going to storage (`progress`);
 * - `uploaded`: the backend has it (`serverId`);
 * - `failed`: it will not go, for `failure`.
 */
export type AttachmentStage = "hashing" | "opening" | "uploading" | "uploaded" | "failed";

export interface DraftAttachment {
  /** This tab's own id for it, stable from the moment it is chosen. */
  localId: string;
  name: string;
  size: number;
  /** The type declared to the backend: the registry's, matched from the file. */
  mime: string;
  stage: AttachmentStage;
  /** From 0 to 1 while `uploading`. */
  progress: number | null;
  /** The backend's id, once it has opened the upload. */
  serverId: string | null;
  failure: AttachmentFailure | null;
}

/** One source a message is narrowed to, with the name the student chose it by. */
export interface DraftSource {
  id: string;
  label: string;
}

/**
 * What the message is narrowed to (`ScopeRequest`): sources of one kind, in the order chosen, at
 * least one; exactly one catalogue course (46-courses.md §4.4); none for what the student studies,
 * which takes no ids.
 */
export type DraftScope =
  | { kind: "attachment" | "library_item" | "document"; items: readonly DraftSource[] }
  | { kind: "course"; items: readonly [DraftSource] }
  | { kind: "course_context"; items: readonly [] };

export interface Draft {
  text: string;
  attachments: readonly DraftAttachment[];
  scope: DraftScope | null;
  /** The skill chosen in each category, by category id. */
  skills: Readonly<Record<string, string | null>>;
  mode: TurnMode;
}

/**
 * Teach-back, by the category it is in and its id (eulen-backend `services/skills.py`): the student
 * explains, and Eulen finds what is missing. Chosen for a message that starts one.
 */
export const TEACH_BACK = { study_method: "teach-back" } as const;

export const EMPTY_DRAFT: Draft = {
  text: "",
  attachments: [],
  scope: null,
  skills: {},
  mode: "queue",
};

export function isEmptyDraft(draft: Draft): boolean {
  return (
    draft.text.trim() === "" &&
    draft.attachments.length === 0 &&
    draft.scope === null &&
    Object.values(draft.skills).every((skill) => skill === null || skill === undefined)
  );
}

/** What was typed after `sent`: what follows it, or everything where its own words were changed. */
export function typedSince(text: string, sent: string): string {
  return text.startsWith(sent) ? text.slice(sent.length).trimStart() : text;
}

/** What of `draft` came after `sent` was taken from it, for the next message (doc 19 §7). */
export function leftAfter(draft: Draft, sent: Draft): Draft {
  const taken = new Set(sent.attachments.map((attachment) => attachment.localId));
  return {
    ...EMPTY_DRAFT,
    text: typedSince(draft.text, sent.text),
    attachments: draft.attachments.filter((attachment) => !taken.has(attachment.localId)),
    scope: draft.scope === sent.scope ? null : draft.scope,
    skills: draft.skills === sent.skills ? {} : draft.skills,
  };
}

/** A refused message put back into `draft`, before what was written since (doc 19 §7). */
export function withRefused(draft: Draft, refused: Draft): Draft {
  return {
    text: draft.text.trim() === "" ? refused.text : `${refused.text}\n\n${draft.text}`,
    attachments: [...refused.attachments, ...draft.attachments],
    scope: draft.scope ?? refused.scope,
    skills: { ...refused.skills, ...draft.skills },
    mode: "queue",
  };
}

/** A question asked from outside the field, put in it where nothing is written yet. */
export function withQuestion(draft: Draft, question: string): Draft {
  return draft.text.trim() === "" ? { ...draft, text: question } : draft;
}

interface DraftsState {
  drafts: Readonly<Record<string, Draft>>;
}

export interface DraftsActions {
  /** Changes one draft. A draft that ends up empty is forgotten. */
  update(key: string, change: (draft: Draft) => Draft): void;
  /** Changes one file of a draft, wherever that draft is now (it may have moved, `move`). */
  updateAttachment(localId: string, change: (attachment: DraftAttachment) => DraftAttachment): void;
  /**
   * Moves a draft to another key: the new chat's draft to the thread its first message created, before
   * the address changes, so nothing is lost if that send is refused (doc 19 §7).
   */
  move(from: string, to: string): void;
  /** Forgets every draft: the account signed out. */
  clear(): void;
}

export type DraftsStore = StoreApi<DraftsState & DraftsActions>;

/** The storage key for one account's drafts. */
export function draftsStorageKey(userId: string): string {
  return `eulen.drafts.${userId}`;
}

/**
 * What a stored draft must look like to be restored. Storage is this tab's, but a draft written by an
 * older version of the app, or damaged, is dropped rather than shown half-read.
 */
const failureSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("too_large"), maxBytes: z.number() }),
  z.object({ kind: z.literal("not_accepted") }),
  z.object({ kind: z.literal("empty") }),
  z.object({ kind: z.literal("unreadable") }),
  z.object({ kind: z.literal("interrupted") }),
  z.object({ kind: z.literal("upload_failed") }),
  z.object({ kind: z.literal("connection") }),
  z.object({
    kind: z.literal("refused"),
    message: z.string().nullable(),
    reference: z.string().nullable(),
  }),
]);

const storedDraftSchema = z.object({
  text: z.string(),
  attachments: z.array(
    z.object({
      localId: z.string(),
      name: z.string(),
      size: z.number(),
      mime: z.string(),
      stage: z.enum(["hashing", "opening", "uploading", "uploaded", "failed"]),
      progress: z.number().nullable(),
      serverId: z.string().nullable(),
      failure: failureSchema.nullable(),
    }),
  ),
  scope: z
    .union([
      z.object({
        kind: z.enum(["attachment", "library_item", "document"]),
        items: z.array(z.object({ id: z.string(), label: z.string() })).min(1),
      }),
      z.object({
        kind: z.literal("course"),
        items: z.tuple([z.object({ id: z.string(), label: z.string() })]),
      }),
      z.object({ kind: z.literal("course_context"), items: z.tuple([]) }),
      // A draft kept before a message could be narrowed to several sources: its one source.
      z
        .object({ kind: z.enum(["attachment", "library_item"]), id: z.string(), label: z.string() })
        .transform(({ kind, id, label }) => ({ kind, items: [{ id, label }] })),
    ])
    .nullable(),
  skills: z.record(z.string(), z.string().nullable()),
  mode: z.enum(["queue", "steer"]),
});

/** A file that was on its way when the page went away has lost its bytes: it can only be removed. */
function afterReload(attachment: DraftAttachment): DraftAttachment {
  if (attachment.stage === "uploaded" || attachment.stage === "failed") return attachment;
  return { ...attachment, stage: "failed", progress: null, failure: { kind: "interrupted" } };
}

function withoutEmpty(drafts: Readonly<Record<string, Draft>>, key: string, draft: Draft) {
  if (!isEmptyDraft(draft)) return { ...drafts, [key]: draft };
  const { [key]: _forgotten, ...rest } = drafts;
  return rest;
}

export function createDraftsStore(userId: string, storage: Storage): DraftsStore {
  return createStore<DraftsState & DraftsActions>()(
    persist(
      (set) => ({
        drafts: {},
        update: (key, change) =>
          set(({ drafts }) => ({
            drafts: withoutEmpty(drafts, key, change(drafts[key] ?? EMPTY_DRAFT)),
          })),
        updateAttachment: (localId, change) =>
          set(({ drafts }) => {
            const entry = Object.entries(drafts).find(([, draft]) =>
              draft.attachments.some((attachment) => attachment.localId === localId),
            );
            if (entry === undefined) return {};
            const [key, draft] = entry;
            return {
              drafts: {
                ...drafts,
                [key]: {
                  ...draft,
                  attachments: draft.attachments.map((attachment) =>
                    attachment.localId === localId ? change(attachment) : attachment,
                  ),
                },
              },
            };
          }),
        move: (from, to) =>
          set(({ drafts }) => {
            const draft = drafts[from];
            if (draft === undefined || from === to) return {};
            const { [from]: _moved, ...rest } = drafts;
            return { drafts: { ...rest, [to]: draft } };
          }),
        clear: () => set({ drafts: {} }),
      }),
      {
        name: draftsStorageKey(userId),
        storage: createJSONStorage(() => storage),
        partialize: ({ drafts }) => ({ drafts }),
        merge: (persisted, current) => {
          const saved = z
            .object({ drafts: z.record(z.string(), z.unknown()) })
            .safeParse(persisted);
          const drafts: Record<string, Draft> = {};
          for (const [key, value] of Object.entries(saved.success ? saved.data.drafts : {})) {
            const draft = storedDraftSchema.safeParse(value);
            if (draft.success) {
              drafts[key] = { ...draft.data, attachments: draft.data.attachments.map(afterReload) };
            }
          }
          return { ...current, drafts };
        },
      },
    ),
  );
}
