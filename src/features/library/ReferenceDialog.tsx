import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type RefObject, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
import { Input } from "../../components/input";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Select } from "../../components/select";
import { Textarea } from "../../components/textarea";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { cue } from "../../lib/sound/sound";
import { focusFirstInvalid } from "../cards/invalid";
import { failureToast } from "../chat/failures";
import { addReference, editReference, type LibraryItem, type ReferenceFields } from "./api";
import type { MessageId } from "./messages";
import { refreshLibrary, writeItem } from "./queries";
import {
  fieldsOf,
  formOf,
  MORE,
  problemsOf,
  REFERENCE_KINDS,
  type ReferenceKind,
  type ReferenceLine,
} from "./reference";

const KIND_WORDS: Readonly<Record<ReferenceKind, MessageId>> = {
  article: "library.reference.kind.article",
  book: "library.reference.kind.book",
  chapter: "library.reference.kind.chapter",
  conference: "library.reference.kind.conference",
  thesis: "library.reference.kind.thesis",
  report: "library.reference.kind.report",
  dataset: "library.reference.kind.dataset",
  webpage: "library.reference.kind.webpage",
  misc: "library.reference.kind.misc",
};

/** What it appeared in, by what it is. */
const VENUE_WORDS: Readonly<Partial<Record<ReferenceKind, MessageId>>> = {
  article: "library.reference.venue.journal",
  chapter: "library.reference.venue.book",
  conference: "library.reference.venue.proceedings",
  webpage: "library.reference.venue.site",
};

const LINE_WORDS: Readonly<Record<Exclude<ReferenceLine, "venue">, MessageId>> = {
  title: "library.title.label",
  published_on: "library.reference.published",
  volume: "library.reference.volume",
  issue: "library.reference.issue",
  pages: "library.reference.pages",
  publisher: "library.reference.publisher",
  place: "library.reference.place",
  edition: "library.reference.edition",
  doi: "library.item.doi",
  url: "library.item.link",
  accessed_on: "library.reference.accessed",
};

const PROBLEM_WORDS: Readonly<Partial<Record<ReferenceLine, MessageId>>> = {
  title: "library.reference.need.title",
  published_on: "library.reference.need.date",
  accessed_on: "library.reference.need.day",
  doi: "library.reference.need.doi",
  url: "library.reference.need.url",
};

/** Addresses, numbers and dates read left to right in either language. */
const LTR: ReadonlySet<ReferenceLine> = new Set(["doi", "url", "published_on", "accessed_on"]);

/**
 * A reference's details, to check, write or correct (26-library.md §4.3): what a DOI or link gave, an
 * empty form, or an item's own. Most references need the first few fields; the rest wait behind "More
 * details", open where any of them is filled or wrong.
 */
export function ReferenceDialog({
  item = null,
  fields,
  onClose,
  onSaved,
  finalFocus,
}: {
  /** The reference being corrected; null adds a new one. */
  item?: LibraryItem | null;
  fields: Partial<ReferenceFields>;
  onClose: () => void;
  onSaved?: (item: LibraryItem) => void;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const formId = useId();
  const formElement = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState(() => formOf(fields));
  const [problems, setProblems] = useState<ReadonlySet<ReferenceLine>>(new Set());
  const [more, setMore] = useState(() => MORE.some((key) => form[key] !== ""));
  const [saving, setSaving] = useState(false);
  const t = (id: MessageId) => intl.formatMessage({ id });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const found = problemsOf(form);
    setProblems(found);
    if (found.size > 0) {
      if (found.has("accessed_on")) setMore(true);
      focusFirstInvalid(formElement.current);
      return;
    }
    setSaving(true);
    const written = fieldsOf(form, fields);
    const work =
      item === null ? addReference(client, written) : editReference(client, item.id, written);
    work.then(
      (saved) => {
        cue("success", { emphasis: "subtle" });
        writeItem(queryClient, saved);
        refreshLibrary(queryClient);
        const existing = "existing" in saved && saved.existing === true;
        toast({
          id: "library-reference-saved",
          status: "success",
          title: t(existing && item === null ? "library.uploads.existing" : "library.save.saved"),
        });
        onSaved?.(saved);
        onClose();
      },
      (error: unknown) => {
        cue("error");
        setSaving(false);
        toast(failureToast(error, intl, t("library.reference.failed"), null));
      },
    );
  };

  const line = (key: ReferenceLine, hint?: MessageId) => {
    const problem = problems.has(key) ? PROBLEM_WORDS[key] : undefined;
    return (
      <Input
        label={t(
          key === "venue"
            ? (VENUE_WORDS[form.kind] ?? "library.reference.venue.other")
            : LINE_WORDS[key],
        )}
        value={form[key]}
        onValueChange={(value) => setForm((all) => ({ ...all, [key]: value }))}
        dir={LTR.has(key) ? "ltr" : "auto"}
        {...(hint === undefined ? {} : { description: t(hint) })}
        {...(problem === undefined ? {} : { error: t(problem) })}
      />
    );
  };

  const people = (key: "authors" | "editors") => (
    <Textarea
      label={t(key === "authors" ? "library.reference.authors" : "library.reference.editors")}
      description={t("library.reference.people.hint")}
      value={form[key]}
      onValueChange={(value) => setForm((all) => ({ ...all, [key]: value }))}
      rows={2}
      autoResize
      dir="auto"
    />
  );

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <ModalContent finalFocus={finalFocus}>
        <ModalHeader>
          <ModalTitle>
            {t(item === null ? "library.reference.add" : "library.reference.edit")}
          </ModalTitle>
          {item === null && (fields.title ?? "") !== "" ? (
            <ModalDescription>{t("library.reference.check")}</ModalDescription>
          ) : null}
        </ModalHeader>
        <ModalBody>
          <form
            ref={formElement}
            id={formId}
            className="eulen-library-form"
            onSubmit={submit}
            noValidate
          >
            <Select
              label={t("library.reference.kind")}
              value={form.kind}
              onValueChange={(value) =>
                setForm((all) => ({
                  ...all,
                  kind: REFERENCE_KINDS.find((kind) => kind === value) ?? all.kind,
                }))
              }
              options={REFERENCE_KINDS.map((kind) => ({ value: kind, label: t(KIND_WORDS[kind]) }))}
            />
            {line("title")}
            {people("authors")}
            {line("published_on", "library.reference.published.hint")}
            {line("venue")}
            {line("doi")}
            {line("url")}
            <Disclosure label={t("library.reference.more")} open={more} onOpenChange={setMore}>
              <div className="eulen-library-form">
                {line("volume")}
                {line("issue")}
                {line("pages")}
                {line("publisher")}
                {line("place")}
                {line("edition")}
                {people("editors")}
                {line("accessed_on", "library.reference.accessed.hint")}
              </div>
            </Disclosure>
          </form>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {intl.formatMessage({ id: "modal.cancel" })}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={saving}
            loadingLabel={t("library.save.saving")}
          >
            {t(item === null ? "library.reference.add.save" : "library.note.save")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
