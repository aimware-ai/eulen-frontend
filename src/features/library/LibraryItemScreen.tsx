import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  Download,
  GalleryVerticalEnd,
  MessageSquareText,
  PencilLine,
  SquareArrowOutUpRight,
} from "lucide-react";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { InlineRename } from "../../components/inline-rename";
import { Placeholder } from "../../components/placeholder";
import { RetractedNote } from "../../components/source/Retracted";
import { SourcePassage } from "../../components/source/SourcePassage";
import { Spinner } from "../../components/spinner/Spinner";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { ApiError, readFailure, useApiClient } from "../../lib/api";
import { saveBlob } from "../../lib/save-blob";
import { reasonWords } from "../attachments/failures";
import { FreeAnswerUsed } from "../billing/FreeAnswer";
import { useFreeAnswer } from "../capabilities";
import { flatten, useSets } from "../cards/queries";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { useItemActions } from "./actions";
import { fetchReferencesFile, isReading, type LibraryItem, type ReferenceFormat } from "./api";
import { NoteEditor, TagEditor } from "./Editors";
import { useCitationExport } from "./exports";
import { ItemMenu } from "./ItemMenu";
import { useItemPicture } from "./picture";
import { useLibraryCapabilities, useLibraryItem, useReferences } from "./queries";
import { authorsLine, detailLine, titleOf } from "./words";
import { CopyCitation } from "./CopyCitation";
import { LibraryI18n } from "./LibraryI18n";
import type { MessageId } from "./messages";
import { Recording } from "./Recording";
import { ReferenceDialog } from "./ReferenceDialog";
import { validateItemSearch } from "./search";
import { isRecording } from "./time";
import "./library.css";

