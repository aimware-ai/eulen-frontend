import { useCanGoBack, useNavigate, useParams, useRouter, useSearch } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { ButtonLink, IconButton } from "../../components/button";
import { Tooltip } from "../../components/tooltip";
import { toast } from "../../components/toast/toast";
import { useSession } from "../../lib/auth";
import { useRouterAnchor } from "../chat/anchor";
import { useAskAboutPassage } from "./ask";
import { useCitedSource } from "../chat/source";
import { type FileKind, fileKindOf } from "./file";
import { useKeepPlace, useOpeningPlace } from "./place";
import { Arriving, ReaderFrame } from "./ReaderFrame";
import { ReaderI18n } from "./ReaderI18n";
import type { ReaderSearch } from "./search";
import type { PassageTarget } from "./ReaderView";
import "./reader-screen.css";

/** How long the page on screen rests before the address and this device's memory follow it. */
const PAGE_SETTLE_MS = 600;

function useFileId(kind: FileKind): string {
  const params: { itemId?: string; attachmentId?: string } = useParams({ strict: false });
  return (kind === "library" ? params.itemId : params.attachmentId) ?? "";
}

/**
 * A file on the reader's own address (34-reader-architecture.md §3): `?page=` opens it there and follows
 * the page as the student reads, with `replace`, so Back leaves the reader rather than paging back
 * through it; `?citation=` shows that citation's passage, when the backend confirms it quotes this file.
 * Without either, a file opens where the student last left it, on any of their devices.
 */
