import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { failureToast } from "../chat/failures";
import { pinPassage } from "./api";
import { LibraryI18n } from "./LibraryI18n";
import { refreshLibrary, writeItem } from "./queries";

/**
 * "Save to Library" under a source's quote (26-library.md §4.5; A §10): saves the cited passage. The
 * backend returns the item already there when it was saved before, so pressing it twice never makes
 * two. Keyed by the citation where it is used, so another source starts unsaved.
 */
function SaveButton({ citationId }: { citationId: string }) {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");

  const save = () => {
    setState("saving");
    pinPassage(client, citationId).then(
      (item) => {
        setState("saved");
        writeItem(queryClient, item);
        refreshLibrary(queryClient);
        toast({
          id: `library-saved-${citationId}`,
          status: "success",
          title: intl.formatMessage({ id: "library.saved.toast" }),
          action: {
            label: intl.formatMessage({ id: "library.saved.open" }),
            onAction: () => void navigate({ to: "/library/$itemId", params: { itemId: item.id } }),
          },
        });
      },
      (error: unknown) => {
        setState("idle");
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "library.save.failed" }),
            save,
            `library-save-${citationId}`,
          ),
        );
      },
    );
  };

  return (
    <Button
      variant="outline"
      size="sm"
      leadingIcon={
        state === "saved" ? <BookmarkCheck strokeWidth={2} /> : <Bookmark strokeWidth={2} />
      }
      loading={state === "saving"}
      loadingLabel={intl.formatMessage({ id: "library.save.saving" })}
      // Saved: nothing more to do here (the toast's Open leads to it); focus stays where it was.
      disabled={state === "saved"}
      focusableWhenDisabled
      onClick={() => {
        if (state === "idle") save();
      }}
    >
      {intl.formatMessage({ id: state === "saved" ? "library.save.saved" : "library.save" })}
    </Button>
  );
}

/** The button in the Library's words, which load with it (not with the first page). */
export function SaveToLibrary({ citationId }: { citationId: string }) {
  return (
    <LibraryI18n>
      <SaveButton citationId={citationId} />
    </LibraryI18n>
  );
}
