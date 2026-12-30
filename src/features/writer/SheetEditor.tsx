import { useDirection } from "@base-ui/react/direction-provider";
import {
  defaultRangeExtractor,
  type Range as VirtualRange,
  useVirtualizer,
} from "@tanstack/react-virtual";
import { Ellipsis, PenLine, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import {
  type ClipboardEvent,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { IconButton } from "../../components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "../../components/dropdown";
import { InlineRename, type InlineRenameEnd } from "../../components/inline-rename";
import { Input } from "../../components/input";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { useEditHistory } from "./editHistory";
import { stableJson, unset } from "./kinds";
import {
  addressOf,
  addTab,
  clearing,
  columnLetters,
  deleteTab,
  editingText,
  extent,
  foldName,
  freshTabName,
  inRange,
  insertTab,
  pasteAt,
  type Point,
  type Range,
  rangeAddress,
  rangeSize,
  rangeTsv,
  renameTab,
  SHEET_KIND,
  SHEET_LIMITS,
  type SheetCell,
  type SheetContent,
  type SheetTab,
  type SheetUnit,
  tabNameProblem,
  understand,
  writeCells,
} from "./sheet";
import { findInSheet } from "./quotes";
import { alignmentFor, ERROR_WORDS, FormulaCell, showsFormula } from "./FormulaCell";
import { useFormulaResults } from "./sheetResults";
import { SHEET_VIEWS } from "./SheetView";
import { isolate } from "../../lib/i18n/isolate";
import { useT } from "./words";
import { type AreaProps, type KindEditor, useEditingWork, Workspace } from "./Workspace";
import "./sheet.css";
import { isComposing } from "../../lib/composing";

/**
 * A spreadsheet's editing area (31-writer-architecture.md §17.3, W18–W23, W25): the formula bar, the
 * grid and the tabs under it. The grid follows ARIA's grid pattern with one cell in the tab order
 * (roving), its rows and columns virtualized so any tab stays inside the page's element budget
 * (FRONTEND_TECH_STACK.md §8.1 C). Every edit goes through the content's own history of the visit
 * (`useEditHistory`, W23) and from there to the autosave; the document's history keeps saved versions.
 */

/** The grid's measures, in rem, so they follow the reader's text size. */
const SIZE_REM = {
  /** A row, never under the target floor (`--target-min`, 05-layout.md §7), which does not scale. */
  row: 2.75,
  column: 7.5,
  /** The row numbers' column: up to seven digits (row 1,048,576). */
  rowHeader: 4,
  /** The column letters' row, which holds no control. */
  header: 2,
} as const;

/** The least the grid shows, and how far it reaches past the used cells to grow into. */
const SHOWN = { rows: 50, columns: 26 } as const;
const MARGIN = { rows: 20, columns: 5 } as const;
/** How far, in CSS pixels, a held pointer moves before a press becomes a drag that selects. */
const DRAG_START = 4;

/** Rows and columns drawn beyond each edge of the view, so a page key or a fast scroll finds them ready. */
const OVERSCAN = { rows: 6, columns: 2 } as const;

/** The shortcuts the area answers to, by physical key (`KeyboardEvent.code`), the same in either language. */
const SHORTCUTS = {
  undo: "Control+Z Meta+Z",
  redo: "Control+Shift+Z Meta+Shift+Z Control+Y",
} as const;

const A1: Range = { anchor: { column: 1, row: 1 }, focus: { column: 1, row: 1 } };
const NO_TAB: SheetTab = { name: "", cells: {} };

/** A reference isolated left to right inside a sentence of either language (W21). */
function reference(text: string): string {
  return `⁦${text}⁩`;
}

/** The target floor from its token (`--target-min`): a row, whose cells are pressed, never goes under it. */
function targetPixels(): number {
  if (typeof document === "undefined") return 44;
  const token = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--target-min"),
  );
  // Only a page without the stylesheet (a unit test) lacks the token; 44 px is its value.
  return Number.isFinite(token) && token > 0 ? token : 44;
}

/** The px in one rem now, so the grid's sizes follow a larger default text size. */
function remPixels(): number {
  if (typeof document === "undefined") return 16;
  const size = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(size) && size > 0 ? size : 16;
}

function clampPoint(point: Point): Point {
  return {
    column: Math.min(Math.max(point.column, 1), SHEET_LIMITS.columns),
    row: Math.min(Math.max(point.row, 1), SHEET_LIMITS.rows),
  };
}

function samePoint(a: Point, b: Point): boolean {
  return a.column === b.column && a.row === b.row;
}

/** Whether two cells (or no cell, null) are the same content. */
function sameCell(a: SheetCell | null | undefined, b: SheetCell | null | undefined): boolean {
  return stableJson(a ?? null, unset) === stableJson(b ?? null, unset);
}

/** Whether a key types a character (and so starts writing a cell): not a shortcut, not a named key. */
function typesCharacter(event: KeyboardEvent): boolean {
  if (isComposing(event) || event.metaKey) return false;
  // Ctrl with Alt is AltGr on many keyboards, which types characters; Ctrl alone is a shortcut.
  if (event.ctrlKey && !event.altKey) return false;
  return Array.from(event.key).length === 1;
}

/**
 * A field a cell is being written in (the cell's own or the bar's), as opposed to the active cell's
 * typing field (`data-sink`), which stands for the cell itself.
 */
const WRITING_FIELD = "input:not([data-sink])";

/** The cell a pointer is on, unless it is on the field a cell is being written in. */
function pointIn(target: EventTarget): Point | null {
  if (!(target instanceof Element)) return null;
  if (target.closest(WRITING_FIELD) !== null) return null;
  const cell = target.closest<HTMLElement>("[data-cell]");
  if (cell === null) return null;
  return { column: Number(cell.dataset["column"]), row: Number(cell.dataset["row"]) };
}

/** Whether a clipboard event is the grid's: from a cell, not from a field a cell is being written in. */
function fromCell(event: ClipboardEvent<HTMLDivElement>): boolean {
  return event.target instanceof HTMLElement && event.target.closest(WRITING_FIELD) === null;
}

/** A cell being written: where, what has been typed (null while untouched), and in which field. */
interface Writing {
  tab: number;
  point: Point;
  text: string | null;
  place: "cell" | "bar";
}

/** The range extractor of one axis: the view's indexes, and always the active one, which holds the tab stop. */
function keeping(index: number) {
  return (range: VirtualRange) => {
    const indexes = defaultRangeExtractor(range);
    return index < 0 || index >= range.count || indexes.includes(index)
      ? indexes
      : [...indexes, index].toSorted((a, b) => a - b);
  };
}

function SheetArea(props: AreaProps<SheetContent>) {
  const t = useT();
  const { autosave } = props;
  const work = useEditingWork(props, SHEET_EDITOR);
  const readOnly = work.readOnly;
  const onChange = useCallback((next: SheetContent) => autosave.edit(next), [autosave]);
  const history = useEditHistory(props.content, onChange);
  const content = history.present;
  // The content as last written, for handlers that run before the next render (a blur's write, then a click).
  const latest = useRef(content);
  useLayoutEffect(() => {
    latest.current = history.present;
  }, [history.present]);
  const { apply: applyStep, undo: undoStep, redo: redoStep } = history;
  const apply = useCallback(
    (next: SheetContent) => {
      latest.current = next;
      applyStep(next);
    },
    [applyStep],
  );
  const readOnlyRef = useRef(readOnly);
  useLayoutEffect(() => {
    readOnlyRef.current = readOnly;
  }, [readOnly]);

  const [tabAt, setTabAt] = useState(0);
  const tabIndex = Math.min(tabAt, content.sheets.length - 1);
  const tab = content.sheets[tabIndex] ?? NO_TAB;
  // Each formula's result, once the engine's chunk has arrived (W34).
  const results = useFormulaResults(content);
  const [selection, setSelection] = useState<Range>(A1);
  // Each tab's selection, by name, so coming back to a tab finds the place left.
  const kept = useRef(new Map<string, Range>());
  const [reach, setReach] = useState({ rows: 0, columns: 0 });

  const [writing, setWritingState] = useState<Writing | null>(null);
  const writingRef = useRef<Writing | null>(null);
  const setWriting = useCallback((next: Writing | null) => {
    writingRef.current = next;
    setWritingState(next);
  }, []);

  const [renaming, setRenaming] = useState<{
    index: number;
    draft: string;
    problem: string | null;
  } | null>(null);

  const scroller = useRef<HTMLDivElement>(null);
  const cellField = useRef<HTMLInputElement>(null);
  const tabButtons = useRef(new Map<number, HTMLButtonElement>());
  // A choice in the sheet's menu that moves focus itself (rename, delete): the menu returns none.
  const focusMoves = useRef(false);
  const dragging = useRef(false);
  /** Where the press that may start a drag went down: a drag begins once the pointer leaves it. */
  const pressedAt = useRef({ x: 0, y: 0 });

  const pendingFocus = useRef(false);
  // The typing field: whether an input method is composing in it, and whether the last pointer was a
  // touch (then a tap navigates without raising the on-screen keyboard).
  const composing = useRef(false);
  const [touchNavigating, setTouchNavigating] = useState(false);
  const ids = useId();
  const [focusTick, setFocusTick] = useState(0);
  const focusCell = useCallback(() => {
    pendingFocus.current = true;
    setFocusTick((tick) => tick + 1);
  }, []);

  const direction = useDirection();
  const rtl = direction === "rtl";
  // The grid's measures follow the reader's text size, also when it changes while the grid is open
  // (the browser's text size or zoom): a probe one rem wide is watched, and a change measures again.
  const [rem, setRem] = useState(remPixels);
  const probe = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = probe.current;
    const observer =
      element === null || typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            const next = remPixels();
            setRem((previous) => (previous === next ? previous : next));
          });
    if (element !== null) observer?.observe(element);
    return () => observer?.disconnect();
  }, []);
  // The target floor is in px and never follows the text size, so it is read once.
  const [rowFloor] = useState(targetPixels);
  const sizes = {
    row: Math.max(SIZE_REM.row * rem, rowFloor),
    column: SIZE_REM.column * rem,
    rowHeader: SIZE_REM.rowHeader * rem,
    header: SIZE_REM.header * rem,
  };

  const used = useMemo(() => extent(tab), [tab]);
  const shown = {
    rows: Math.min(SHEET_LIMITS.rows, Math.max(SHOWN.rows, used.rows + MARGIN.rows, reach.rows)),
    columns: Math.min(
      SHEET_LIMITS.columns,
      Math.max(SHOWN.columns, used.columns + MARGIN.columns, reach.columns),
    ),
  };
  const active = selection.focus;
  const multiple = rangeSize(selection) > 1;

  // TanStack Virtual's instance is read afresh on every render, by design; nothing here is memoized
  // around it, and the app does not run the React Compiler.
  // oxlint-disable-next-line react/incompatible-library, react-compiler/incompatible-library
  const rows = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: shown.rows,
    getScrollElement: () => scroller.current,
    estimateSize: () => sizes.row,
    overscan: OVERSCAN.rows,
    paddingStart: sizes.header,
    scrollPaddingStart: sizes.header,
    rangeExtractor: keeping(active.row - 1),
  });
  // oxlint-disable-next-line react/incompatible-library, react-compiler/incompatible-library
  const columns = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    horizontal: true,
    isRtl: rtl,
    count: shown.columns,
    getScrollElement: () => scroller.current,
    estimateSize: () => sizes.column,
    overscan: OVERSCAN.columns,
    paddingStart: sizes.rowHeader,
    scrollPaddingStart: sizes.rowHeader,
    rangeExtractor: keeping(active.column - 1),
  });

  // New measures for a new text size: the virtualizers place every row and column again.
  useEffect(() => {
    rows.measure();
    columns.measure();
  }, [rem, rows, columns]);

  // The active cell is brought into view as it moves, below the sticky letters and beside the numbers.
  // Where a cell is larger than the room beside them (a narrow screen at a large text size), its start,
  // where its text begins, is kept in view rather than its end, which would leave the start under them.
  const reveal = useCallback(
    (point: Point) => {
      const view = scroller.current;
      const tall = view !== null && SIZE_REM.row * rem > view.clientHeight - SIZE_REM.header * rem;
      const wide =
        view !== null && SIZE_REM.column * rem > view.clientWidth - SIZE_REM.rowHeader * rem;
      rows.scrollToIndex(point.row - 1, { align: tall ? "start" : "auto" });
      columns.scrollToIndex(point.column - 1, { align: wide ? "start" : "auto" });
    },
    [rows, columns, rem],
  );
  useEffect(() => {
    reveal({ row: active.row, column: active.column });
  }, [reveal, active.row, active.column, tabIndex]);

  // Focus goes to the active cell once it is drawn, when asked for (a move, a write, Escape): to its
  // typing field where it has one, else to the cell.
  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    const target = scroller.current?.querySelector<HTMLElement>(
      `[data-cell="${addressOf(active)}"]`,
    );
    (target?.querySelector<HTMLElement>("[data-sink]") ?? target)?.focus({ preventScroll: true });
  }, [focusTick, active]);

  // Writing in the cell: its field takes focus, with the caret after what is there.
  const writingInCell = writing !== null && writing.place === "cell";
  useLayoutEffect(() => {
    if (!writingInCell) return;
    const field = cellField.current;
    if (field === null) return;
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  }, [writingInCell]);

  // ------------------------------------------------------------------ Writing ---

  const write = useCallback(
    (tabNumber: number, point: Point, text: string) => {
      const base = latest.current;
      const target = base.sheets[tabNumber];
      if (target === undefined) return;
      const address = addressOf(point);
      const cell = understand(text);
      if (sameCell(target.cells[address], cell)) return;
      apply(writeCells(base, tabNumber, new Map([[address, cell]])));
    },
    [apply],
  );

  /** Writes what is being typed, if anything was; returns where it was being written. */
  const commit = useCallback((): Writing | null => {
    const current = writingRef.current;
    if (current === null) return null;
    setWriting(null);
    if (current.text !== null && !readOnlyRef.current)
      write(current.tab, current.point, current.text);
    return current;
  }, [setWriting, write]);

  // Editing stops under the student (a change saved elsewhere meets theirs as a conflict): what was being
  // typed is written, not dropped. The autosave keeps it through the conflict, and Keep my version
  // saves it (A §7.4). Asking Eulen or opening the history moved focus first, which wrote it already.
  useEffect(() => {
    if (!readOnly) return;
    const current = writingRef.current;
    if (current === null) return;
    setWriting(null);
    if (current.text !== null) write(current.tab, current.point, current.text);
  }, [readOnly, setWriting, write]);

  const grow = (point: Point) => {
    setReach((previous) => ({
      rows: point.row >= shown.rows ? point.row + MARGIN.rows : previous.rows,
      columns: point.column >= shown.columns ? point.column + MARGIN.columns : previous.columns,
    }));
  };

  const select = (point: Point, extend: boolean) => {
    const next = clampPoint(point);
    setSelection((previous) =>
      extend ? { anchor: previous.anchor, focus: next } : { anchor: next, focus: next },
    );
    grow(next);
    focusCell();
  };

  const startWriting = (text: string | null) => {
    if (readOnly) return;
    setSelection({ anchor: active, focus: active });
    setWriting({
      tab: tabIndex,
      point: active,
      text: text ?? editingText(tab.cells[addressOf(active)]),
      place: "cell",
    });
  };

  /**
   * Text that reached the active cell's typing field without a key that names it: inserted by a mobile
   * keyboard, dictation, an input method's composition, or an automation's text insertion. Writing the
   * cell starts from it, as a typed character would (`typesCharacter`), so no way of entering text is lost.
   */
  const beginFromSink = (field: HTMLInputElement) => {
    const text = field.value;
    field.value = "";
    if (text !== "" && !readOnly) startWriting(text);
  };

  const cancelWriting = () => {
    setWriting(null);
    focusCell();
  };

  /** Writes and moves on from the written cell, as Enter and Tab do in every spreadsheet. */
  const commitAndMove = (columnStep: number, rowStep: number) => {
    const done = commit();
    const from = done?.point ?? active;
    select({ column: from.column + columnStep, row: from.row + rowStep }, false);
  };

  const undo = () => {
    setWriting(null);
    undoStep();
    focusCell();
  };

  const redo = () => {
    setWriting(null);
    redoStep();
    focusCell();
  };

  const save = () => {
    commit();
    void autosave.flush();
  };

  // ------------------------------------------------------------------ The grid's keys ---

  const pageRows = () => {
    const height = scroller.current?.clientHeight ?? 0;
    return Math.max(1, Math.floor((height - sizes.header) / sizes.row));
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys typed in a cell's field are the field's; the active cell's typing field is the cell.
    if (
      !(event.target instanceof HTMLElement) ||
      (event.target.dataset["cell"] === undefined && event.target.dataset["sink"] === undefined)
    )
      return;
    // A key that is part of composing text (an input method's "Process") is the composition's: what it
    // composes arrives in the typing field, and writing starts from it (`beginFromSink`).
    if (isComposing(event) || event.key === "Process") return;
    const mod = event.ctrlKey || event.metaKey;
    const extend = event.shiftKey;
    const run = (action: () => void) => {
      event.preventDefault();
      action();
    };
    if (mod && !event.altKey) {
      if (event.code === "KeyZ" || event.code === "KeyY") {
        return run(() => {
          if (readOnly) return;
          if (event.code === "KeyY" || extend) redo();
          else undo();
        });
      }
      // The browser's "Save page" would save the app, not the spreadsheet: it is saved now.
      if (event.code === "KeyS") return run(save);
      if (event.code === "KeyA") {
        // Every used cell, the active one staying at A1.
        return run(() => {
          const corner = clampPoint({ column: used.columns, row: used.rows });
          setSelection({ anchor: corner, focus: { column: 1, row: 1 } });
          focusCell();
        });
      }
    }
    // The grid mirrors in Arabic (column A at the inline start), so the arrows follow what is seen.
    const forward = rtl ? -1 : 1;
    switch (event.key) {
      case "ArrowUp":
        return run(() => select({ column: active.column, row: active.row - 1 }, extend));
      case "ArrowDown":
        return run(() => select({ column: active.column, row: active.row + 1 }, extend));
      case "ArrowLeft":
        return run(() => select({ column: active.column - forward, row: active.row }, extend));
      case "ArrowRight":
        return run(() => select({ column: active.column + forward, row: active.row }, extend));
      case "Home":
        return run(() =>
          select(mod ? { column: 1, row: 1 } : { column: 1, row: active.row }, extend),
        );
      case "End":
        return run(() =>
          select(
            mod
              ? { column: Math.max(used.columns, 1), row: Math.max(used.rows, 1) }
              : { column: Math.max(used.columns, 1), row: active.row },
            extend,
          ),
        );
      case "PageUp":
        return run(() => select({ column: active.column, row: active.row - pageRows() }, extend));
      case "PageDown":
        return run(() => select({ column: active.column, row: active.row + pageRows() }, extend));
      case "Enter":
      case "F2":
        return run(() => startWriting(null));
      case "Delete":
      case "Backspace":
        return run(() => {
          if (readOnly) return;
          apply(writeCells(latest.current, tabIndex, clearing(tab, selection)));
        });
      case "Escape":
        if (multiple) run(() => setSelection({ anchor: active, focus: active }));
        return;
      default:
        if (!readOnly && typesCharacter(event)) run(() => startWriting(event.key));
    }
  };

  // ------------------------------------------------------------------ The grid's pointer ---

  useEffect(() => {
    const stop = () => {
      dragging.current = false;
    };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, []);

  const onGridPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    setTouchNavigating(event.pointerType === "touch");
    const point = pointIn(event.target);
    if (point === null) return;
    // The grid moves focus itself (to the chosen cell's typing field); the press's own focusing would
    // move it back to the cell, where text entered without a key would be lost.
    event.preventDefault();
    // The grid's own selection is the selection: no text is selected under it, so the clipboard's
    // events reach the focused cell.
    window.getSelection()?.removeAllRanges();
    // What was being written in a cell is written before its field goes: a field taken from the page
    // is not reliably blurred first.
    commit();
    select(point, event.shiftKey);
    dragging.current = event.pointerType !== "touch";
    pressedAt.current = { x: event.clientX, y: event.clientY };
  };

  const onGridPointerOver = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || (event.buttons & 1) === 0) return;
    // A cell that slid under a pointer held still (the page moved, not the pointer) is not a drag.
    const moved =
      Math.abs(event.clientX - pressedAt.current.x) + Math.abs(event.clientY - pressedAt.current.y);
    if (moved < DRAG_START) return;
    const point = pointIn(event.target);
    if (point === null || samePoint(point, active)) return;
    select(point, true);
  };

  // ------------------------------------------------------------------ The clipboard ---

  const onCopy = (event: ClipboardEvent<HTMLDivElement>) => {
    if (!fromCell(event)) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", rangeTsv(tab, selection));
  };

  const onCut = (event: ClipboardEvent<HTMLDivElement>) => {
    if (!fromCell(event)) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", rangeTsv(tab, selection));
    if (!readOnly) apply(writeCells(latest.current, tabIndex, clearing(tab, selection)));
  };

  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    if (!fromCell(event)) return;
    event.preventDefault();
    if (readOnly) return;
    const origin = {
      column: Math.min(selection.anchor.column, selection.focus.column),
      row: Math.min(selection.anchor.row, selection.focus.row),
    };
    const pasted = pasteAt(origin, event.clipboardData.getData("text/plain"));
    if (pasted === null) {
      if (event.clipboardData.getData("text/plain") !== "") {
        toast({
          status: "failure",
          title: t("writer.sheet.paste.tooLarge"),
          id: "writer-sheet-paste",
        });
      }
      return;
    }
    apply(writeCells(latest.current, tabIndex, pasted.changes));
    setSelection(pasted.range);
    grow(pasted.range.focus);
    focusCell();
  };

  // ------------------------------------------------------------------ Tabs ---

  const chooseTab = (index: number) => {
    commit();
    const next = latest.current.sheets[index];
    if (next === undefined) return;
    kept.current.set(tab.name, selection);
    setTabAt(index);
    setSelection(kept.current.get(next.name) ?? A1);
    setReach({ rows: 0, columns: 0 });
  };

  const addSheet = () => {
    commit();
    const base = latest.current;
    const name = freshTabName(base, (n) => t("writer.sheet.tabName", { n }));
    apply(addTab(base, name));
    kept.current.set(tab.name, selection);
    setTabAt(base.sheets.length);
    setSelection(A1);
    setReach({ rows: 0, columns: 0 });
    focusCell();
  };

  const focusTab = (index: number) => {
    requestAnimationFrame(() => tabButtons.current.get(index)?.focus());
  };

  const nameProblem = (name: string, index: number): string | null => {
    if (tabNameProblem(name) !== null) {
      return t("writer.sheet.tab.invalid", { max: SHEET_LIMITS.tabName });
    }
    const folded = foldName(name);
    const taken = latest.current.sheets.some(
      (each, at) => at !== index && foldName(each.name) === folded,
    );
    return taken ? t("writer.sheet.tab.taken", { name: isolate(name) }) : null;
  };

  const finishRename = (index: number, name: string, end: InlineRenameEnd) => {
    const problem = nameProblem(name, index);
    if (problem === null) {
      const previous = latest.current.sheets[index];
      if (previous !== undefined) {
        const keptHere = kept.current.get(previous.name);
        if (keptHere !== undefined) kept.current.set(name, keptHere);
      }
      apply(renameTab(latest.current, index, name));
      setRenaming(null);
      if (end === "key") focusTab(index);
      return;
    }
    if (end === "key") {
      // Kept open with what was typed, and why it cannot be the name.
      setRenaming({ index, draft: name, problem });
      return;
    }
    // Focus has gone elsewhere: the old name stays, and the reason is said where it is seen.
    setRenaming(null);
    toast({ status: "failure", title: problem, id: "writer-sheet-rename" });
  };

  const removeSheet = (index: number) => {
    commit();
    const base = latest.current;
    const gone = base.sheets[index];
    if (gone === undefined || base.sheets.length <= 1) return;
    apply(deleteTab(base, index));
    const nextIndex = Math.min(index, base.sheets.length - 2);
    const next = base.sheets.filter((_, at) => at !== index)[nextIndex];
    setTabAt(nextIndex);
    setSelection((next === undefined ? undefined : kept.current.get(next.name)) ?? A1);
    setReach({ rows: 0, columns: 0 });
    focusCell();
    const toastId = `writer-sheet-delete-${gone.name}`;
    toast({
      status: "success",
      id: toastId,
      title: t("writer.sheet.tab.deleted", { name: isolate(gone.name) }),
      action: {
        label: t("writer.undo"),
        onAction: () => {
          if (readOnlyRef.current) return;
          const now = latest.current;
          if (now.sheets.length >= SHEET_LIMITS.tabs) return;
          // A sheet added meanwhile may have taken its name: it comes back under a fresh one.
          const taken = now.sheets.some((each) => foldName(each.name) === foldName(gone.name));
          const name = taken
            ? freshTabName(now, (n) => t("writer.sheet.tabName", { n }))
            : gone.name;
          const at = Math.min(index, now.sheets.length);
          apply(insertTab(now, at, { ...gone, name }));
          setTabAt(at);
          setSelection(A1);
          setReach({ rows: 0, columns: 0 });
          toast({
            status: "success",
            id: toastId,
            title: t("writer.sheet.tab.restored", { name: isolate(name) }),
          });
        },
      },
    });
  };

  // ------------------------------------------------------------------ The formula bar ---

  const activeAddress = addressOf(active);
  const activeCell = tab.cells[activeAddress];
  const activeResult =
    activeCell?.formula != null ? (results?.result(tabIndex, activeAddress) ?? null) : null;
  const writingHere =
    writing !== null && writing.tab === tabIndex && samePoint(writing.point, active)
      ? writing
      : null;
  const barText = writingHere?.text ?? editingText(activeCell);

  const onBarKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event)) return;
    if (event.key === "Enter") {
      event.preventDefault();
      commitAndMove(0, event.shiftKey ? -1 : 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelWriting();
    } else if ((event.ctrlKey || event.metaKey) && event.code === "KeyS") {
      event.preventDefault();
      save();
    }
  };

  const onCellFieldKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event)) return;
    if (event.key === "Enter") {
      event.preventDefault();
      commitAndMove(0, event.shiftKey ? -1 : 1);
    } else if (event.key === "Tab") {
      event.preventDefault();
      commitAndMove(event.shiftKey ? -1 : 1, 0);
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelWriting();
    } else if ((event.ctrlKey || event.metaKey) && event.code === "KeyS") {
      event.preventDefault();
      save();
      focusCell();
    }
  };

  // The formula is in the bar and its result in the cell. What the strip adds is why it went wrong,
  // or that it is not calculated here.
  // The grid is being edited: no suggestion is under review and the history is closed.
  const editing = props.mode === "edit" && props.proposal === null;
  const noteId = useId();
  const formulaNote =
    activeResult?.kind === "error"
      ? t(ERROR_WORDS[activeResult.code])
      : activeResult?.kind === "unsupported"
        ? t("writer.sheet.formula.note")
        : null;

  /**
   * The formula bar, in the workspace's toolbar row (37-writer-document-workspace.md §12.1): undo and
   * redo at the start, as in a document's; the selected cells' address in a box of its own; and the
   * cell's content in a field that takes the rest of the row. The three are one height on one line.
   */
  const formulaBar = (
    <div className="eulen-studio-toolbar">
      <div className="eulen-studio-toolbar-row">
        <div className="eulen-studio-toolbar-group">
          <Tooltip label={t("writer.format.undo")} side="bottom">
            <IconButton
              label={t("writer.format.undo")}
              variant="ghost"
              aria-keyshortcuts={SHORTCUTS.undo}
              disabled={readOnly || !history.canUndo}
              onMouseDown={(event) => event.preventDefault()}
              onClick={undo}
            >
              <Undo2 strokeWidth={2} className="eulen-icon-directional" />
            </IconButton>
          </Tooltip>
          <Tooltip label={t("writer.format.redo")} side="bottom">
            <IconButton
              label={t("writer.format.redo")}
              variant="ghost"
              aria-keyshortcuts={SHORTCUTS.redo}
              disabled={readOnly || !history.canRedo}
              onMouseDown={(event) => event.preventDefault()}
              onClick={redo}
            >
              <Redo2 strokeWidth={2} className="eulen-icon-directional" />
            </IconButton>
          </Tooltip>
        </div>
        <div className="eulen-studio-toolbar-group eulen-sheet-bar">
          {/* Not announced as it changes: the grid says each cell as it is reached. */}
          <span className="eulen-sheet-bar-address" dir="ltr">
            {rangeAddress(selection)}
          </span>
          <Input
            className="eulen-sheet-bar-field"
            aria-label={t("writer.sheet.bar.label", { address: reference(activeAddress) })}
            value={barText}
            readOnly={readOnly}
            dir={barText.startsWith("=") ? "ltr" : "auto"}
            // Said with the field, and shown in the strip under the grid.
            aria-describedby={noteId}
            spellCheck={false}
            autoComplete="off"
            onFocus={() => {
              if (readOnly || writingRef.current !== null) return;
              setWriting({ tab: tabIndex, point: active, text: null, place: "bar" });
            }}
            onValueChange={(next) => {
              if (readOnly) return;
              const current = writingRef.current;
              setWriting({
                tab: current?.tab ?? tabIndex,
                point: current?.point ?? active,
                place: "bar",
                text: next,
              });
            }}
            onKeyDown={onBarKeyDown}
            onBlur={() => {
              if (writingRef.current?.place === "bar") commit();
            }}
          />
        </div>
      </div>
    </div>
  );

  // ------------------------------------------------------------------ The grid ---

  const rowItems = rows.getVirtualItems();
  const columnItems = columns.getVirtualItems();
  const width = columns.getTotalSize();

  const grid = (
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- the grid pattern's focus is on its cells, one in the tab order (roving)
    <div
      ref={scroller}
      role="grid"
      className="eulen-sheet-grid"
      aria-label={t("writer.sheet.name", { name: isolate(tab.name) })}
      aria-rowcount={shown.rows + 1}
      aria-colcount={shown.columns + 1}
      aria-multiselectable="true"
      aria-readonly={readOnly || undefined}
      onKeyDown={onGridKeyDown}
      onPointerDown={onGridPointerDown}
      onPointerOver={onGridPointerOver}
      onDoubleClick={(event) => {
        if (pointIn(event.target) !== null) startWriting(null);
      }}
      onCopy={onCopy}
      onCut={onCut}
      onPaste={onPaste}
    >
      <span ref={probe} className="eulen-sheet-rem-probe" aria-hidden="true" />
      <div
        className="eulen-sheet-canvas"
        style={{ blockSize: rows.getTotalSize(), inlineSize: width }}
      >
        <div
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- placed by the virtualizer; table layout would fight it
          role="row"
          aria-rowindex={1}
          className="eulen-sheet-head"
          style={{ blockSize: sizes.header, inlineSize: width }}
        >
          <div
            className="eulen-sheet-corner"
            aria-hidden="true"
            style={{ inlineSize: sizes.rowHeader, blockSize: sizes.header }}
          />
          {columnItems.map((column) => (
            <div
              key={column.key}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- placed by the virtualizer; table layout would fight it
              role="columnheader"
              aria-colindex={column.index + 2}
              className="eulen-sheet-column-head"
              data-selected={
                column.index + 1 >= Math.min(selection.anchor.column, selection.focus.column) &&
                column.index + 1 <= Math.max(selection.anchor.column, selection.focus.column)
                  ? ""
                  : undefined
              }
              style={{ insetInlineStart: column.start, inlineSize: column.size }}
            >
              {columnLetters(column.index + 1)}
            </div>
          ))}
        </div>
        {rowItems.map((row) => {
          const rowNumber = row.index + 1;
          return (
            <div
              key={row.key}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- placed by the virtualizer; table layout would fight it
              role="row"
              aria-rowindex={rowNumber + 1}
              className="eulen-sheet-row"
              style={{ insetBlockStart: row.start, blockSize: row.size, inlineSize: width }}
            >
              <div
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- placed by the virtualizer; table layout would fight it
                role="rowheader"
                aria-colindex={1}
                className="eulen-sheet-row-head"
                data-selected={
                  rowNumber >= Math.min(selection.anchor.row, selection.focus.row) &&
                  rowNumber <= Math.max(selection.anchor.row, selection.focus.row)
                    ? ""
                    : undefined
                }
                style={{ inlineSize: sizes.rowHeader }}
              >
                {rowNumber}
              </div>
              {columnItems.map((column) => {
                const point = { column: column.index + 1, row: rowNumber };
                const address = addressOf(point);
                const cell = tab.cells[address];
                const isActive = samePoint(point, active);
                const selected = inRange(selection, point);
                const inPlace = isActive && writingHere !== null && writingHere.place === "cell";
                // The active cell, when it can be written and is not being written: its typing field
                // holds the tab stop and receives text however it is entered.
                const sinkHere = isActive && !readOnly && !inPlace;
                const result =
                  cell?.formula != null ? (results?.result(tabIndex, address) ?? null) : null;
                return (
                  <div
                    key={column.key}
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- placed by the virtualizer; table layout would fight it
                    role="gridcell"
                    aria-colindex={column.index + 2}
                    aria-selected={selected}
                    tabIndex={isActive && !sinkHere ? 0 : -1}
                    className="eulen-sheet-cell"
                    data-cell={address}
                    data-column={point.column}
                    data-row={point.row}
                    data-active={isActive ? "" : undefined}
                    data-selected={multiple && selected ? "" : undefined}
                    data-align={alignmentFor(cell, result)}
                    data-formula={showsFormula(cell, result) ? "" : undefined}
                    data-error={result?.kind === "error" ? "" : undefined}
                    style={{ insetInlineStart: column.start, inlineSize: column.size }}
                  >
                    {inPlace ? (
                      <input
                        ref={cellField}
                        className="eulen-sheet-cell-field"
                        aria-label={t("writer.sheet.cell.label", { address: reference(address) })}
                        value={writingHere.text ?? ""}
                        dir={(writingHere.text ?? "").startsWith("=") ? "ltr" : "auto"}
                        spellCheck={false}
                        autoComplete="off"
                        onChange={(event) =>
                          setWriting({ ...writingHere, text: event.currentTarget.value })
                        }
                        onKeyDown={onCellFieldKeyDown}
                        onBlur={() => {
                          if (writingRef.current?.place === "cell") commit();
                        }}
                      />
                    ) : (
                      <>
                        <span
                          className="eulen-sheet-cell-text"
                          id={sinkHere ? `${ids}-text` : undefined}
                        >
                          <FormulaCell cell={cell} result={result} />
                        </span>
                        {sinkHere ? (
                          <input
                            data-sink=""
                            className="eulen-sheet-sink"
                            aria-label={t("writer.sheet.cell.label", {
                              address: reference(address),
                            })}
                            aria-describedby={`${ids}-text`}
                            // A tap moves about without raising the keyboard; double-tapping writes.
                            inputMode={touchNavigating ? "none" : undefined}
                            autoComplete="off"
                            autoCorrect="off"
                            spellCheck={false}
                            dir="auto"
                            onCompositionStart={() => {
                              composing.current = true;
                            }}
                            onCompositionEnd={(event) => {
                              composing.current = false;
                              beginFromSink(event.currentTarget);
                            }}
                            onInput={(event) => {
                              if (!composing.current) beginFromSink(event.currentTarget);
                            }}
                          />
                        ) : null}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );

  // ------------------------------------------------------------------ Tabs ---

  const tabs = (
    <div className="eulen-sheet-tabs">
      <ul className="eulen-sheet-tab-list" aria-label={t("writer.sheet.tabs.label")}>
        {content.sheets.map((each, index) => {
          const current = index === tabIndex;
          if (renaming !== null && renaming.index === index) {
            return (
              <li key={`${index}:${each.name}`} className="eulen-sheet-tab" data-current="">
                <InlineRename
                  key={renaming.draft}
                  value={renaming.draft}
                  label={t("writer.sheet.tab.renameLabel")}
                  maxLength={SHEET_LIMITS.tabName}
                  onSave={(name, end) => finishRename(index, name, end)}
                  onCancel={(end) => {
                    setRenaming(null);
                    if (end === "key") focusTab(index);
                  }}
                />
              </li>
            );
          }
          return (
            <li
              key={`${index}:${each.name}`}
              className="eulen-sheet-tab"
              data-current={current ? "" : undefined}
            >
              <button
                type="button"
                className="eulen-sheet-tab-button"
                aria-current={current ? "true" : undefined}
                dir="auto"
                ref={(element) => {
                  if (element === null) tabButtons.current.delete(index);
                  else tabButtons.current.set(index, element);
                }}
                onClick={() => {
                  if (!current) chooseTab(index);
                }}
                onDoubleClick={() => {
                  if (!readOnly) setRenaming({ index, draft: each.name, problem: null });
                }}
              >
                {each.name}
              </button>
              {current ? (
                <Dropdown
                  onOpenChange={(open) => {
                    if (open) focusMoves.current = false;
                  }}
                >
                  <Tooltip label={t("threadMenu.moreShort")}>
                    <DropdownTrigger
                      variant="ghost"
                      size="sm"
                      iconOnly
                      label={t("writer.sheet.tab.menu", { name: isolate(each.name) })}
                      disabled={readOnly}
                    >
                      <Ellipsis strokeWidth={2} />
                    </DropdownTrigger>
                  </Tooltip>
                  <DropdownContent
                    align="start"
                    width="14rem"
                    finalFocus={() => !focusMoves.current}
                  >
                    <DropdownItem
                      icon={<PenLine strokeWidth={2} />}
                      onClick={() => {
                        focusMoves.current = true;
                        commit();
                        setRenaming({ index, draft: each.name, problem: null });
                      }}
                    >
                      {t("writer.sheet.tab.rename")}
                    </DropdownItem>
                    <DropdownItem
                      icon={<Trash2 strokeWidth={2} />}
                      variant="destructive"
                      disabled={content.sheets.length <= 1}
                      onClick={() => {
                        focusMoves.current = true;
                        removeSheet(index);
                      }}
                    >
                      {t("writer.sheet.tab.delete")}
                    </DropdownItem>
                  </DropdownContent>
                </Dropdown>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Tooltip label={t("writer.sheet.tab.add")}>
        <IconButton
          label={t("writer.sheet.tab.add")}
          variant="ghost"
          size="sm"
          disabled={readOnly || content.sheets.length >= SHEET_LIMITS.tabs}
          onClick={addSheet}
        >
          <Plus strokeWidth={2} />
        </IconButton>
      </Tooltip>
      {renaming?.problem == null ? null : (
        <p className="eulen-sheet-tab-problem" role="alert">
          {renaming.problem}
        </p>
      )}
    </div>
  );

  const range = rangeAddress(selection);
  return (
    <Workspace
      area={props}
      editor={SHEET_EDITOR}
      work={work}
      place="edge"
      toolbar={formulaBar}
      surface={<div className="eulen-sheet">{grid}</div>}
      strip={
        <>
          {editing ? tabs : null}
          <p id={noteId} className="eulen-studio-cited eulen-sheet-note">
            {editing ? formulaNote : null}
          </p>
        </>
      }
      scope={{
        part:
          rangeSize(selection) <= SHEET_LIMITS.askCells
            ? {
                target: { type: "sheet_range", tab: tab.name, range },
                label: t("writer.sheet.ask.part", {
                  range: reference(range),
                  name: isolate(tab.name),
                }),
              }
            : null,
        partNone: t("writer.sheet.ask.partNone"),
        partHelp: t("writer.sheet.ask.partHelp", { max: SHEET_LIMITS.askCells }),
        whole: t("writer.sheet.ask.whole"),
      }}
      onShowQuote={(quote) => {
        const found = findInSheet(content, quote);
        if (found === null) return false;
        if (found.tab === tabIndex) commit();
        else chooseTab(found.tab);
        setSelection({ anchor: found.point, focus: found.point });
        // The cell may be the active one already, scrolled away from; and the grid itself may be below
        // the panel, where the two scroll as one.
        reveal(found.point);
        scroller.current?.scrollIntoView({ block: "nearest" });
        focusCell();
        return true;
      }}
      onPanelClosed={focusCell}
    />
  );
}

export const SHEET_EDITOR: KindEditor<SheetContent, SheetUnit> = {
  kind: SHEET_KIND,
  views: SHEET_VIEWS,
  Area: SheetArea,
};
