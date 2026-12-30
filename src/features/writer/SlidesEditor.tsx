import { ArrowDown, ArrowUp, Ellipsis, ListTree, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import {
  type ClipboardEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { Button, IconButton } from "../../components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "../../components/dropdown";
import { Textarea } from "../../components/textarea";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { opening } from "./AskPanel";
import { DiagramPicture } from "./DiagramPicture";
import { useEditHistory } from "./editHistory";
import {
  changedSlide,
  characters,
  insertSlide,
  moveSlide,
  notesValue,
  removeSlide,
  restoreSlide,
  type Slide,
  SLIDES_KIND,
  SLIDES_LIMITS,
  type SlidesContent,
  updateSlide,
} from "./slides";
import { findInSlides, type SlideWords } from "./quotes";
import "./slides.css";
import { SLIDES_VIEWS } from "./SlidesView";
import { SHORTCUTS } from "./Toolbar";
import { useT } from "./words";
import { SLIDES_LIST_KEY } from "./studio/device";
import {
  type AreaProps,
  type KindEditor,
  useEditingWork,
  useWorkspaceLayout,
  Workspace,
} from "./Workspace";
import { isComposing } from "../../lib/composing";

/**
 * A deck's editing area (31-writer-architecture.md §17.4, W22, W23, W25; 37-writer-document-workspace.md
 * §12.2): the deck's slides in the workspace's panel at the inline start, the chosen slide at 16:9 on
 * the desk with its title, its points (one field each) and its diagram, and its speaker notes under it. Every
 * change goes through the visit's own history (`useEditHistory`), so Ctrl/⌘+Z undoes the editor's last
 * step, whichever field it was in, rather than the browser's per-field undo.
 */

/** Where focus goes after the render a change causes. */
type FocusTarget =
  | { kind: "title" }
  | { kind: "words"; words: SlideWords }
  | { kind: "bullet"; index: number; caret: number | "end" }
  | { kind: "outline"; index: number };

/** Redo answers to Ctrl+Y too, as on Windows. */
const REDO_SHORTCUTS = `${SHORTCUTS.redo} Control+Y`;

/** The slide with point `at` replaced by `parts`, in order (none removes it). */
function splicePoints(slide: Slide, at: number, parts: readonly string[]): Slide {
  return {
    ...slide,
    bullets: [...slide.bullets.slice(0, at), ...parts, ...slide.bullets.slice(at + 1)],
  };
}

/** Puts the caret in a field at `caret` (its end by default). */
function focusAt(field: HTMLInputElement | HTMLTextAreaElement | null | undefined, caret?: number) {
  if (!field) return;
  field.focus();
  const at = caret ?? field.value.length;
  field.setSelectionRange(at, at);
}

/**
 * Selects words in a field and brings them into sight: the words to the middle of the field, then the
 * field to the middle of the view, which focus alone does not do in every browser. A selection does not
 * scroll a long field, so where its words stand is measured on a copy that ends with them.
 */
function selectIn(field: HTMLTextAreaElement | null | undefined, start: number, end: number) {
  if (!field) return;
  field.focus();
  field.setSelectionRange(start, end);
  if (field.scrollHeight > field.clientHeight) scrollTo(field, end);
  // Not every environment lays out (jsdom has no scrolling).
  if (typeof field.scrollIntoView === "function") field.scrollIntoView({ block: "center" });
}

/** Scrolls a field inside itself to the text that ends at `end`. */
function scrollTo(field: HTMLTextAreaElement, end: number) {
  const copy = document.createElement("textarea");
  copy.className = field.className;
  copy.dir = field.dir;
  copy.value = field.value.slice(0, end);
  copy.tabIndex = -1;
  copy.style.cssText = `position: absolute; visibility: hidden; overflow-y: scroll; block-size: 0; min-block-size: 0; inline-size: ${field.offsetWidth}px`;
  field.after(copy);
  const foot = copy.scrollHeight;
  copy.remove();
  field.scrollTop = foot - field.clientHeight / 2;
}

/** Shows and hides the deck's list of slides, as a document's toolbar does its outline. */
function SlidesToggle() {
  const t = useT();
  const { startOpen, toggleStart } = useWorkspaceLayout();
  return (
    <Tooltip label={t("studio.slides.open")} side="bottom">
      <IconButton
        label={t("studio.slides.open")}
        variant="ghost"
        data-pressed={startOpen ? "" : undefined}
        aria-pressed={startOpen}
        onClick={toggleStart}
      >
        <ListTree strokeWidth={2} className="eulen-icon-directional" />
      </IconButton>
    </Tooltip>
  );
}

function SlidesArea(props: AreaProps<SlidesContent>) {
  const t = useT();
  const intl = useIntl();
  const { autosave } = props;
  const work = useEditingWork(props, SLIDES_EDITOR);
  const save = useCallback((content: SlidesContent) => autosave.edit(content), [autosave]);
  const history = useEditHistory(props.content, save);
  const content = history.present;
  const { readOnly } = work;
  const [chosen, setChosen] = useState(0);
  const total = content.slides.length;
  const index = Math.min(chosen, total - 1);

  const toolbarRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const bulletRefs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const outlineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pendingFocus = useRef<FocusTarget | null>(null);
  // The outline entry focus returns to when a slide's menu closes after moving or deleting it.
  const afterMenu = useRef<number | null>(null);
  // The deck before an undo or a redo: the slide it changed is then shown.
  const followFrom = useRef<SlidesContent | null>(null);
  // What a toast's Undo, run later, needs to know then.
  const latest = useRef({ content, readOnly });
  const toasts = useRef(new Set<string>());
  const toastSerial = useRef(0);
  const titleId = useId();
  const titleErrorId = useId();
  const slidesNoteId = useId();
  const pointsNoteId = useId();

  useLayoutEffect(() => {
    latest.current = { content, readOnly };
  }, [content, readOnly]);

  // A toast's Undo belongs to this generation of the content: it goes when the content is replaced.
  useEffect(() => {
    const shown = toasts.current;
    return () => {
      for (const id of shown) toast.dismiss(id);
    };
  }, []);

  useLayoutEffect(() => {
    const before = followFrom.current;
    if (before === null) return;
    followFrom.current = null;
    const at = changedSlide(before, content);
    if (at !== null) setChosen(at);
  }, [content]);

  const land = (target: FocusTarget) => {
    if (target.kind === "title") titleRef.current?.focus();
    else if (target.kind === "words") {
      const { field, start, end } = target.words;
      const fields = { title: titleRef.current, notes: notesRef.current };
      selectIn(typeof field === "number" ? bulletRefs.current[field] : fields[field], start, end);
    }
    // The list may be closed: its slide's title then takes the focus the list's entry would have.
    else if (target.kind === "outline") {
      (outlineRefs.current[target.index] ?? titleRef.current)?.focus();
    } else {
      focusAt(bulletRefs.current[target.index], target.caret === "end" ? undefined : target.caret);
    }
  };

  // After every render: focus lands where the change that caused it said; and a control that became
  // disabled under the keyboard (Undo with nothing left, Add slide at the limit) hands focus to the title.
  useLayoutEffect(() => {
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (target !== null) {
      land(target);
      return;
    }
    const active = document.activeElement;
    if (
      active instanceof HTMLButtonElement &&
      active.disabled &&
      (toolbarRef.current?.contains(active) === true ||
        listRef.current?.contains(active) === true ||
        surfaceRef.current?.contains(active) === true)
    ) {
      titleRef.current?.focus();
    }
  });

  // The chosen slide stays in sight in the outline, however it was chosen.
  useEffect(() => {
    const entry = outlineRefs.current[index];
    // Not every environment lays out (jsdom has no scrolling).
    if (entry && typeof entry.scrollIntoView === "function")
      entry.scrollIntoView({ block: "nearest" });
  }, [index]);

  const slide = content.slides[index];
  // The model holds at least one slide (`slidesContentSchema`); this narrows the type only.
  if (slide === undefined) return null;
  const { apply } = history;
  const edit = (change: (current: Slide) => Slide, group?: string) =>
    apply(updateSlide(content, index, change), group);

  const undo = () => {
    if (readOnly || !history.canUndo) return;
    followFrom.current = content;
    history.undo();
  };
  const redo = () => {
    if (readOnly || !history.canRedo) return;
    followFrom.current = content;
    history.redo();
  };

  /** A toast whose Undo puts back what was taken away, if the slides can still be edited then. */
  const offerUndo = (title: string, restore: (now: SlidesContent) => void) => {
    toastSerial.current += 1;
    const id = `writer-slides-undo-${toastSerial.current}`;
    toasts.current.add(id);
    toast({
      status: "success",
      id,
      title,
      action: {
        label: t("writer.undo"),
        onAction: () => {
          if (latest.current.readOnly) {
            toast({ status: "failure", id, title: t("writer.slides.undoLater") });
            return;
          }
          restore(latest.current.content);
        },
      },
    });
  };

  const addSlide = () => {
    if (total >= SLIDES_LIMITS.slides) return;
    apply(insertSlide(content, index));
    setChosen(index + 1);
    pendingFocus.current = { kind: "title" };
  };

  const move = (at: number, by: -1 | 1) => {
    const next = moveSlide(content, at, by);
    if (next === content) return;
    apply(next);
    setChosen(at + by);
    afterMenu.current = at + by;
  };

  const deleteSlide = (at: number) => {
    const removed = content.slides[at];
    if (removed === undefined || total <= 1) return;
    apply(removeSlide(content, at));
    const next = Math.min(at, total - 2);
    setChosen(next);
    afterMenu.current = next;
    offerUndo(t("writer.slides.deleted", { n: at + 1 }), (now) => {
      const back = Math.min(at, now.slides.length);
      apply(restoreSlide(now, at, removed));
      setChosen(back);
      pendingFocus.current = { kind: "outline", index: back };
    });
  };

  const removeDiagram = () => {
    const diagram = slide.diagram;
    if (!diagram) return;
    const at = index;
    edit((current) => ({ ...current, diagram: null }));
    pendingFocus.current = { kind: "title" };
    offerUndo(t("writer.slides.diagramRemoved"), (now) => {
      const target = now.slides[at];
      if (target === undefined || target.diagram) return;
      apply(updateSlide(now, at, (current) => ({ ...current, diagram })));
      setChosen(at);
    });
  };

  /** The editor's shortcuts, by physical key (`KeyboardEvent.code`), the same on an Arabic keyboard. */
  const onShortcut = (event: KeyboardEvent) => {
    const mod = event.ctrlKey || event.metaKey;
    if (!mod || event.altKey) return;
    // A diagram's source being written keeps the browser's own undo: it is not the slide's until updated.
    if (event.target instanceof Element && event.target.closest(".eulen-writer-diagram-source")) {
      return;
    }
    if (event.code === "KeyS" && !event.shiftKey) {
      // The browser's "Save page" would save the app, not the slides: they are saved now.
      event.preventDefault();
      void autosave.flush();
    } else if (event.code === "KeyZ") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    } else if (event.code === "KeyY" && event.ctrlKey && !event.shiftKey) {
      event.preventDefault();
      redo();
    }
  };

  const bullets = slide.bullets;
  const atBulletLimit = bullets.length >= SLIDES_LIMITS.bullets;
  const atSlideLimit = total >= SLIDES_LIMITS.slides;
  // The deck is being edited: no suggestion is under review and the history is closed.
  const editing = props.mode === "edit" && props.proposal === null;
  const titleLength = characters(slide.title);
  const titleTooLong = titleLength > SLIDES_LIMITS.title;
  const notes = slide.notes ?? "";
  const notesLength = characters(notes);

  const onTitleKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly || isComposing(event)) return;
    const field = event.currentTarget;
    const end = field.value.length;
    if (event.key === "Enter") {
      // Enter after the title goes on to the points, starting the first where there are none.
      event.preventDefault();
      if (bullets.length === 0) {
        edit((current) => ({ ...current, bullets: [""] }));
        pendingFocus.current = { kind: "bullet", index: 0, caret: 0 };
      } else {
        focusAt(bulletRefs.current[0], 0);
      }
    } else if (
      event.key === "ArrowDown" &&
      field.selectionStart === end &&
      field.selectionEnd === end &&
      bullets.length > 0
    ) {
      event.preventDefault();
      focusAt(bulletRefs.current[0], 0);
    }
  };

  const onPointKey = (event: KeyboardEvent<HTMLTextAreaElement>, at: number) => {
    if (readOnly || isComposing(event)) return;
    const field = event.currentTarget;
    const text = field.value;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    const collapsed = start === end;
    if (event.key === "Enter") {
      // A point is one line: Enter starts the next one, with what followed the caret.
      event.preventDefault();
      if (atBulletLimit) return;
      edit((current) => splicePoints(current, at, [text.slice(0, start), text.slice(end)]));
      pendingFocus.current = { kind: "bullet", index: at + 1, caret: 0 };
    } else if (event.key === "Backspace" && collapsed && start === 0) {
      if (text === "") {
        // An empty point goes, and the caret goes back to the end of the one before (or the title).
        event.preventDefault();
        edit((current) => splicePoints(current, at, []));
        pendingFocus.current =
          at === 0 ? { kind: "title" } : { kind: "bullet", index: at - 1, caret: "end" };
      } else if (at > 0) {
        // At the start of a point, Backspace joins it to the one before, undoing what Enter split.
        event.preventDefault();
        const previous = bullets[at - 1] ?? "";
        edit((current) => splicePoints(splicePoints(current, at, []), at - 1, [previous + text]));
        pendingFocus.current = { kind: "bullet", index: at - 1, caret: previous.length };
      }
    } else if (event.key === "ArrowUp" && collapsed && start === 0) {
      event.preventDefault();
      if (at === 0) focusAt(titleRef.current);
      else focusAt(bulletRefs.current[at - 1]);
    } else if (
      event.key === "ArrowDown" &&
      collapsed &&
      end === text.length &&
      at < bullets.length - 1
    ) {
      event.preventDefault();
      focusAt(bulletRefs.current[at + 1], 0);
    }
  };

  /** Pasted lines become points of their own, as many as the slide has room for; the rest join the last. */
  const onPointPaste = (event: ClipboardEvent<HTMLTextAreaElement>, at: number) => {
    if (readOnly) return;
    const pasted = event.clipboardData.getData("text/plain");
    if (!/[\r\n]/.test(pasted)) return;
    event.preventDefault();
    const field = event.currentTarget;
    const lines = pasted.split(/\r\n|\r|\n/).filter((line) => line.trim() !== "");
    const room = Math.max(1, SLIDES_LIMITS.bullets - bullets.length + 1);
    const pieces =
      lines.length <= room ? lines : [...lines.slice(0, room - 1), lines.slice(room - 1).join(" ")];
    const head = field.value.slice(0, field.selectionStart);
    const tail = field.value.slice(field.selectionEnd);
    const parts = pieces.length === 0 ? [""] : [...pieces];
    parts[0] = `${head}${parts[0] ?? ""}`;
    const last = parts.length - 1;
    const caret = (parts[last] ?? "").length;
    parts[last] = `${parts[last] ?? ""}${tail}`;
    edit((current) => splicePoints(current, at, parts));
    pendingFocus.current = { kind: "bullet", index: at + last, caret };
  };

  /**
   * The deck's controls, in the workspace's toolbar row (37-writer-document-workspace.md §12.2): the
   * slides' list, undo and redo, as a document's row begins; then Add slide, the one thing a deck's row
   * adds, in sight whether or not the list is open.
   */
  const toolbar = (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the editor's shortcuts, caught as they bubble from its controls; each control is its own keyboard path.
    <div className="eulen-studio-toolbar" ref={toolbarRef} onKeyDown={onShortcut}>
      <div className="eulen-studio-toolbar-row">
        <div className="eulen-studio-toolbar-group">
          <SlidesToggle />
        </div>
        <div className="eulen-studio-toolbar-group">
          <Tooltip label={t("writer.format.undo")} side="bottom">
            <IconButton
              label={t("writer.format.undo")}
              variant="ghost"
              aria-keyshortcuts={SHORTCUTS.undo}
              disabled={readOnly || !history.canUndo}
              onClick={undo}
            >
              <Undo2 strokeWidth={2} className="eulen-icon-directional" />
            </IconButton>
          </Tooltip>
          <Tooltip label={t("writer.format.redo")} side="bottom">
            <IconButton
              label={t("writer.format.redo")}
              variant="ghost"
              aria-keyshortcuts={REDO_SHORTCUTS}
              disabled={readOnly || !history.canRedo}
              onClick={redo}
            >
              <Redo2 strokeWidth={2} className="eulen-icon-directional" />
            </IconButton>
          </Tooltip>
        </div>
        <div className="eulen-studio-toolbar-group">
          <Button
            variant="ghost"
            leadingIcon={<Plus strokeWidth={2} />}
            disabled={readOnly || atSlideLimit}
            aria-describedby={atSlideLimit ? slidesNoteId : undefined}
            onClick={addSlide}
          >
            {t("writer.slides.add")}
          </Button>
        </div>
      </div>
    </div>
  );

  /** The deck's slides, in the workspace's panel at the inline start. */
  const slideList = (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the editor's shortcuts, caught as they bubble from the list's controls.
    <div ref={listRef} onKeyDown={onShortcut}>
      <ol className="eulen-slides-list">
        {content.slides.map((each, at) => {
          const current = at === index;
          return (
            // Entries are positions, not slides: what each holds is drawn from the deck as it is now.
            <li key={at} className="eulen-slides-entry">
              <button
                type="button"
                className="eulen-slides-choose"
                aria-current={current ? "true" : undefined}
                // One stop in the tab order, on the chosen slide; the arrow keys move between them.
                tabIndex={current ? 0 : -1}
                ref={(element) => {
                  outlineRefs.current[at] = element;
                }}
                // Choosing a slide closes the list where it is a sheet (`Workspace`).
                data-start-go=""
                onClick={() => setChosen(at)}
                onKeyDown={(event) => {
                  const next =
                    event.key === "ArrowDown"
                      ? at + 1
                      : event.key === "ArrowUp"
                        ? at - 1
                        : event.key === "Home"
                          ? 0
                          : event.key === "End"
                            ? total - 1
                            : null;
                  if (next === null || next < 0 || next >= total || next === at) return;
                  event.preventDefault();
                  setChosen(next);
                  pendingFocus.current = { kind: "outline", index: next };
                }}
              >
                <span className="eulen-slides-number">{intl.formatNumber(at + 1)}</span>
                {each.title === "" ? (
                  <span className="eulen-slides-name eulen-slides-hint">
                    {t("writer.slides.untitled")}
                  </span>
                ) : (
                  <span className="eulen-slides-name" dir="auto">
                    {each.title}
                  </span>
                )}
              </button>
              {current ? (
                <Dropdown>
                  <Tooltip label={t("writer.slides.menu", { n: at + 1 })}>
                    <DropdownTrigger
                      variant="ghost"
                      size="sm"
                      iconOnly
                      label={t("writer.slides.menu", { n: at + 1 })}
                      disabled={readOnly}
                    >
                      <Ellipsis strokeWidth={2} />
                    </DropdownTrigger>
                  </Tooltip>
                  <DropdownContent
                    align="end"
                    width="14rem"
                    finalFocus={() => {
                      const target = afterMenu.current;
                      afterMenu.current = null;
                      return target === null ? true : (outlineRefs.current[target] ?? true);
                    }}
                  >
                    <DropdownItem
                      icon={<ArrowUp strokeWidth={2} />}
                      disabled={at === 0}
                      onClick={() => move(at, -1)}
                    >
                      {t("writer.slides.moveUp")}
                    </DropdownItem>
                    <DropdownItem
                      icon={<ArrowDown strokeWidth={2} />}
                      disabled={at === total - 1}
                      onClick={() => move(at, 1)}
                    >
                      {t("writer.slides.moveDown")}
                    </DropdownItem>
                    <DropdownItem
                      icon={<Trash2 strokeWidth={2} />}
                      variant="destructive"
                      disabled={total <= 1}
                      onClick={() => deleteSlide(at)}
                    >
                      {t("writer.slides.delete")}
                    </DropdownItem>
                  </DropdownContent>
                </Dropdown>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );

  const surface = (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the editor's shortcuts, caught as they bubble from its fields; each field is its own keyboard path.
    <div ref={surfaceRef} onKeyDown={onShortcut}>
      <div className="eulen-slides-stage" data-reading-text="">
        <section
          className="eulen-slides-frame"
          aria-label={t("writer.slides.position", { n: index + 1, total })}
        >
          <label className="eulen-visually-hidden" htmlFor={titleId}>
            {t("writer.slides.title")}
          </label>
          {/* One line of title that wraps as it grows, so a long title (or large text) is read whole. */}
          <span className="eulen-slides-grow eulen-slides-title-grow">
            <textarea
              id={titleId}
              ref={titleRef}
              className="eulen-slides-title"
              dir="auto"
              rows={1}
              value={slide.title}
              placeholder={t("writer.slides.title")}
              readOnly={readOnly}
              spellCheck
              aria-invalid={titleTooLong || undefined}
              aria-describedby={titleTooLong ? titleErrorId : undefined}
              onChange={(event) => {
                // A title is one line; a line break that reaches it (a paste, dictation) is a space.
                const title = event.target.value.replaceAll(/\r\n|\r|\n/g, " ");
                edit((current) => ({ ...current, title }), `title:${index}`);
              }}
              onKeyDown={onTitleKey}
            />
            <span className="eulen-slides-grow-text" aria-hidden="true">
              {slide.title === "" ? t("writer.slides.title") : slide.title}
            </span>
          </span>
          {titleTooLong ? (
            <p id={titleErrorId} className="eulen-slides-error">
              {t("writer.slides.titleTooLong", { max: SLIDES_LIMITS.title, count: titleLength })}
            </p>
          ) : null}
          {bullets.length === 0 ? (
            readOnly ? null : (
              <Button
                variant="ghost"
                size="sm"
                className="eulen-slides-add-point"
                leadingIcon={<Plus strokeWidth={2} />}
                onClick={() => {
                  edit((current) => ({ ...current, bullets: [""] }));
                  pendingFocus.current = { kind: "bullet", index: 0, caret: 0 };
                }}
              >
                {t("writer.slides.addPoint")}
              </Button>
            )
          ) : (
            <ul className="eulen-slides-points" aria-label={t("writer.slides.points")}>
              {bullets.map((bullet, at) => (
                // The point resolves its own direction from its words (the unseen copy below), so its
                // marker stands before them, on the left of English and the right of Arabic.
                <li key={at} className="eulen-slides-point" dir="auto">
                  <span className="eulen-slides-grow">
                    <textarea
                      ref={(element) => {
                        bulletRefs.current[at] = element;
                      }}
                      className="eulen-slides-point-field"
                      dir="auto"
                      rows={1}
                      value={bullet}
                      readOnly={readOnly}
                      spellCheck
                      aria-label={t("writer.slides.point", { n: at + 1 })}
                      aria-describedby={atBulletLimit ? pointsNoteId : undefined}
                      onChange={(event) => {
                        // A point is one line; a line break that reaches it (dictation) is a space.
                        const text = event.target.value.replaceAll(/\r\n|\r|\n/g, " ");
                        edit(
                          (current) => splicePoints(current, at, [text]),
                          `bullet:${index}:${at}`,
                        );
                      }}
                      onKeyDown={(event) => onPointKey(event, at)}
                      onPaste={(event) => onPointPaste(event, at)}
                    />
                    {/* The same text, unseen, sizes the field to its lines, in the point's direction. */}
                    <span className="eulen-slides-grow-text" aria-hidden="true">
                      {bullet}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <output id={pointsNoteId} className="eulen-writer-muted">
            {atBulletLimit ? t("writer.slides.pointsLimit", { max: SLIDES_LIMITS.bullets }) : null}
          </output>
          {slide.diagram ? (
            <div className="eulen-slides-diagram">
              <DiagramPicture
                // The source being edited starts again from the slide's when it changes (an undo).
                key={`${index}:${slide.diagram.format}:${slide.diagram.spec}`}
                format={slide.diagram.format}
                spec={slide.diagram.spec}
                readOnly={readOnly}
                onUpdate={(spec) =>
                  edit((current) =>
                    current.diagram
                      ? { ...current, diagram: { ...current.diagram, spec } }
                      : current,
                  )
                }
              />
              {readOnly ? null : (
                <Button
                  variant="outline"
                  size="sm"
                  className="eulen-slides-remove-diagram"
                  leadingIcon={<Trash2 strokeWidth={2} />}
                  onClick={removeDiagram}
                >
                  {t("writer.slides.removeDiagram")}
                </Button>
              )}
            </div>
          ) : null}
        </section>
        <Textarea
          ref={notesRef}
          className="eulen-slides-notes"
          label={t("writer.slides.notes")}
          value={notes}
          rows={3}
          autoResize
          maxRows={12}
          readOnly={readOnly}
          {...(notesLength > SLIDES_LIMITS.notes
            ? {
                error: t("writer.slides.notesTooLong", {
                  max: SLIDES_LIMITS.notes,
                  count: notesLength,
                }),
              }
            : {})}
          onValueChange={(text) =>
            edit((current) => ({ ...current, notes: notesValue(text) }), `notes:${index}`)
          }
        />
      </div>
    </div>
  );

  return (
    <Workspace
      area={props}
      editor={SLIDES_EDITOR}
      work={work}
      place="desk"
      toolbar={toolbar}
      start={{
        title: t("writer.slides.outline"),
        closeLabel: t("studio.slides.close"),
        storageKey: SLIDES_LIST_KEY,
        order: "before",
        content: slideList,
      }}
      surface={surface}
      strip={
        <>
          {/* Of the slide being edited: a review or a version shows the whole deck. */}
          <p className="eulen-studio-words">
            {editing ? t("writer.slides.position", { n: index + 1, total }) : null}
          </p>
          <p id={slidesNoteId} className="eulen-studio-cited" aria-live="polite">
            {editing && atSlideLimit
              ? t("writer.slides.limit", { max: SLIDES_LIMITS.slides })
              : null}
          </p>
        </>
      }
      scope={{
        part: {
          target: { type: "slide", index },
          label:
            slide.title.trim() === ""
              ? t("writer.slides.ask.partUntitled", { n: index + 1 })
              : t("writer.slides.ask.part", { start: opening(slide.title) }),
        },
        whole: t("writer.slides.ask.whole"),
      }}
      onShowQuote={(quote) => {
        const found = findInSlides(content, quote);
        if (found === null) return false;
        // Now where their slide is the one shown, else once that slide is drawn.
        const target: FocusTarget = { kind: "words", words: found };
        if (found.slide === index) {
          land(target);
          return true;
        }
        pendingFocus.current = target;
        setChosen(found.slide);
        return true;
      }}
      onPanelClosed={() => titleRef.current?.focus()}
    />
  );
}

export const SLIDES_EDITOR: KindEditor<SlidesContent, Slide> = {
  kind: SLIDES_KIND,
  views: SLIDES_VIEWS,
  Area: SlidesArea,
};
