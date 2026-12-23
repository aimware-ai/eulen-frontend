import { useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";
import { isolate } from "../../lib/i18n/isolate";
import { failureToast, inToast } from "../chat/failures";
import { fetchCourse, languageOf, nameIn } from "./api";
import type { FilingMessageId } from "./filing-messages";
import { COURSE_STALE_MS, COURSE_WORK_KEY, courseKey } from "./queries";

/** A Library item, a card set or a document, as filing it needs to know it. */
export interface Filed {
  id: string;
  /** Its name as shown. */
  title: string;
  /** The courses it is in: any number for a Library item, one at most for anything else. */
  courses: readonly string[];
  /** Where it stays when it is in no course, for the words that say so. */
  home: "library" | "cards" | "writer";
  /** Puts it in a course, and reads again whatever lists it. A card set or a document leaves the one it was in. */
  add: (course: string) => Promise<unknown>;
  /** Takes it out of a course it is in, and reads again whatever lists it. */
  takeOut: (course: string) => Promise<unknown>;
  /** The course whose page it is shown on, which is then the one its menu takes it out of. */
  here?: string;
}

/** One change of what it is in: into a course (`to`), out of one (`from`), or from one to another. */
interface Change {
  from: string | null;
  to: string | null;
}

/** A course's name for a notice. The move is what matters: one that cannot be read is "another course". */
export function useCourseName() {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  return async (id: string): Promise<string> => {
    try {
      const course = await queryClient.fetchQuery({
        queryKey: courseKey(id),
        queryFn: ({ signal }) => fetchCourse(client, id, signal),
        staleTime: COURSE_STALE_MS,
      });
      return isolate(nameIn(languageOf(intl), course));
    } catch {
      return intl.formatMessage({ id: "filing.unnamed" });
    }
  };
}

/**
 * Filing something under a course, or taking it out of one (46-courses.md §4.3.1). A Library item keeps the
 * other courses it is in. A card set or a document is in one at most, so filing it under another takes
 * it from the first: the notice then names both. Undo puts either back.
 */
export function useFiling() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const nameOf = useCourseName();
  const t = (id: FilingMessageId | AppMessageId, values?: Record<string, string>) =>
    intl.formatMessage({ id }, values);

  /** Makes a change; the same with its courses the other way round undoes it. */
  const save = async (thing: Filed, { from, to }: Change) => {
    if (to !== null) await thing.add(to);
    else if (from !== null) await thing.takeOut(from);
    // What the person is working in, and where they are in it, follows what is filed where.
    void queryClient.invalidateQueries({ queryKey: COURSE_WORK_KEY });
  };

  async function file(thing: Filed, change: Change): Promise<void> {
    const { from, to } = change;
    const id = `filing-${thing.id}`;
    const title = isolate(thing.title);
    try {
      await save(thing, change);
    } catch (error) {
      toast(
        failureToast(
          error,
          intl,
          t("filing.failed", { title }),
          () => void file(thing, change),
          id,
        ),
      );
      return;
    }
    const [fromName, toName] = await Promise.all([
      from === null ? null : nameOf(from),
      to === null ? null : nameOf(to),
    ]);
    const undo = () =>
      inToast(id, save(thing, { from: to, to: from }), {
        pending: t("filing.undoing"),
        success: t("filing.undone", { title }),
        failure: (error) => failureToast(error, intl, t("filing.undo.failed"), undo, id),
      });
    toast({
      id,
      status: "success",
      title:
        toName === null
          ? t("filing.takenOut", { title, from: fromName ?? "" })
          : fromName === null
            ? t("filing.added", { title, to: toName })
            : t("filing.moved", { title, from: fromName, to: toName }),
      ...(toName === null ? { description: t(`filing.kept.${thing.home}`) } : {}),
      action: { label: t("filing.undo"), onAction: undo },
    });
  }

  return file;
}
