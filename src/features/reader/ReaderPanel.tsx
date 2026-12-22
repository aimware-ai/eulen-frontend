import { minViewportWidth, PANEL_BESIDE_REM } from "../../lib/layout/scale";
import { useRouterAnchor } from "../chat/anchor";
import { useAskAboutPassage } from "./ask";
import type { CitedSource } from "../chat/source";
import { fileKindOf, readerHref } from "./file";
import { ReaderFrame } from "./ReaderFrame";
import { ReaderI18n } from "./ReaderI18n";

export interface ReaderPanelProps {
  /** The citation whose passage is shown. */
  citationId: string;
  /** The student's own file it quotes, as the backend confirmed it (`GET /v1/citations/{id}/source`). */
  source: CitedSource;
  /** The conversation beside it: asking about a passage goes to its composer. */
  threadId: string;
  /** Closes the panel: after asking, where the panel is a sheet over the composer. */
  onClose: () => void;
}

/** The width from which the source sits beside the conversation rather than in a sheet over it. */
const BESIDE = minViewportWidth(PANEL_BESIDE_REM);

/**
 * A cited passage of the student's own file, read beside the conversation (35-reader.md §4.2, R2): the
 * file opens at the passage, highlighted, and the conversation stays where the student was in it. The
 * full reader is one press away, at the same page.
 */
export function ReaderPanel({ citationId, source, threadId, onClose }: ReaderPanelProps) {
  const renderLink = useRouterAnchor();
  const askAbout = useAskAboutPassage();
  const kind = fileKindOf(source);
  const page = source.page ?? 1;
  return (
    <ReaderI18n>
      <ReaderFrame
        kind={kind}
        id={source.id}
        mode="panel"
        initialPage={page}
        target={source.page === null ? null : { page, quote: source.quote, bbox: source.bbox }}
        onAsk={(file, passage, question) => {
          // In a sheet the composer is behind it and cannot take focus: the sheet closes first.
          if (!window.matchMedia(BESIDE).matches) onClose();
          askAbout(file, passage, threadId, question);
        }}
        fullHref={(at) =>
          readerHref(kind, source.id, at === page ? { citation: citationId } : { page: at })
        }
        renderLink={renderLink}
        headingLevel={3}
      />
    </ReaderI18n>
  );
}
