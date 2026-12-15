import type { TRange } from "platejs";
import { Plate, PlateContent, usePlateEditor, useEditorSelector } from "platejs/react";
import { useCallback, useState } from "react";
import { toast } from "../../components/toast/toast";
import { opening } from "./AskPanel";
import { DOC_VIEWS } from "./BlocksView";
import { caretBlock, currentLink } from "./commands";
import {
  type Block,
  citationSchema,
  type DocContent,
  DOC_KIND,
  fromEditor,
  toEditor,
} from "./content";
import { WRITER_PLUGINS } from "./schema";
import { handleShortcut, LinkDialog, Toolbar } from "./Toolbar";
import { isolate, useT } from "./words";
import { type AreaProps, type KindEditor, useEditingWork, Workspace } from "./Workspace";

/**
 * A document's editing area (31-writer-architecture.md §10): the text on Plate, its formatting toolbar,
 * and what is cited where the cursor rests; the ask's part is the block the cursor is in.
 */
function DocArea(props: AreaProps<DocContent>) {
  const t = useT();
  const { autosave, content } = props;
  const editor = usePlateEditor({ plugins: WRITER_PLUGINS, value: toEditor(content) });
  const work = useEditingWork(props, DOC_EDITOR);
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

  return (
    <Plate
      editor={editor}
      readOnly={work.readOnly}
      onValueChange={({ value }) => autosave.edit(fromEditor(value))}
    >
      <DocWorkspace
        area={props}
        work={work}
        toolbar={
          <>
            <Toolbar disabled={work.readOnly} onLink={openLink} />
            <CitationNote />
          </>
        }
        surface={
          <div className="eulen-writer-surface" data-reading-text="">
            <PlateContent
              className="eulen-writer-editor"
              aria-label={t("writer.editor.label")}
              aria-multiline="true"
              spellCheck
              onKeyDown={(event) => {
                handleShortcut(event, editor, {
                  link: openLink,
                  save: () => void autosave.flush(),
                });
              }}
            />
          </div>
        }
        onAskClosed={() => editor.tf.focus()}
      />
      {linkOpen ? (
        <LinkDialog
          open={linkOpen}
          onOpenChange={setLinkOpen}
          initial={currentLink(editor)?.url ?? ""}
          selection={linkSelection}
        />
      ) : null}
    </Plate>
  );
}

/** The shared workspace, inside the editor's provider, so the ask knows the block the cursor is in. */
function DocWorkspace(
  props: Omit<Parameters<typeof Workspace<DocContent, Block>>[0], "editor" | "scope">,
) {
  const t = useT();
  const caret = useEditorSelector((current) => caretBlock(current), [], {
    equalityFn: (a, b) => a?.index === b?.index && a?.start === b?.start,
  });
  return (
    <Workspace
      {...props}
      editor={DOC_EDITOR}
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
    />
  );
}

/**
 * Where the cursor rests on cited text, the passage it rests on, said beside the text (and announced):
 * the evidence is reachable without a pointer (02-direction §6.5). The page is the source's own
 * locator, kept in its own digits (FRONTEND_TECH_STACK.md §5.4).
 */
function CitationNote() {
  const t = useT();
  const citation = useEditorSelector(
    (current) => {
      const marks = current.api.marks();
      if (marks === null || !("citation" in marks)) return null;
      return citationSchema.safeParse(marks.citation).data ?? null;
    },
    [],
    { equalityFn: (a, b) => a?.chunk_id === b?.chunk_id && a?.quote === b?.quote },
  );
  return (
    <p className="eulen-writer-cited-note" aria-live="polite">
      {citation === null
        ? null
        : citation.page === null || citation.page === undefined
          ? t("writer.cited", { quote: isolate(citation.quote) })
          : t("writer.citedPage", { quote: isolate(citation.quote), page: String(citation.page) })}
    </p>
  );
}

export const DOC_EDITOR: KindEditor<DocContent, Block> = {
  kind: DOC_KIND,
  views: DOC_VIEWS,
  Area: DocArea,
};
