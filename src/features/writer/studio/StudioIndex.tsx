import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../../components/button";
import { Placeholder } from "../../../components/placeholder";
import { StateMessage } from "../../../components/state-message";
import { toast } from "../../../components/toast/toast";
import { ApiError, useApiClient } from "../../../lib/api";
import { failureToast } from "../../chat/failures";
import { createDocument } from "../api";
import { documentKey, flatten, refreshLists, useDocuments } from "../queries";
import { StudioI18n, useStudioT } from "./StudioI18n";
import "../writer.css";

/**
 * The way into the proposed document workspace, for its review: the student's own documents, each
 * opening in it, with the screen in use today one link away for comparison. Spreadsheets and slides are
 * left out: the proposal is for documents first.
 */
function Documents() {
  const t = useStudioT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const query = useDocuments();
  const [starting, setStarting] = useState(false);
  const documents = flatten(query.data).filter((document) => document.kind === "doc");

  const start = () => {
    setStarting(true);
    createDocument(client, "doc", t("writer.untitled"), { blocks: [] }).then(
      (document) => {
        queryClient.setQueryData(documentKey(document.id), document);
        void refreshLists(queryClient);
        void navigate({
          to: "/proposed/writer/$documentId",
          params: { documentId: document.id },
        });
      },
      (error: unknown) => {
        setStarting(false);
        toast(failureToast(error, intl, t("writer.new.failed"), start, "writer-new-doc"));
      },
    );
  };

  let body;
  if (query.isPending) {
    body = <Placeholder variant="rows" count={6} />;
  } else if (query.isError && query.data === undefined) {
    body = (
      <StateMessage
        tone="failure"
        title={t("writer.failed.title")}
        reference={query.error instanceof ApiError ? query.error.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("writer.tryAgain")}
          </Button>
        }
      />
    );
  } else if (documents.length === 0 && !query.hasNextPage) {
    body = <p className="eulen-writer-muted">{t("studio.preview.none")}</p>;
  } else {
    body = (
      <>
        <ul className="eulen-writer-list-rows" aria-label={t("writer.list.label")}>
          {documents.map((document) => (
            <li key={document.id} className="eulen-writer-row">
              <Link
                to="/proposed/writer/$documentId"
                params={{ documentId: document.id }}
                className="eulen-writer-row-link"
              >
                <span className="eulen-writer-row-title" dir="auto">
                  {document.title}
                </span>
              </Link>
              <Link
                to="/writer/$documentId"
                params={{ documentId: document.id }}
                className="eulen-writer-row-details"
              >
                {t("studio.preview.current")}
              </Link>
            </li>
          ))}
        </ul>
        {query.hasNextPage ? (
          <Button
            variant="outline"
            className="eulen-writer-more-button"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {t("writer.more")}
          </Button>
        ) : null}
      </>
    );
  }

  return (
    <div className="eulen-settings-page eulen-writer-page">
      <div className="eulen-writer-column">
        <p className="eulen-writer-muted">{t("studio.preview.lead")}</p>
        <div className="eulen-writer-toolbar-row">
          <Button
            variant="primary"
            leadingIcon={<Plus strokeWidth={2} />}
            loading={starting}
            onClick={start}
          >
            {t("writer.new")}
          </Button>
        </div>
        {body}
      </div>
    </div>
  );
}

export function StudioIndex() {
  return (
    <StudioI18n>
      <Documents />
    </StudioI18n>
  );
}
