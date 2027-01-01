import { TriangleAlert } from "lucide-react";
import type { Path, TRange } from "platejs";
import {
  Plate,
  PlateContent,
  useEditorRef,
  useEditorSelector,
  usePlateEditor,
} from "platejs/react";
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { Select } from "../../components/select";
import { RetractedBadge } from "../../components/source/Retracted";
import { toast } from "../../components/toast/toast";
import { useLocale } from "../../lib/i18n/preference";
import { opening } from "./AskPanel";
import { DOC_VIEWS } from "./BlocksView";
import { CiteDialog } from "./CiteDialog";
import { closedAt } from "./closed";
import { caretBlock, currentLink, inHeading } from "./commands";
import {
  type Block,
  citationSchema,
  type DocContent,
  DOC_KIND,
  type EditorValue,
  type FormulaElement,
  fromEditor,
  type MathElement,
  toEditor,
} from "./content";
import { FormulaDialog } from "./FormulaDialog";
import {
  changeFormula,
  currentFormula,
  type FormulaDraft,
  insertBibliography,
  insertFormula,
} from "./insert";
import { handleObjectKey } from "./keys";
import { ObjectActionsContext } from "./objects";
import { findInText, showInText } from "./quotes";
import { useRetractedSources } from "./retracted";
import { WRITER_PLUGINS } from "./schema";
import {
  OUTLINE_KEY,
  PAGE_WIDTH_KEY,
  PAGE_WIDTHS,
  type PageWidth,
  useDeviceChoice,
} from "./studio/device";
import { Outline } from "./studio/Outline";
import { StudioToolbar } from "./studio/StudioToolbar";
import { outlineOf, sectionOf, wordsIn } from "./studio/text";
import { handleShortcut, LinkDialog } from "./Toolbar";
import { useReferences } from "./useReferences";
import { isolate } from "../../lib/i18n/isolate";
import { useT } from "./words";
import {
  type AreaProps,
  type KindEditor,
  useEditingWork,
  useWorkspaceLayout,
  Workspace,
} from "./Workspace";

/**
 * A document's editing area (31-writer-architecture.md §10, 37-writer-document-workspace.md §4): the
 * text on Plate, as a page on the desk; its formatting toolbar; its outline at the inline start; and
 * under the page the word count, what is cited where the cursor rests, and the page's width. The ask's
 * part is the block the cursor is in.
 */
function DocArea(props: AreaProps<DocContent>) {
  const { autosave, content } = props;
  const [value, setValue] = useState<EditorValue>(() => toEditor(content));
  const editor = usePlateEditor({ plugins: WRITER_PLUGINS, value });
  const work = useEditingWork(props, DOC_EDITOR);
  return (
    <Plate
      editor={editor}
      readOnly={work.readOnly}
      onValueChange={({ value: next }) => {
        setValue(next);
        autosave.edit(fromEditor(next));
      }}
    >
      <DocWorkspace area={props} work={work} value={value} />
    </Plate>
  );
}

function isPageWidth(value: string | null): value is PageWidth {
  return PAGE_WIDTHS.some((width) => width === value);
}

/** How many words the text being edited holds; a review or a version is not counted. */
function WordCount({ count }: { count: number }) {
  const t = useT();
  const { editing } = useWorkspaceLayout();
  return <p className="eulen-studio-words">{editing ? t("studio.words", { count }) : null}</p>;
}

/** The page's width, offered where the page stands on a desk: edge to edge, it would change nothing. */
function WidthChoice({
  value,
  onChange,
}: {
  value: PageWidth;
  onChange: (next: PageWidth) => void;
}) {
  const t = useT();
  const { desk, editing } = useWorkspaceLayout();
  // A review and a version always fit the window, so there is nothing to choose while one is read.
  if (!desk || !editing) return null;
  return (
    <Select
      aria-label={t("studio.width.label")}
      className="eulen-studio-width"
      variant="ghost"
      size="sm"
      value={value}
      options={PAGE_WIDTHS.map((each) => ({ value: each, label: t(`studio.width.${each}`) }))}
      onValueChange={(next) => {
        if (isPageWidth(next)) onChange(next);
      }}
    />
  );
}