function ReaderPage({ kind }: { kind: FileKind }) {
  const intl = useIntl();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const session = useSession();
  const userId = session.status === "signed_in" ? session.userId : null;
  const id = useFileId(kind);
  const search: ReaderSearch = useSearch({ strict: false });
  const citation = search.citation;
  const cited = useCitedSource(citation ?? null);
  const askAbout = useAskAboutPassage();

  // The citation's passage, only if the backend says it quotes this very file.
  const target = useMemo<PassageTarget | null>(() => {
    const source = cited.data;
    if (source === null || source === undefined || source.page === null) return null;
    if (fileKindOf(source) !== kind || source.id !== id) return null;
    return { page: source.page, quote: source.quote, bbox: source.bbox };
  }, [cited.data, kind, id]);

  // Where to open: the address's page, the citation's, the student's last place (the later of the
  // server's and this device's, F4), or the start. Decided once per file, so the page following the
  // reader does not reopen it.
  // Whether the address named where to open, as the reader opened (the address names the page after).
  const [named] = useState(() => search.page !== undefined || search.citation !== undefined);
  const remembered = useOpeningPlace(kind, id, userId, !named);
  const [chosen, setOpening] = useState<{ page: number; restored: boolean } | null>(() =>
    search.page === undefined ? null : { page: search.page, restored: false },
  );
  const rememberedPage = remembered.place?.page ?? null;
  const opening = useMemo(
    () =>
      chosen ??
      (rememberedPage === null
        ? { page: 1, restored: false }
        : { page: rememberedPage, restored: true }),
    [chosen, rememberedPage],
  );
  const keepPlace = useKeepPlace(kind, id, userId);
  const initialPage = target?.page ?? opening.page;
  // Starting over from the first page opens the file afresh there (its bytes are still at hand).
  const [restart, setRestart] = useState(0);

  // A citation still being confirmed holds the reader back, so it opens at the passage, not before it.
  const waitingForCitation = search.citation !== undefined && cited.isPending;
  // The student's place is asked for first (at most a few seconds), so the file opens there.
  const waitingForPlace = !named && !remembered.settled;

  // The address follows the page in place (`replace`): Back leaves the reader, it does not page back.
  const goToPage = useCallback(
    (page: number) => {
      // Only while the reader is still the page on screen: a page that settles just as the student
      // goes Back must not put the reader back over where they went.
      const here = `/read/${kind}/${encodeURIComponent(id)}`;
      if (!window.location.pathname.endsWith(here)) return;
      // The citation stays in the address while its page is on screen; paging away leaves it, so a
      // reload opens where the student is, not back at the passage.
      const keep = citation !== undefined && target !== null && target.page === page;
      const next: ReaderSearch = { ...(keep ? { citation } : {}), page };
      if (kind === "library") {
        void navigate({
          to: "/read/library/$itemId",
          params: { itemId: id },
          search: next,
          replace: true,
        });
      } else {
        void navigate({
          to: "/read/attachment/$attachmentId",
          params: { attachmentId: id },
          search: next,
          replace: true,
        });
      }
    },
    [navigate, kind, id, citation, target],
  );

  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settle.current), []);
  // Opened where the student left off: said once the file is on screen at that page, never before (a
  // file that fails to open was not opened anywhere), with the way back to the start.
  const told = useRef(false);
  const moved = useRef(false);
  const tellRestored = useCallback(() => {
    told.current = true;
    toast({
      id: `reader-restored-${id}`,
      title: intl.formatMessage({ id: "reader.restored" }, { page: opening.page }),
      sound: "silent",
      action: {
        label: intl.formatMessage({ id: "reader.restored.start" }, { page: 1 }),
        onAction: () => {
          moved.current = true;
          keepPlace(1);
          setOpening({ page: 1, restored: false });
          setRestart((count) => count + 1);
          goToPage(1);
        },
      },
    });
  }, [id, intl, opening.page, keepPlace, goToPage]);

  const onPageChange = useCallback(
    (page: number) => {
      if (
        !told.current &&
        opening.restored &&
        opening.page > 1 &&
        target === null &&
        page === opening.page
      ) {
        tellRestored();
      }
      clearTimeout(settle.current);
      settle.current = setTimeout(() => {
        // The page the file merely opened at is not a place the student read to: keeping it would put
        // an older place over a newer one from another device the server could not say in time.
        if (page !== initialPage) moved.current = true;
        if (moved.current) keepPlace(page);
        goToPage(page);
      }, PAGE_SETTLE_MS);
    },
    [keepPlace, goToPage, opening, target, tellRestored, initialPage],
  );

  // Back: where the student came from in this tab, or else the file's own page (a Library file) or
  // the new chat (an attachment, whose conversation the reader does not know).
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const backLabel = intl.formatMessage({ id: "reader.back" });
  const back = (
    <Tooltip label={backLabel} side="bottom">
      <IconButton
        variant="ghost"
        size="sm"
        label={backLabel}
        onClick={() => {
          if (canGoBack) router.history.back();
          else if (kind === "library")
            void navigate({ to: "/library/$itemId", params: { itemId: id } });
          else void navigate({ to: "/" });
        }}
      >
        <ArrowLeft strokeWidth={2} className="eulen-icon-directional" />
      </IconButton>
    </Tooltip>
  );

  return (
    <div className="eulen-reader-screen">
      {waitingForCitation || waitingForPlace ? (
        <Arriving received={0} total={null} />
      ) : (
        <ReaderFrame
          key={restart}
          kind={kind}
          id={id}
          mode="page"
          initialPage={initialPage}
          target={target}
          onPageChange={onPageChange}
          onAsk={(file, passage, question) => askAbout(file, passage, null, question)}
          renderLink={renderLink}
          headingLevel={2}
          leading={back}
          backAction={
            kind === "library" ? (
              <ButtonLink href="/library" render={renderLink} variant="outline">
                {intl.formatMessage({ id: "reader.notFound.back" })}
              </ButtonLink>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

/** The reader on its own address: a Library file or a chat attachment (35-reader.md §4.1). */
export function ReaderScreen({ kind }: { kind: FileKind }) {
  return (
    <ReaderI18n>
      <ReaderPage kind={kind} />
    </ReaderI18n>
  );
}
