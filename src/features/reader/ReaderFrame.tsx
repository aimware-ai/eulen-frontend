import { SquareArrowOutUpRight } from "lucide-react";
import { lazy, type ReactNode, Suspense, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { ProgressBar } from "../../components/progress-bar";
import { Spinner } from "../../components/spinner/Spinner";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { reasonWords } from "../attachments/failures";
import type { PassageQuestion } from "./ask";
import { readerPages } from "./focus";
import { type FileKind, PDF, type ReadableFile, useFileBytes, useReadableFile } from "./file";
import type { PassageTarget, ReaderFailure, ReaderViewProps } from "./ReaderView";
import { useSavePassage } from "./save";
import "./reader-frame.css";

/** The viewer, Lector and PDF.js, loaded the first time a file is shown (§8.1 D: 200 KB on demand). */
const ReaderView = lazy(() => import("./ReaderView"));
/** Writing a card from a passage, loaded when a student first makes one. */
const PassageCard = lazy(() => import("../cards/PassageCard"));

export interface ReaderFrameProps {
  kind: FileKind;
  id: string;
  mode: "page" | "panel";
  initialPage: number;
  target?: PassageTarget | null | undefined;
  onPageChange?: ReaderViewProps["onPageChange"];
  onAsk?:
    | ((
        file: ReadableFile,
        passage: { text: string; page: number },
        question?: PassageQuestion,
      ) => void)
    | undefined;
  fullHref?: ReaderViewProps["fullHref"];
  renderLink?: ReaderViewProps["renderLink"];
  /** The heading level of a state's title: 2 on the reader's page, 3 in a panel. */
  headingLevel: 2 | 3;
  /** Where "not in your Library" leads (the reader's page only). */
  backAction?: ReactNode;
  /** The way back, at the toolbar's start (the reader's page only). */
  leading?: ReactNode;
}

function NewTab({ href }: { href: string | null }) {
  const intl = useIntl();
  if (href === null) return null;
  return (
    <ButtonLink
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      variant="outline"
      trailingIcon={<SquareArrowOutUpRight strokeWidth={2} className="eulen-icon-directional" />}
      aria-description={intl.formatMessage({ id: "reader.link.opensNew" })}
    >
      {intl.formatMessage({ id: "reader.newTab" })}
    </ButtonLink>
  );
}

/** Where a quiz on one section of a Library file is made: its pages, and its title for the set's. */
function sectionQuizHref(id: string, section: { title: string; from: number; to: number }): string {
  const search = new URLSearchParams({
    from: "library_item",
    id,
    kind: "quiz",
    page_from: String(section.from),
    page_to: String(section.to),
  });
  if (section.title !== "") search.set("title", section.title);
  return `/cards/new?${search.toString()}`;
}

/** Getting the file: its share once the storage has said how big it is. */
export function Arriving({ received, total }: { received: number; total: number | null }) {
  const intl = useIntl();
  return (
    <div className="eulen-reader-arriving">
      <Placeholder variant="block" ratio={1.3} />
      <ProgressBar
        label={intl.formatMessage({ id: "reader.loading" })}
        value={total === null || total === 0 ? null : received}
        max={total ?? 1}
      />
    </div>
  );
}

/**
 * The reader with every state before a file is on screen (35-reader.md §8): the file being found,
 * still being read by Eulen, failed, not the student's or removed, not a PDF, arriving with its share,
 * failed to arrive or offline; then the viewer, with its own refusals (a password, a damaged file).
 */
export function ReaderFrame({
  kind,
  id,
  mode,
  initialPage,
  target,
  onPageChange,
  onAsk,
  fullHref,
  renderLink,
  headingLevel,
  backAction,
  leading,
}: ReaderFrameProps) {
  const intl = useIntl();
  const online = useOnline();
  const file = useReadableFile(kind, id);
  const isPdf = file.data?.mime === PDF;
  const bytes = useFileBytes(isPdf ? file.data : undefined);
  const [failure, setFailure] = useState<ReaderFailure | null>(null);
  const savePassage = useSavePassage();
  // A new attempt opens the file afresh: the viewer reads its bytes again from the start.
  const [attempt, setAttempt] = useState(0);
  // The passage a card is being made from.
  const [passage, setPassage] = useState<{ text: string; page: number } | null>(null);

  const message = (props: Omit<Parameters<typeof StateMessage>[0], "headingLevel">) => (
    <div className="eulen-reader-state">
      <StateMessage {...props} headingLevel={headingLevel} />
    </div>
  );
  const tryAgain = (retry: () => void) => (
    <Button variant="outline" onClick={retry}>
      {intl.formatMessage({ id: "reader.tryAgain" })}
    </Button>
  );

  if (file.isPending) return <Arriving received={0} total={null} />;

  // A failed refresh of a file already open keeps it open (its next refresh, or the bytes' own renewal,
  // recovers); only a file never read, or one the backend says is gone, shows the failure.
  const gone = file.isError && file.error instanceof ApiError && file.error.code === "not_found";
  if (file.isError && (file.data === undefined || gone)) {
    const error = file.error;
    if (error instanceof ApiError && error.code === "not_found") {
      return message({
        tone: "unavailable",
        title: intl.formatMessage({ id: `reader.notFound.${kind}.title` }),
        description: intl.formatMessage({ id: `reader.notFound.${kind}.body` }),
        action: backAction,
      });
    }
    if (!online) {
      return message({
        tone: "unavailable",
        title: intl.formatMessage({ id: "reader.offline.title" }),
        description: intl.formatMessage({ id: "reader.offline.body" }),
        action: tryAgain(() => void file.refetch()),
      });
    }
    return message({
      tone: "failure",
      title: intl.formatMessage({ id: "reader.failed.title" }),
      reference: error instanceof ApiError ? error.correlationId : null,
      action: tryAgain(() => void file.refetch()),
    });
  }

  const readable = file.data;
  if (readable === undefined) return <Arriving received={0} total={null} />;
  if (readable.status === "reading") {
    return (
      <div className="eulen-reader-state">
        <output className="eulen-reader-reading">
          <Spinner />
          <span>
            <strong>{intl.formatMessage({ id: "reader.reading.title" })}</strong>
            <span>{intl.formatMessage({ id: "reader.reading.body" })}</span>
          </span>
        </output>
      </div>
    );
  }
  if (readable.status !== "ready") {
    return message({
      tone: "failure",
      title: intl.formatMessage({ id: "reader.readFailed.title" }),
      description: reasonWords(readable.errorReason, intl),
    });
  }
  if (!isPdf) {
    return message({
      tone: "unavailable",
      title: intl.formatMessage({ id: "reader.notPdf.title" }),
      description: intl.formatMessage({ id: "reader.notPdf.body" }),
      action: <NewTab href={readable.url} />,
    });
  }
  if (failure !== null) {
    const words: Record<ReaderFailure, [title: string, body: string | null]> = {
      password: ["reader.password.title", "reader.password.body"],
      damaged: ["reader.damaged.title", "reader.damaged.body"],
      failed: ["reader.failed.title", null],
    };
    const [title, body] = words[failure];
    return message({
      tone: failure === "failed" ? "failure" : "unavailable",
      title: intl.formatMessage({ id: title }),
      description: body === null ? undefined : intl.formatMessage({ id: body }),
      action:
        failure === "failed" ? (
          tryAgain(() => {
            setFailure(null);
            setAttempt((count) => count + 1);
          })
        ) : (
          <NewTab href={readable.url} />
        ),
    });
  }
  if (bytes.isError) {
    if (!online) {
      return message({
        tone: "unavailable",
        title: intl.formatMessage({ id: "reader.offline.title" }),
        description: intl.formatMessage({ id: "reader.offline.body" }),
        action: tryAgain(() => void bytes.refetch()),
      });
    }
    return message({
      tone: "failure",
      title: intl.formatMessage({ id: "reader.failed.title" }),
      reference: bytes.error instanceof ApiError ? bytes.error.correlationId : null,
      action: tryAgain(() => void bytes.refetch()),
    });
  }
  if (bytes.data === undefined) {
    return (
      <Arriving received={bytes.arrival?.received ?? 0} total={bytes.arrival?.total ?? null} />
    );
  }

  return (
    <Suspense fallback={<Arriving received={1} total={1} />}>
      <ReaderView
        key={attempt}
        data={bytes.data}
        title={readable.title}
        mode={mode}
        initialPage={initialPage}
        target={target}
        onPageChange={onPageChange}
        onAsk={
          onAsk === undefined
            ? undefined
            : (selected, question) => onAsk(readable, selected, question)
        }
        onMakeCard={setPassage}
        onSave={(selected) => savePassage(readable, selected)}
        // Only a Library file can have a set made from some of its pages.
        quizHref={kind === "library" ? (section) => sectionQuizHref(id, section) : undefined}
        fullHref={fullHref}
        newTabHref={readable.url}
        renderLink={renderLink}
        leading={leading}
        onFailed={setFailure}
      />
      {passage === null ? null : (
        <Suspense fallback={null}>
          <PassageCard
            file={readable}
            passage={passage}
            onClose={() => setPassage(null)}
            returnFocus={readerPages}
          />
        </Suspense>
      )}
    </Suspense>
  );
}
