import type { RefObject } from "react";
import { useIntl } from "react-intl";
import { isolate } from "../../lib/i18n/isolate";
import { RemovedDialog } from "../removed/RemovedDialog";
import { useItemActions } from "./actions";
import { useRemovedItems } from "./queries";
import { kindWords, titleOf } from "./words";

/** How many removed items the backend lists. */
const MAX_REMOVED = 100;

/** What was removed from the Library lately, each with Bring back (26-library.md §4.1). */
export function RemovedItems({
  onClose,
  finalFocus,
}: {
  onClose: () => void;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const intl = useIntl();
  const query = useRemovedItems(true);
  const { bringBack } = useItemActions();
  return (
    <RemovedDialog
      entries={(query.data ?? []).map((item) => ({
        id: item.id,
        title: titleOf(item, intl),
        kind: intl.formatMessage({ id: kindWords(item.kind) }),
        deletedAt: item.deleted_at,
      }))}
      pending={query.isPending}
      failed={query.isError && query.data === undefined}
      onRetry={() => void query.refetch()}
      onRestore={(entry) => bringBack(entry.id, entry.title)}
      onClose={onClose}
      finalFocus={finalFocus}
      words={{
        title: intl.formatMessage({ id: "library.trash.title" }),
        description: intl.formatMessage({ id: "library.trash.body" }, { max: MAX_REMOVED }),
        empty: intl.formatMessage({ id: "library.trash.empty" }),
        failed: intl.formatMessage({ id: "library.trash.failed" }),
        tryAgain: intl.formatMessage({ id: "library.tryAgain" }),
        restore: intl.formatMessage({ id: "library.trash.restore" }),
        restoreNamed: (title) =>
          intl.formatMessage({ id: "library.trash.restore.label" }, { title: isolate(title) }),
        deleted: (at) => intl.formatMessage({ id: "library.trash.when" }, { when: at }),
        close: intl.formatMessage({ id: "modal.close" }),
      }}
    />
  );
}
