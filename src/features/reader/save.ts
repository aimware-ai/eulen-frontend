import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { cue } from "../../lib/sound/sound";
import { failureToast } from "../chat/failures";
import { savePassage } from "../library/api";
import { refreshLibrary, useLibraryCapabilities, writeItem } from "../library/queries";
import type { ReadableFile } from "./file";

/**
 * Saving a passage the student selected to the Library (35-reader.md §5.4, F2): a `pinned_passage` with
 * the file's title and the page, kept by the backend only if the words are in the file. Resolves with
 * whether it was saved (or was already there), so the button can say so.
 */
export function useSavePassage() {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const capabilities = useLibraryCapabilities().data;
  return useCallback(
    (file: ReadableFile, passage: { text: string; page: number }): Promise<boolean> => {
      // The backend's own limit, as it publishes it (`max_passage_length`), in characters (code points,
      // as the backend counts them).
      const most = capabilities?.max_passage_length;
      if (most !== undefined && Array.from(passage.text).length > most) {
        toast({
          id: "reader-save-failed",
          status: "failure",
          title: intl.formatMessage({ id: "reader.save.failed" }),
          description: intl.formatMessage({ id: "reader.save.tooLong" }, { most }),
        });
        return Promise.resolve(false);
      }
      const run = (): Promise<boolean> =>
        savePassage(
          client,
          { kind: file.kind === "library" ? "library_item" : "attachment", id: file.id },
          passage,
        ).then(
          (item) => {
            writeItem(queryClient, item);
            refreshLibrary(queryClient);
            cue("success", { emphasis: "subtle" });
            toast({
              id: `reader-saved-${item.id}`,
              status: "success",
              title: intl.formatMessage({
                id: item.existing ? "reader.save.existing" : "reader.save.saved",
              }),
              action: {
                label: intl.formatMessage({ id: "reader.save.open" }),
                onAction: () =>
                  void navigate({ to: "/library/$itemId", params: { itemId: item.id } }),
              },
            });
            return true;
          },
          (error: unknown) => {
            if (error instanceof ApiError && error.code === "passage_not_in_file") {
              toast({
                id: "reader-save-failed",
                status: "failure",
                title: intl.formatMessage({ id: "reader.save.failed" }),
                description: intl.formatMessage({ id: "reader.save.notInFile" }),
              });
            } else {
              toast(
                failureToast(
                  error,
                  intl,
                  intl.formatMessage({ id: "reader.save.failed" }),
                  // The button stands ready again: pressing it is how the student tries again.
                  null,
                  "reader-save-failed",
                ),
              );
            }
            return false;
          },
        );
      return run();
    },
    [client, queryClient, intl, navigate, capabilities],
  );
}