/**
 * The shared workspace, inside the editor's provider: it reads where the cursor is (the outline's
 * current heading, the part an ask may be about, the cited passage).
 */
function DocWorkspace({
  area,
  work,
  value,
}: {
  area: AreaProps<DocContent>;
  work: ReturnType<typeof useEditingWork<DocContent, Block>>;
  value: EditorValue;
}) {
  const t = useT();
  const locale = useLocale();
  const editor = useEditorRef();
  const { autosave } = area;
  const [pageWidth, setPageWidth] = useDeviceChoice(PAGE_WIDTH_KEY, PAGE_WIDTHS, "fit");

  // Read after the keystroke is drawn: typing never waits for the outline or the count.
  const read = useDeferredValue(value);
  const entries = useMemo(() => outlineOf(read), [read]);
  const words = useMemo(() => wordsIn(read, locale), [read, locale]);
  const caret = useEditorSelector((current) => caretBlock(current), [], {
    equalityFn: (a, b) => a?.index === b?.index && a?.start === b?.start,
  });
  const at = useEditorSelector((current) => current.selection?.anchor.path[0] ?? null, []);

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkSelection, setLinkSelection] = useState<TRange | null>(null);
  const openLink = useCallback(() => {
    const link = currentLink(editor);
    if (editor.selection === null || (editor.api.isCollapsed() && link === null)) {
      toast({ title: t("writer.link.selectFirst"), id: "writer-link" });
      return;
    }
    setLinkSelection(editor.selection);
    setLinkOpen(true);
  }, [editor, t]);

  const { references, cite, setStyle } = useReferences(editor, value, work.readOnly);
  // The dialogs are opened over a place in the text, which is given back to them when they act.
  const [formula, setFormula] = useState<{
    initial: FormulaDraft | null;
    path: Path | null;
    selection: TRange | null;
    inline: boolean;
  } | null>(null);
  const [citing, setCiting] = useState<{ selection: TRange | null; inText: boolean } | null>(null);
  const editFormula = useCallback(
    (element: FormulaElement | MathElement) => {
      const path = editor.api.findPath(element);
      if (path === undefined) return;
      setFormula({
        initial:
          element.type === "math"
            ? { tex: element.tex, display: true }
            : { tex: element.run.text, display: false },
        path,
        selection: editor.selection,
        inline: closedAt(editor, path) !== null,
      });
    },
    [editor],
  );
  const objects = useMemo(() => ({ editFormula }), [editFormula]);
  const closeFormula = () => {
    setFormula(null);
    editor.tf.focus();
  };

  return (
    <ObjectActionsContext value={objects}>
      <Workspace
        area={area}
        editor={DOC_EDITOR}
        work={work}
        place="page"
        pageWidth={pageWidth}
        toolbar={
          <StudioToolbar
            disabled={work.readOnly}
            onLink={openLink}
            insert={{
              references,
              onFormula: () => {
                const current = currentFormula(editor);
                if (current !== null) editFormula(current.element);
                else {
                  setFormula({
                    initial: null,
                    path: null,
                    selection: editor.selection,
                    inline: closedAt(editor) !== null,
                  });
                }
              },
              onCite: () =>
                setCiting({
                  selection: editor.selection,
                  inText: !inHeading(editor) && closedAt(editor)?.[0]["type"] !== "code",
                }),
              onBibliography: () => {
                insertBibliography(editor, t("writer.bibliography.heading"), references.style);
                editor.tf.focus();
              },
              onStyle: setStyle,
            }}
          />
        }
        start={{
          title: t("studio.outline.title"),
          closeLabel: t("studio.outline.close"),
          storageKey: OUTLINE_KEY,
          order: "after",
          content: <Outline entries={entries} current={sectionOf(entries, at)} />,
        }}
        surface={
          <div className="eulen-writer-surface" data-reading-text="">
            <PlateContent
              className="eulen-writer-editor"
              aria-label={t("writer.editor.label")}
              aria-multiline="true"
              spellCheck
              onKeyDown={(event) => {
                if (!work.readOnly && handleObjectKey(event, editor, { editFormula })) return;
                handleShortcut(event, editor, {
                  link: openLink,
                  save: () => void autosave.flush(),
                });
              }}
            />
          </div>
        }
        strip={
          <>
            <WordCount count={words} />
            <CitationNote />
            <RetractedLine />
            <WidthChoice value={pageWidth} onChange={setPageWidth} />
          </>
        }
        scope={{
          part:
            caret === null
              ? null
              : {
                  target: { type: "block", index: caret.index },
                  label: t("writer.ask.scope.block", { start: opening(caret.start) }),
                },
          partNone: t("writer.ask.scope.blockNone"),
          partHelp: t("writer.ask.scope.blockHelp"),
          whole: t("writer.ask.scope.whole"),
        }}
        onShowQuote={(quote) => {
          const range = findInText(editor, quote);
          if (range === null) return false;
          showInText(editor, range);
          return true;
        }}
        onPanelClosed={() => editor.tf.focus()}
      />
      {linkOpen ? (
        <LinkDialog
          open={linkOpen}
          onOpenChange={setLinkOpen}
          initial={currentLink(editor)?.url ?? ""}
          selection={linkSelection}
        />
      ) : null}
      {formula === null ? null : (
        <FormulaDialog
          initial={formula.initial}
          inline={formula.inline}
          onApply={(draft) => {
            if (formula.path !== null) changeFormula(editor, formula.path, draft);
            else {
              if (formula.selection !== null) editor.tf.select(formula.selection);
              insertFormula(editor, draft);
            }
            closeFormula();
          }}
          onRemove={() => {
            if (formula.path !== null) editor.tf.removeNodes({ at: formula.path });
            closeFormula();
          }}
          onClose={closeFormula}
        />
      )}
      {citing === null ? null : (
        <CiteDialog
          style={references.style}
          styled={references.cited.length + references.listed.length > 0}
          inText={citing.inText}
          onCite={(choice) => cite(choice, citing.selection)}
          onClose={() => {
            setCiting(null);
            editor.tf.focus();
          }}
        />
      )}
    </ObjectActionsContext>
  );
}