/** A paper's own reference list, read from the file by the backend, with its downloads. */
function ReferencesSection({ item }: { item: LibraryItem }) {
  const intl = useIntl();
  const client = useApiClient();
  const references = useReferences(item.id, item.has_references);
  const [busy, setBusy] = useState<ReferenceFormat | null>(null);
  if (!item.has_references) return null;

  const download = (format: ReferenceFormat) => {
    setBusy(format);
    fetchReferencesFile(client, item.id, format)
      .then((blob) => saveBlob(blob, format === "bibtex" ? "references.bib" : "references.ris"))
      .catch((error: unknown) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "library.references.downloadFailed" }),
            () => download(format),
          ),
        ),
      )
      .finally(() => setBusy(null));
  };

  return (
    <section className="eulen-library-section" aria-labelledby="eulen-library-references">
      <h3 className="eulen-library-label" id="eulen-library-references">
        {intl.formatMessage(
          { id: "library.references.title" },
          { count: references.data?.references.length ?? 0 },
        )}
      </h3>
      <div className="eulen-library-actions">
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<Download strokeWidth={2} />}
          loading={busy === "bibtex"}
          onClick={() => download("bibtex")}
        >
          {intl.formatMessage({ id: "library.references.bibtex" })}
        </Button>
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<Download strokeWidth={2} />}
          loading={busy === "ris"}
          onClick={() => download("ris")}
        >
          {intl.formatMessage({ id: "library.references.ris" })}
        </Button>
      </div>
      {references.isPending ? <Placeholder variant="lines" count={3} /> : null}
      {references.isError ? (
        <p className="eulen-library-muted" role="alert">
          {intl.formatMessage({ id: "library.references.failed" })}
        </p>
      ) : null}
      {references.data === undefined ? null : (
        <ol className="eulen-library-references">
          {references.data.references.map((reference, index) => (
            // The backend's list has no ids; its order is fixed for a file.
            // oxlint-disable-next-line react/no-array-index-key
            <li key={index} dir="auto">
              {reference.raw ??
                [
                  reference.authors.length === 0 ? null : intl.formatList(reference.authors),
                  reference.year,
                  reference.title,
                  reference.journal,
                ]
                  .filter((part) => part !== null && part !== "")
                  .join(". ")}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * The sets made from this item (29-flashcards.md §4.7), each a link to it; nothing at all while there
 * are none, or when they cannot be read: the item's page is not the place to report the sets' failures.
 */
function CardSetsSection({ itemId }: { itemId: string }) {
  const intl = useIntl();
  const sets = flatten(useSets({ source: { kind: "library_item", id: itemId } }).data);
  if (sets.length === 0) return null;
  return (
    <section className="eulen-library-section" aria-labelledby="eulen-library-cards">
      <h3 className="eulen-library-label" id="eulen-library-cards">
        {intl.formatMessage({ id: "library.cards.title" })}
      </h3>
      <ul className="eulen-library-sets">
        {sets.map((set) => (
          <li key={set.id}>
            <Link to="/cards/$setId" params={{ setId: set.id }} dir="auto">
              {set.title}
            </Link>
            <span className="eulen-library-muted">
              {intl.formatMessage({ id: "library.cards.count" }, { count: set.card_count })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Where in print a reference is: what a citation needs, shown only where the reference has it. */
const PRINTED = [
  ["volume", "library.reference.volume"],
  ["issue", "library.reference.issue"],
  ["pages", "library.reference.pages"],
  ["publisher", "library.reference.publisher"],
] as const satisfies readonly (readonly [string, MessageId])[];

/** What an item holds: a file's picture, a recording to play, or its reading state, a passage's words, a reference's details. */
function ItemContent({ item }: { item: LibraryItem }) {
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const picture = useItemPicture(item);
  const title = titleOf(item, intl);
  const { t: startAt = null } = validateItemSearch(useSearch({ strict: false }));

  if (item.kind === "upload") {
    if (isReading(item)) {
      return (
        <output className="eulen-library-reading">
          <Spinner />
          {intl.formatMessage({ id: "library.readingFile" })}
        </output>
      );
    }
    if (item.ingest_status === "failed") {
      return (
        <div className="eulen-library-failed" role="alert">
          <p>{intl.formatMessage({ id: "library.readFailed" })}</p>
          <p className="eulen-library-muted">{reasonWords(item.error_reason, intl)}</p>
        </div>
      );
    }
    if (isRecording(item.mime)) return <Recording itemId={item.id} startAt={startAt} />;
    if (picture.isPending && picture.fetchStatus === "fetching") {
      return <Placeholder variant="block" ratio={0.75} />;
    }
    if (picture.isError) {
      return (
        <p className="eulen-library-muted" role="alert">
          {intl.formatMessage({ id: "library.item.pictureFailed" })}
        </p>
      );
    }
    if (picture.data !== undefined) {
      return (
        <img className="eulen-library-picture" src={picture.data} alt={title} decoding="async" />
      );
    }
    return null;
  }

  if (item.kind === "pinned_passage" && item.passage !== null) {
    const source = item.passage.source_file;
    return (
      <>
        <SourcePassage
          title={item.passage.source_title}
          page={item.passage.page}
          quote={item.passage.text}
        />
        {source === null ? null : (
          // From the student's own file, while it can be read: the reader at the passage's page (F2).
          <div className="eulen-library-actions">
            <ButtonLink
              href={`/read/${source.kind === "library_item" ? "library" : "attachment"}/${encodeURIComponent(source.id)}${item.passage.page === null ? "" : `?page=${item.passage.page}`}`}
              render={renderLink}
              variant="outline"
              leadingIcon={<BookOpen strokeWidth={2} />}
            >
              {intl.formatMessage({ id: "library.passage.read" })}
            </ButtonLink>
          </div>
        )}
      </>
    );
  }

  const reference = item.reference;
  if (reference === null) return null;
  const authors = authorsLine(item, intl);
  return (
    <dl className="eulen-library-reference">
      {authors === null ? null : (
        <div>
          <dt className="eulen-visually-hidden">
            {intl.formatMessage({ id: "library.item.details" })}
          </dt>
          <dd dir="auto">{authors}</dd>
        </div>
      )}
      {reference.venue === null ? null : (
        <div>
          <dt className="eulen-visually-hidden">
            {intl.formatMessage({ id: "library.item.details" })}
          </dt>
          <dd dir="auto">{reference.venue}</dd>
        </div>
      )}
      {PRINTED.map(([key, label]) => {
        const value = reference.fields?.[key] ?? null;
        return value === null ? null : (
          <div key={key}>
            <dt>{intl.formatMessage({ id: label })}</dt>
            <dd dir="auto">{value}</dd>
          </div>
        );
      })}
      {reference.doi === null ? null : (
        <div>
          <dt>{intl.formatMessage({ id: "library.item.doi" })}</dt>
          <dd>
            <a
              href={`https://doi.org/${encodeURI(reference.doi)}`}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
            >
              {reference.doi}
            </a>
          </dd>
        </div>
      )}
      {reference.url === null || !/^https?:\/\//i.test(reference.url) ? null : (
        <div>
          <dt>{intl.formatMessage({ id: "library.item.link" })}</dt>
          <dd>
            <a href={reference.url} target="_blank" rel="noopener noreferrer" dir="ltr">
              {reference.url}
            </a>
          </dd>
        </div>
      )}
    </dl>
  );
}

function ItemPage() {
  const intl = useIntl();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const { itemId } = useParams({ from: "/_app/library/$itemId" });
  const query = useLibraryItem(itemId);
  const capabilities = useLibraryCapabilities().data;
  const actions = useItemActions();
  const exportCitation = useCitationExport();
  const [renaming, setRenaming] = useState(false);
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  // With the free answer used, a question about it would be refused.
  const refused = useFreeAnswer() === "used";

  const back = (
    <ButtonLink
      href="/library"
      render={renderLink}
      variant="ghost"
      size="sm"
      leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
      className="eulen-library-back"
    >
      {intl.formatMessage({ id: "library.item.back" })}
    </ButtonLink>
  );

  const failure = readFailure(query);
  let body;
  if (failure !== null) {
    const missing = failure instanceof ApiError && failure.code === "not_found";
    body = missing ? (
      <StateMessage
        tone="unavailable"
        character="failed"
        title={intl.formatMessage({ id: "library.item.notFound.title" })}
        description={intl.formatMessage({ id: "library.item.notFound.body" })}
        headingLevel={2}
        action={
          <ButtonLink href="/library" render={renderLink} variant="outline">
            {intl.formatMessage({ id: "library.item.notFound.back" })}
          </ButtonLink>
        }
      />
    ) : (
      <StateMessage
        tone="failure"
        character="failed"
        title={intl.formatMessage({ id: "library.item.failed" })}
        reference={failure instanceof ApiError ? failure.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {intl.formatMessage({ id: "library.tryAgain" })}
          </Button>
        }
      />
    );
  } else if (query.data === undefined) {
    body = <Placeholder variant="lines" count={4} />;
  } else {
    const item = query.data;
    const title = titleOf(item, intl);
    const usable = !isReading(item) && item.ingest_status !== "failed";
    body = (
      <article className="eulen-library-item" aria-label={title}>
        <header className="eulen-library-item-header">
          {renaming ? (
            <InlineRename
              value={item.title}
              label={intl.formatMessage({ id: "library.title.label" })}
              maxLength={capabilities?.max_title_length}
              onSave={(name) => {
                setRenaming(false);
                if (name.trim() !== item.title) void actions.rename(item, name.trim());
              }}
              onCancel={() => setRenaming(false)}
            />
          ) : (
            <h2 className="eulen-library-item-title" id="eulen-library-item-title" dir="auto">
              {title}
            </h2>
          )}
          <ItemMenu
            title={title}
            size="sm"
            onRename={() => setRenaming(true)}
            onExport={(format) => exportCitation({ kind: "item", id: item.id }, format)}
            filing={actions.filed(item)}
            onRemove={() => {
              void actions.remove([item]);
              void navigate({ to: "/library" });
            }}
          />
        </header>
        <p className="eulen-library-muted" dir="auto">
          {detailLine(item, intl, { long: true })}
        </p>
        {item.source_retracted ? <RetractedNote /> : null}
        {usable && refused ? <FreeAnswerUsed /> : null}
        <div className="eulen-library-actions">
          {usable ? (
            <Button
              disabled={refused}
              leadingIcon={<MessageSquareText strokeWidth={2} />}
              onClick={() => actions.askAbout(item)}
            >
              {intl.formatMessage({ id: "library.ask" })}
            </Button>
          ) : null}
          {usable ? (
            <ButtonLink
              href={`/cards/new?from=library_item&id=${item.id}`}
              render={renderLink}
              variant="outline"
              leadingIcon={<GalleryVerticalEnd strokeWidth={2} />}
            >
              {intl.formatMessage({ id: "library.cards.make" })}
            </ButtonLink>
          ) : null}
          {item.url !== null && item.mime === "application/pdf" ? (
            // A PDF opens in Eulen's reader (35-reader.md §4.1, which resolves A L5).
            <ButtonLink
              href={`/read/library/${encodeURIComponent(item.id)}`}
              render={renderLink}
              variant="outline"
              leadingIcon={<BookOpen strokeWidth={2} />}
            >
              {intl.formatMessage({ id: "library.read" })}
            </ButtonLink>
          ) : null}
          {item.url === null || item.mime === "application/pdf" ? null : (
            <ButtonLink
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              variant="outline"
              trailingIcon={
                <SquareArrowOutUpRight strokeWidth={2} className="eulen-icon-directional" />
              }
              aria-description={intl.formatMessage({ id: "library.item.opensNew" })}
            >
              {intl.formatMessage({ id: "library.open" })}
            </ButtonLink>
          )}
        </div>
        <ItemContent item={item} />
        {item.reference === null || item.reference.fields === null ? null : (
          <div className="eulen-library-actions">
            <CopyCitation item={item} />
            <Button
              ref={editButton}
              variant="outline"
              size="sm"
              leadingIcon={<PencilLine strokeWidth={2} />}
              onClick={() => setEditing(true)}
            >
              {intl.formatMessage({ id: "library.reference.edit" })}
            </Button>
            {editing ? (
              <ReferenceDialog
                item={item}
                fields={item.reference.fields}
                onClose={() => setEditing(false)}
                finalFocus={editButton}
              />
            ) : null}
          </div>
        )}
        <section className="eulen-library-section" aria-labelledby="eulen-library-tags">
          <h3 className="eulen-library-label" id="eulen-library-tags">
            {intl.formatMessage({ id: "library.tags.title" })}
          </h3>
          <TagEditor
            tags={item.tags}
            maxTags={capabilities?.max_tags ?? null}
            maxLength={capabilities?.max_tag_length ?? null}
            onChange={(tags) => void actions.setTags(item, tags)}
          />
        </section>
        <section className="eulen-library-section" aria-labelledby="eulen-library-note">
          <h3 className="eulen-library-label" id="eulen-library-note">
            {intl.formatMessage({ id: "library.note.title" })}
          </h3>
          <NoteEditor
            note={item.note}
            maxLength={capabilities?.max_note_length ?? null}
            onSave={(note) => actions.saveNote(item, note)}
          />
        </section>
        <ReferencesSection item={item} />
        <CardSetsSection itemId={item.id} />
      </article>
    );
  }

  return (
    <div className="eulen-settings-page eulen-library-page">
      <div className="eulen-library-column">
        {back}
        {body}
      </div>
    </div>
  );
}

/** One item of the Library (26-library.md §4.3, §5): what it is, what it holds, and what to do with it. */
export function LibraryItemScreen() {
  return (
    <LibraryI18n>
      <ItemPage />
    </LibraryI18n>
  );
}
