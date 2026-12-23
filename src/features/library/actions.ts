import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { cue } from "../../lib/sound/sound";
import { type Filed, useCourseName } from "../courses/filing";
import { COURSE_WORK_KEY } from "../courses/queries";
import { failureToast } from "../chat/failures";
import { NEW_DRAFT, useDraftActions } from "../drafts";
import {
  fileItem,
  type ItemChange,
  type LibraryItem,
  removeItem,
  restoreItem,
  updateItem,
} from "./api";
import { dropItems, itemKey, refreshLibrary, writeItem } from "./queries";
import { isolate } from "../../lib/i18n/isolate";
import { titleOf } from "./words";

/**
 * What a student does to Library items, spoken through promises (as Chat's thread actions are): their
 * toasts arrive even when the control that started them is gone, as a removed row's menu is.
 */
export function useItemActions() {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const drafts = useDraftActions();
  const courseName = useCourseName();

  /** Removes at once, with Undo (A §12, L4). The rows leave before the backend answers. */
  function remove(items: readonly LibraryItem[]): Promise<void> {
    if (items.length === 0) return Promise.resolve();
    const ids = new Set(items.map((item) => item.id));
    const toastId = `library-remove-${[...ids].toSorted().join(",")}`;
    void queryClient.cancelQueries({ queryKey: ["library", "items"] });
    dropItems(queryClient, ids);
    cue("close", { emphasis: "subtle" });
    return Promise.allSettled(items.map((item) => removeItem(client, item.id))).then((results) => {
      const removed = items.filter((_, index) => results[index]?.status === "fulfilled");
      const failure = results.find((result) => result.status === "rejected");
      for (const item of removed) queryClient.removeQueries({ queryKey: itemKey(item.id) });
      refreshLibrary(queryClient);
      if (failure !== undefined) {
        toast(
          failureToast(
            failure.reason,
            intl,
            intl.formatMessage({ id: "library.removed.failed" }),
            () => void remove(items.filter((item) => !removed.includes(item))),
            `${toastId}-failed`,
          ),
        );
      }
      if (removed.length === 0) return;
      const first = removed[0];
      toast({
        id: toastId,
        title:
          removed.length === 1 && first !== undefined
            ? intl.formatMessage(
                { id: "library.removed.one" },
                { title: isolate(titleOf(first, intl)) },
              )
            : intl.formatMessage({ id: "library.removed.many" }, { count: removed.length }),
        action: {
          label: intl.formatMessage({ id: "library.removed.undo" }),
          onAction: () => void restore(removed),
        },
      });
    });
  }

  function restore(items: readonly LibraryItem[]): Promise<void> {
    cue("navigate", { emphasis: "subtle" });
    return Promise.allSettled(items.map((item) => restoreItem(client, item.id))).then((results) => {
      for (const result of results) {
        if (result.status === "fulfilled") writeItem(queryClient, result.value);
      }
      refreshLibrary(queryClient);
      const failure = results.find((result) => result.status === "rejected");
      if (failure !== undefined) {
        toast(
          failureToast(
            failure.reason,
            intl,
            intl.formatMessage({ id: "library.restored.failed" }),
            () => void restore(items.filter((_, index) => results[index]?.status === "rejected")),
          ),
        );
      }
    });
  }

  /** Brings back one removed earlier, from the list of what was removed: its row leaves once it is. */
  async function bringBack(id: string, title: string): Promise<void> {
    const toastId = `library-restore-${id}`;
    try {
      writeItem(queryClient, await restoreItem(client, id));
      refreshLibrary(queryClient);
      toast({
        id: toastId,
        status: "success",
        title: intl.formatMessage({ id: "library.restored.one" }, { title: isolate(title) }),
      });
    } catch (error) {
      toast(
        failureToast(
          error,
          intl,
          intl.formatMessage({ id: "library.restored.failed" }),
          () => void bringBack(id, title),
          toastId,
        ),
      );
    }
  }

  /**
   * Changes an item in place, at once, and puts it back with why if the backend refuses (optimistic,
   * `08-interaction.md` §6). Resolves with whether it was saved.
   */
  function change(item: LibraryItem, edit: ItemChange, failedTitle: string): Promise<boolean> {
    // A read on its way (the link's refresh, a list) would otherwise land over the change.
    void queryClient.cancelQueries({ queryKey: itemKey(item.id) });
    const current = () => queryClient.getQueryData<LibraryItem>(itemKey(item.id)) ?? item;
    const before = current();
    writeItem(queryClient, {
      ...before,
      ...edit,
      note: edit.note === undefined ? before.note : edit.note,
    });
    return updateItem(client, item.id, edit).then(
      (saved) => {
        writeItem(queryClient, saved);
        if (edit.tags !== undefined) refreshLibrary(queryClient);
        return true;
      },
      (error: unknown) => {
        // Only what this change touched goes back (another change may have been kept meanwhile),
        // then the item is read again for the backend's own word on it.
        const now = current();
        writeItem(queryClient, {
          ...now,
          ...(edit.title === undefined ? {} : { title: before.title }),
          ...(edit.tags === undefined ? {} : { tags: before.tags }),
          ...(edit.note === undefined ? {} : { note: before.note }),
        });
        void queryClient.invalidateQueries({ queryKey: itemKey(item.id) });
        toast(
          failureToast(
            error,
            intl,
            failedTitle,
            () => void change(item, edit, failedTitle),
            `library-edit-${item.id}`,
          ),
        );
        return false;
      },
    );
  }

  const rename = (item: LibraryItem, title: string) =>
    change(item, { title }, intl.formatMessage({ id: "library.renamed.failed" }));

  const setTags = (item: LibraryItem, tags: string[]) =>
    change(item, { tags }, intl.formatMessage({ id: "library.tags.failed" }));

  const saveNote = (item: LibraryItem, note: string) =>
    change(
      item,
      { note: note.trim() === "" ? null : note },
      intl.formatMessage({ id: "library.note.failed" }),
    );

  /** Puts items in a course, or takes them out, and says which of them moved. */
  async function fileEach(items: readonly LibraryItem[], course: string, present: boolean) {
    const results = await Promise.allSettled(
      items.map((item) => fileItem(client, item.id, course, present)),
    );
    for (const result of results) {
      if (result.status === "fulfilled") writeItem(queryClient, result.value);
    }
    refreshLibrary(queryClient);
    void queryClient.invalidateQueries({ queryKey: COURSE_WORK_KEY });
    const failure = results.find((result) => result.status === "rejected");
    return {
      done: items.filter((_, index) => results[index]?.status === "fulfilled"),
      left: items.filter((_, index) => results[index]?.status === "rejected"),
      reason: failure === undefined ? null : (failure.reason as unknown),
    };
  }

  /** Adds several items to a course at once, with one Undo for those it added (46-courses.md §4.3.1). */
  async function fileAll(items: readonly LibraryItem[], course: string): Promise<void> {
    const id = `library-file-${course}`;
    const adding = items.filter((item) => !item.course_ids.includes(course));
    const [{ done, left, reason }, name] = await Promise.all([
      fileEach(adding, course, true),
      courseName(course),
    ]);
    if (left.length > 0) {
      toast(
        failureToast(
          reason,
          intl,
          intl.formatMessage({ id: "library.filed.failed" }, { count: left.length, course: name }),
          () => void fileAll(left, course),
          `${id}-failed`,
        ),
      );
    }
    if (done.length === 0) {
      if (left.length === 0) {
        toast({ id, title: intl.formatMessage({ id: "library.filed.already" }, { course: name }) });
      }
      return;
    }
    const undo = async () => {
      const back = await fileEach(done, course, false);
      if (back.left.length > 0) {
        toast(
          failureToast(
            back.reason,
            intl,
            intl.formatMessage({ id: "filing.undo.failed" }),
            () => void fileEach(back.left, course, false),
            id,
          ),
        );
      }
    };
    toast({
      id,
      status: "success",
      title: intl.formatMessage({ id: "library.filed" }, { count: done.length, course: name }),
      action: { label: intl.formatMessage({ id: "filing.undo" }), onAction: () => void undo() },
    });
  }

  /** The item as filing under a course needs it (46-courses.md §4.3.1). */
  const filed = (item: LibraryItem): Filed => {
    const save = async (course: string, present: boolean) => {
      writeItem(queryClient, await fileItem(client, item.id, course, present));
      refreshLibrary(queryClient);
    };
    return {
      id: item.id,
      title: titleOf(item, intl),
      courses: item.course_ids,
      home: "library",
      add: (course) => save(course, true),
      takeOut: (course) => save(course, false),
    };
  };

  /**
   * Opens a new chat narrowed to the item (A §11): its scope chip replaces any the new chat's draft had,
   * and the words already typed there stay.
   */
  function askAbout(item: LibraryItem) {
    drafts.update(NEW_DRAFT, (draft) => ({
      ...draft,
      scope: { kind: "library_item", items: [{ id: item.id, label: titleOf(item, intl) }] },
    }));
    void navigate({ to: "/" });
  }

  return { remove, restore, bringBack, rename, setTags, saveNote, filed, fileAll, askAbout };
}