/**
 * Where the cursor rests on cited text, the passage it rests on, said in the strip under the page (and
 * announced): the evidence is reachable without a pointer (02-direction §6.5). The page is the source's
 * own locator, kept in its own digits (FRONTEND_TECH_STACK.md §5.4).
 */
function CitationNote() {
  const t = useT();
  const { editing } = useWorkspaceLayout();
  const retracted = useRetractedSources();
  const citation = useEditorSelector(
    (current) => {
      const marks = current.api.marks();
      if (marks === null || !("citation" in marks)) return null;
      return citationSchema.safeParse(marks.citation).data ?? null;
    },
    [],
    { equalityFn: (a, b) => a?.chunk_id === b?.chunk_id && a?.quote === b?.quote },
  );
  // Only of the text being edited: a review or a version has no cursor in it.
  return (
    <p className="eulen-studio-cited" aria-live="polite">
      {citation === null || !editing
        ? null
        : citation.page === null || citation.page === undefined
          ? t("writer.cited", { quote: isolate(citation.quote) })
          : t("writer.citedPage", { quote: isolate(citation.quote), page: String(citation.page) })}
      {citation !== null && editing && retracted.has(citation.chunk_id) ? (
        <>
          {" "}
          <RetractedBadge />
        </>
      ) : null}
    </p>
  );
}

/** Said for as long as the document cites a paper known to be retracted; each place is marked in the text. */
function RetractedLine() {
  const t = useT();
  if (useRetractedSources().size === 0) return null;
  return (
    <p className="eulen-studio-retracted">
      <TriangleAlert strokeWidth={2} aria-hidden="true" />
      {t("writer.retracted")}
    </p>
  );
}

export const DOC_EDITOR: KindEditor<DocContent, Block> = {
  kind: DOC_KIND,
  views: DOC_VIEWS,
  Area: DocArea,
};
