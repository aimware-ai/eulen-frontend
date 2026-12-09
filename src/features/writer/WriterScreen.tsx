import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Ellipsis, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "../../components/dropdown";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { ApiError, useApiClient } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { when } from "../cards/format";
import { failureToast } from "../chat/failures";
import { useMe } from "../preferences/usePreferences";
import { createDocument, type DocumentSummary } from "./api";
import { useDeleteDocument } from "./actions";
import { documentKey, flatten, refreshLists, useDocuments } from "./queries";
import { WriterI18n } from "./WriterI18n";
import { isolate, kindWords, useT } from "./words";
import "./writer.css";

/** One document in the list: its title as the row's link, then its kind and when it was last edited. */
function DocumentRow({ document, now }: { document: DocumentSummary; now: number }) {
  const t = useT();
  const intl = useIntl();
  const timeZone = useMe().data?.timezone ?? undefined;
  const remove = useDeleteDocument();
  const kind = kindWords(t, document.kind);
  return (
    <li className="eulen-writer-row">
      <Link
        to="/writer/$documentId"
        params={{ documentId: document.id }}
        className="eulen-writer-row-link"
      >
        <span className="eulen-writer-row-title" dir="auto">
          {document.title}
        </span>
        <span className="eulen-writer-row-details">
          {[kind, t("writer.row.edited", { when: when(intl, document.updated_at, now, timeZone) })]
            .filter((part) => part !== null)
            .join(" · ")}
        </span>
      </Link>
      <Dropdown>
        <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
          <DropdownTrigger
            variant="ghost"
            size="sm"
            iconOnly
            label={t("writer.menu", { title: isolate(document.title) })}
          >
            <Ellipsis strokeWidth={2} />
          </DropdownTrigger>
        </Tooltip>
        <DropdownContent align="end" width="14rem">
          <DropdownItem
            icon={<Trash2 strokeWidth={2} />}
            variant="destructive"
            onClick={() => remove(document.id, document.title, false)}
          >
            {t("writer.delete")}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
    </li>
  );
}

/**
 * Starts a new document and opens it. A document needs a title, so it starts with the interface's
 * "Untitled document", which the student renames in place; it is never invented from their text.
 */
function NewDocumentButton() {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const start = () => {
    setBusy(true);
    createDocument(client, t("writer.untitled")).then(
      (document) => {
        queryClient.setQueryData(documentKey(document.id), document);
        void refreshLists(queryClient);
        void navigate({ to: "/writer/$documentId", params: { documentId: document.id } });
      },
      (error: unknown) => {
        setBusy(false);
        toast(failureToast(error, intl, t("writer.new.failed"), start, "writer-new"));
      },
    );
  };
  return (
    <Button variant="primary" leadingIcon={<Plus strokeWidth={2} />} loading={busy} onClick={start}>
      {t("writer.new")}
    </Button>
  );
}

function Documents() {
  const t = useT();
  const online = useOnline();
  const [now] = useState(() => Date.now());
  const query = useDocuments();
  const documents = flatten(query.data);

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
    body = (
      <StateMessage
        tone="empty"
        title={t("writer.empty.title")}
        description={t("writer.empty.body")}
        headingLevel={2}
      />
    );
  } else {
    body = (
      <>
        <ul className="eulen-writer-list-rows" aria-label={t("writer.list.label")}>
          {documents.map((document) => (
            <DocumentRow key={document.id} document={document} now={now} />
          ))}
        </ul>
        {query.isFetchNextPageError ? (
          <div className="eulen-writer-more" role="alert">
            <span>{t("writer.moreFailed")}</span>
            <Button variant="outline" size="sm" onClick={() => void query.fetchNextPage()}>
              {t("writer.tryAgain")}
            </Button>
          </div>
        ) : query.hasNextPage ? (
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
        <div className="eulen-writer-toolbar-row">
          <NewDocumentButton />
        </div>
        {online ? null : <output className="eulen-writer-offline">{t("writer.offline")}</output>}
        {body}
      </div>
    </div>
  );
}

/** `/writer` (32-writer.md §4.1): the student's documents, most recently edited first. */
export function WriterScreen() {
  return (
    <WriterI18n>
      <Documents />
    </WriterI18n>
  );
}
