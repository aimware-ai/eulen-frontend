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

/** A Library item or a card set, as filing it needs to know it. */
export interface Filed {
  id: string;
  /** Its name as shown. */
  title: string;
  /** The course it is in, or null. */
  course: string | null;
  /** Where it stays when it is in no course, for the words that say so. */
  home: "library" | "cards";
  /** Files it under a course, or under none, and reads again whatever lists it. */
  save: (course: string | null) => Promise<unknown>;
}

/**
 * Filing something under a course, or taking it out of the one it is in (46-courses.md §4.3.1). A thing is
 * in one course at most, so filing it under another takes it from the first: the notice always names
 * both, and Undo puts it back.
 */
export function useFiling() {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const t = (id: FilingMessageId | AppMessageId, values?: Record<string, string>) =>
    intl.formatMessage({ id }, values);

  /** A course's name for a notice. The move is what matters: one that cannot be read is "another course". */
  const nameOf = async (id: string): Promise<string> => {
    try {
      const course = await queryClient.fetchQuery({
        queryKey: courseKey(id),
        queryFn: ({ signal }) => fetchCourse(client, id, signal),
        staleTime: COURSE_STALE_MS,
      });
      return isolate(nameIn(languageOf(intl), course));
    } catch {
      return t("filing.unnamed");
    }
  };

  const save = async (thing: Filed, course: string | null) => {
    await thing.save(course);
    // What the person is working in, and where they are in it, follows what is filed where.
    void queryClient.invalidateQueries({ queryKey: COURSE_WORK_KEY });
  };

  async function file(thing: Filed, to: string | null): Promise<void> {
    const from = thing.course;
    if (from === to) return;
    const id = `filing-${thing.id}`;
    const title = isolate(thing.title);
    try {
      await save(thing, to);
    } catch (error) {
      toast(
        failureToast(error, intl, t("filing.failed", { title }), () => void file(thing, to), id),
      );
      return;
    }
    const [fromName, toName] = await Promise.all([
      from === null ? null : nameOf(from),
      to === null ? null : nameOf(to),
    ]);
    const undo = () =>
      inToast(id, save(thing, from), {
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
