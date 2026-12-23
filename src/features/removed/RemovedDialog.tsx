import { type RefObject, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalClose,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import "./removed.css";

/** One thing deleted and still kept. */
export interface RemovedEntry {
  id: string;
  title: string;
  /** What it is, in words, or null where its kind has none. */
  kind: string | null;
  deletedAt: string;
}

export interface RemovedWords {
  title: string;
  description: string;
  empty: string;
  failed: string;
  tryAgain: string;
  restore: string;
  /** Restore, naming the thing: the button's accessible name. */
  restoreNamed: (title: string) => string;
  deleted: (when: string) => string;
  close: string;
}

/**
 * What was deleted lately and can be brought back, for a list whose items are deleted with Undo (the
 * Library, the Writer): the way back once the Undo is gone. Restoring says so in the section's own way
 * and takes the row out.
 */
export function RemovedDialog({
  entries,
  pending,
  failed,
  onRetry,
  onRestore,
  onClose,
  words,
  finalFocus,
}: {
  entries: readonly RemovedEntry[];
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
  /** Brings one back; settles once the backend has answered. */
  onRestore: (entry: RemovedEntry) => Promise<unknown>;
  onClose: () => void;
  words: RemovedWords;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const intl = useIntl();
  const [restoring, setRestoring] = useState<ReadonlySet<string>>(new Set());
  const restore = (entry: RemovedEntry) => {
    setRestoring((all) => new Set(all).add(entry.id));
    void onRestore(entry).finally(() =>
      setRestoring((all) => {
        const next = new Set(all);
        next.delete(entry.id);
        return next;
      }),
    );
  };
  return (
    <Modal open onOpenChange={(open) => (open ? undefined : onClose())}>
      <ModalContent finalFocus={finalFocus}>
        <ModalHeader>
          <ModalTitle>{words.title}</ModalTitle>
          <ModalDescription>{words.description}</ModalDescription>
        </ModalHeader>
        <ModalBody>
          {pending ? (
            <Placeholder variant="rows" count={3} />
          ) : failed ? (
            <div className="eulen-removed-failed" role="alert">
              <p>{words.failed}</p>
              <Button variant="outline" size="sm" onClick={onRetry}>
                {words.tryAgain}
              </Button>
            </div>
          ) : entries.length === 0 ? (
            <p className="eulen-removed-details">{words.empty}</p>
          ) : (
            <ul className="eulen-removed-rows">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <span className="eulen-removed-words">
                    <span className="eulen-removed-title" dir="auto">
                      {entry.title}
                    </span>
                    <span className="eulen-removed-details">
                      {[
                        entry.kind,
                        words.deleted(intl.formatDate(entry.deletedAt, { dateStyle: "medium" })),
                      ]
                        .filter((part) => part !== null)
                        .join(" · ")}
                    </span>
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={words.restoreNamed(entry.title)}
                    loading={restoring.has(entry.id)}
                    onClick={() => restore(entry)}
                  >
                    {words.restore}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </ModalBody>
        <ModalFooter>
          <ModalClose>{words.close}</ModalClose>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
