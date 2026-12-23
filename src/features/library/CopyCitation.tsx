import { useQuery } from "@tanstack/react-query";
import { Copy, Quote } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
  ModalTitle,
  ModalTrigger,
} from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { Select } from "../../components/select";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { useLocale } from "../../lib/i18n/preference";
import { cue } from "../../lib/sound/sound";
import {
  CITATION_STYLES,
  type CitationSpans,
  type CitationStyle,
  citeReference,
  type LibraryItem,
} from "./api";
import type { MessageId } from "./messages";

const plain = (spans: CitationSpans) => spans.map((span) => span.text).join("");

/** The citation as a document pastes it, its italics kept; built as elements, so its text stays text. */
function markup(spans: CitationSpans): string {
  const holder = document.createElement("p");
  for (const { text, italic } of spans) {
    const part = document.createElement(italic ? "i" : "span");
    part.textContent = text;
    holder.append(part);
  }
  return holder.outerHTML;
}

/** Copies with the italics where the browser can, and as plain words where it cannot. */
async function copyCitation(spans: CitationSpans): Promise<void> {
  if (typeof ClipboardItem === "undefined") {
    await navigator.clipboard.writeText(plain(spans));
    return;
  }
  await navigator.clipboard.write([
    new ClipboardItem({
      "text/plain": new Blob([plain(spans)], { type: "text/plain" }),
      "text/html": new Blob([markup(spans)], { type: "text/html" }),
    }),
  ]);
}

function Written({ label, spans }: { label: string; spans: CitationSpans }) {
  const intl = useIntl();
  const copy = () => {
    copyCitation(spans).then(
      () => {
        cue("success", { emphasis: "subtle" });
        toast({
          id: "library-cited",
          status: "success",
          title: intl.formatMessage({ id: "library.cite.copied" }),
        });
      },
      () =>
        toast({
          id: "library-cited",
          status: "failure",
          title: intl.formatMessage({ id: "library.cite.copyFailed" }),
        }),
    );
  };
  return (
    <section className="eulen-library-cited" aria-label={label}>
      <h3>{label}</h3>
      <p dir="auto">
        {spans.map(({ text, italic }, index) =>
          // oxlint-disable-next-line react/no-array-index-key -- The parts of one line, never reordered.
          italic ? <i key={index}>{text}</i> : <span key={index}>{text}</span>,
        )}
      </p>
      <Button
        variant="outline"
        size="sm"
        leadingIcon={<Copy strokeWidth={2} />}
        aria-label={intl.formatMessage({ id: "library.cite.copyNamed" }, { name: label })}
        onClick={copy}
      >
        {intl.formatMessage({ id: "library.cite.copy" })}
      </Button>
    </section>
  );
}

/** The style chosen last, for as long as the tab is open: an essay's references share one. */
let lastStyle: CitationStyle = "apa";

function Citation({ item }: { item: LibraryItem }) {
  const intl = useIntl();
  const locale = useLocale();
  const client = useApiClient();
  const [style, setStyle] = useState<CitationStyle>(lastStyle);
  const t = (id: MessageId) => intl.formatMessage({ id });
  const written = useQuery({
    // The details are part of the key: a corrected reference is written again.
    queryKey: ["library", "citation", item.id, style, locale, item.reference],
    queryFn: ({ signal }) => citeReference(client, item.id, style, locale, signal),
  });
  return (
    <div className="eulen-library-form">
      <Select
        label={t("library.cite.style")}
        value={style}
        onValueChange={(value) => {
          const chosen = CITATION_STYLES.find((each) => each.id === value);
          if (chosen === undefined) return;
          lastStyle = chosen.id;
          setStyle(chosen.id);
        }}
        options={CITATION_STYLES.map(({ id, name }) => ({ value: id, label: name }))}
      />
      {written.isPending ? (
        <Placeholder variant="lines" count={3} />
      ) : written.isError || written.data === null ? (
        <StateMessage
          tone="failure"
          title={t("library.cite.failed")}
          reference={written.error instanceof ApiError ? written.error.correlationId : null}
          headingLevel={3}
          action={
            <Button variant="outline" onClick={() => void written.refetch()}>
              {t("library.tryAgain")}
            </Button>
          }
        />
      ) : (
        <>
          <Written label={t("library.cite.entry")} spans={written.data.entry} />
          <Written label={t("library.cite.inText")} spans={written.data.in_text} />
        </>
      )}
    </div>
  );
}

/** A reference ready to paste (26-library.md §4.3): its entry and its in-text citation, in a chosen style. */
export function CopyCitation({ item }: { item: LibraryItem }) {
  const intl = useIntl();
  return (
    <Modal>
      <ModalTrigger variant="outline" size="sm" leadingIcon={<Quote strokeWidth={2} />}>
        {intl.formatMessage({ id: "library.cite" })}
      </ModalTrigger>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>{intl.formatMessage({ id: "library.cite" })}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <Citation item={item} />
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
