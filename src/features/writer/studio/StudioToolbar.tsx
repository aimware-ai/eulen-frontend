import {
  Bold,
  Ellipsis,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Plus,
  Redo2,
  Table,
  Undo2,
} from "lucide-react";
import { useEditorRef, useEditorSelector } from "platejs/react";
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef } from "react";
import { IconButton } from "../../../components/button";
import {
  Dropdown,
  DropdownCheckboxItem,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownSub,
  DropdownSubTrigger,
  DropdownTrigger,
} from "../../../components/dropdown";
import { Select } from "../../../components/select";
import { Tooltip } from "../../../components/tooltip";
import { useInlineSizeRem } from "../../../lib/layout/media";
import {
  type BlockStyle,
  currentLink,
  currentList,
  currentStyle,
  inHeading,
  setStyle,
  toggleList,
} from "../commands";
import { closedAt } from "../closed";
import { tablePlace } from "../tables";
import { SHORTCUTS } from "../Toolbar";
import { useT } from "../words";
import { useWorkspaceLayout } from "../Workspace";
import { type InsertActions, InsertItems, TableItems } from "./InsertMenu";

/**
 * The formatting toolbar (37-writer-document-workspace.md §4.2): one row across the workspace, above
 * the page and never scrolling with it. It offers exactly what the document's model stores (32-writer.md
 * B9), in the order a word processor's does: the outline, undo and redo, the text style as a menu,
 * bold, italic and link, the two lists, and what can be inserted (with, in a table, what can be done to
 * it). Where the row is too narrow for all of it, link and the lists, then undo, redo and Insert, move
 * into one "More formatting" menu, so the row neither scrolls sideways nor hides a control. Only at text sizes no row could hold does it break onto a second line.
 */

/** Below this width of the row, in rem, link and the lists are in the menu. */
const COMPACT_BELOW_REM = 44;
/** Below this one, undo, redo and Insert join them: a phone has no room. */
const TIGHT_BELOW_REM = 32;

const CONTROLS = "[data-studio-control]:not(:disabled), .eulen-select-trigger:not([data-disabled])";

/** Moves focus between the row's controls with the arrow keys, Home and End (the ARIA toolbar pattern). */
function rove(event: KeyboardEvent<HTMLDivElement>) {
  // A menu's or the style list's own keys are theirs: only keys pressed on the row's controls move.
  if (!(event.target instanceof HTMLElement) || !event.target.matches(CONTROLS)) return;
  const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(CONTROLS));
  const index = controls.indexOf(event.target);
  if (index < 0) return;
  // The row runs in the reading direction: the next control is to the left in Arabic.
  const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
  let next: number | null = null;
  if (event.key === "ArrowRight") next = rtl ? index - 1 : index + 1;
  else if (event.key === "ArrowLeft") next = rtl ? index + 1 : index - 1;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = controls.length - 1;
  if (next === null) return;
  event.preventDefault();
  controls[(next + controls.length) % controls.length]?.focus();
}

/** Makes `stop` the row's one tab stop, and remembers it as the one chosen. */
function setStop(controls: readonly HTMLElement[], stop: HTMLElement | undefined) {
  for (const control of controls) {
    control.tabIndex = control === stop ? 0 : -1;
    if (control === stop) control.dataset["stop"] = "";
    else delete control.dataset["stop"];
  }
}

function Control({
  label,
  shortcut,
  pressed,
  disabled = false,
  onPress,
  children,
}: {
  label: string;
  shortcut?: string;
  pressed?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label} side="bottom">
      <IconButton
        label={label}
        variant="ghost"
        data-studio-control=""
        data-pressed={pressed === true ? "" : undefined}
        aria-pressed={pressed}
        aria-keyshortcuts={shortcut}
        disabled={disabled}
        // Keeps the selection in the document: pressing a control never takes focus out of the text.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onPress}
      >
        {children}
      </IconButton>
    </Tooltip>
  );
}

const STYLES: readonly BlockStyle[] = ["p", "h1", "h2", "h3"];

function isStyle(value: string | null): value is BlockStyle {
  return STYLES.some((style) => style === value);
}

function useSelectionState() {
  return useEditorSelector(
    (editor) => {
      const marks = editor.api.marks() as { bold?: boolean; italic?: boolean } | null;
      return {
        style: currentStyle(editor),
        list: currentList(editor),
        bold: marks?.bold === true,
        italic: marks?.italic === true,
        link: currentLink(editor) !== null,
        heading: inHeading(editor),
        closed: closedAt(editor)?.[0]["type"],
        table: tablePlace(editor),
        collapsed: editor.selection === null || editor.api.isCollapsed(),
        canUndo: editor.history.undos.length > 0,
        canRedo: editor.history.redos.length > 0,
      };
    },
    [],
    {
      equalityFn: (a, b) =>
        a.style === b.style &&
        a.list === b.list &&
        a.bold === b.bold &&
        a.italic === b.italic &&
        a.link === b.link &&
        a.heading === b.heading &&
        a.closed === b.closed &&
        a.table?.rows === b.table?.rows &&
        a.table?.columns === b.table?.columns &&
        a.table?.header === b.table?.header &&
        a.collapsed === b.collapsed &&
        a.canUndo === b.canUndo &&
        a.canRedo === b.canRedo,
    },
  );
}

export function StudioToolbar({
  disabled,
  onLink,
  insert,
}: {
  disabled: boolean;
  /** Opens the link dialog over the current selection. */
  onLink: () => void;
  insert: InsertActions;
}) {
  const { startOpen: outlineOpen, toggleStart: onOutline } = useWorkspaceLayout();
  const t = useT();
  const editor = useEditorRef();
  const state = useSelectionState();
  const row = useRef<HTMLDivElement>(null);
  const width = useInlineSizeRem(row);
  const compact = width !== null && width < COMPACT_BELOW_REM;
  const tight = width !== null && width < TIGHT_BELOW_REM;

  // After every render: exactly one enabled control is the row's tab stop (a control that became
  // disabled, such as Undo with nothing to undo, hands it to the first enabled one).
  useLayoutEffect(() => {
    const root = row.current;
    if (root === null) return;
    const controls = Array.from(root.querySelectorAll<HTMLElement>(CONTROLS));
    // The stop is the control last focused in the row, kept by its mark: a control's own `tabindex`
    // says nothing (the style menu's trigger is born with 0).
    setStop(controls, controls.find((control) => control.dataset["stop"] === "") ?? controls[0]);
    for (const control of root.querySelectorAll<HTMLElement>("[data-studio-control]:disabled")) {
      control.tabIndex = -1;
      delete control.dataset["stop"];
    }
  });

  const inCode = state.closed === "code";
  // A cell and code are not blocks of text: they have no text style and hold no list.
  const noBlocks = disabled || state.closed !== undefined;
  const noMarks = disabled || state.heading || inCode;
  const linkDisabled = noMarks || (state.collapsed && !state.link);
  // An item that moved focus into the document keeps it there; Escape gives it back to the button.
  const chosen = useRef(false);
  const menu = {
    onOpenChange: (open: boolean) => {
      if (open) chosen.current = false;
    },
  };
  const insertItems = (
    <InsertItems editor={editor} actions={insert} inText={!state.heading && !inCode} />
  );
  return (
    <div
      role="toolbar"
      tabIndex={-1}
      aria-label={t("writer.toolbar.label")}
      aria-disabled={disabled || undefined}
      className="eulen-studio-toolbar"
      onKeyDown={rove}
      // Whichever control takes focus, by an arrow key, a pointer or a script, is the row's stop from
      // then on, so Tab from it leaves the row.
      onFocus={(event) => {
        if (!(event.target instanceof HTMLElement) || !event.target.matches(CONTROLS)) return;
        setStop(
          Array.from(event.currentTarget.querySelectorAll<HTMLElement>(CONTROLS)),
          event.target,
        );
      }}
      ref={row}
    >
      <div className="eulen-studio-toolbar-row">
        <div className="eulen-studio-toolbar-group">
          {/* The outline is about reading, not changing: it stays offered while editing is paused. */}
          <Control label={t("studio.outline.open")} pressed={outlineOpen} onPress={onOutline}>
            <ListTree strokeWidth={2} className="eulen-icon-directional" />
          </Control>
        </div>
        {tight ? null : (
          <div className="eulen-studio-toolbar-group">
            <Control
              label={t("writer.format.undo")}
              shortcut={SHORTCUTS.undo}
              disabled={disabled || !state.canUndo}
              onPress={() => {
                editor.tf.undo();
                editor.tf.focus();
              }}
            >
              <Undo2 strokeWidth={2} className="eulen-icon-directional" />
            </Control>
            <Control
              label={t("writer.format.redo")}
              shortcut={SHORTCUTS.redo}
              disabled={disabled || !state.canRedo}
              onPress={() => {
                editor.tf.redo();
                editor.tf.focus();
              }}
            >
              <Redo2 strokeWidth={2} className="eulen-icon-directional" />
            </Control>
          </div>
        )}
        <div className="eulen-studio-toolbar-group">
          <Select
            aria-label={t("studio.style.label")}
            className="eulen-studio-style"
            variant="ghost"
            size="md"
            placeholder={t("studio.style.label")}
            disabled={noBlocks}
            // A list item has no text style of its own; choosing one takes it out of its list.
            value={isStyle(state.style) ? state.style : null}
            options={STYLES.map((style) => ({ value: style, label: t(`writer.style.${style}`) }))}
            onValueChange={(value) => {
              if (isStyle(value)) setStyle(editor, value);
            }}
          />
        </div>
        <div className="eulen-studio-toolbar-group">
          <Control
            label={t("writer.format.bold")}
            shortcut={SHORTCUTS.bold}
            pressed={state.bold}
            disabled={noMarks}
            onPress={() => {
              editor.tf.toggleMark("bold");
              editor.tf.focus();
            }}
          >
            <Bold strokeWidth={2} />
          </Control>
          <Control
            label={t("writer.format.italic")}
            shortcut={SHORTCUTS.italic}
            pressed={state.italic}
            disabled={noMarks}
            onPress={() => {
              editor.tf.toggleMark("italic");
              editor.tf.focus();
            }}
          >
            <Italic strokeWidth={2} />
          </Control>
          {compact ? null : (
            <Control
              label={t("writer.format.link")}
              shortcut={SHORTCUTS.link}
              pressed={state.link}
              disabled={linkDisabled}
              onPress={onLink}
            >
              <Link2 strokeWidth={2} />
            </Control>
          )}
        </div>
        {compact ? (
          <div className="eulen-studio-toolbar-group">
            <Dropdown>
              <Tooltip label={t("studio.more")} side="bottom">
                <DropdownTrigger
                  variant="ghost"
                  iconOnly
                  label={t("studio.more")}
                  data-studio-control=""
                  disabled={disabled}
                >
                  <Ellipsis strokeWidth={2} />
                </DropdownTrigger>
              </Tooltip>
              <DropdownContent align="end" width="14rem">
                {tight ? (
                  <>
                    <DropdownItem
                      icon={<Undo2 strokeWidth={2} className="eulen-icon-directional" />}
                      disabled={!state.canUndo}
                      onClick={() => {
                        editor.tf.undo();
                        editor.tf.focus();
                      }}
                    >
                      {t("writer.format.undo")}
                    </DropdownItem>
                    <DropdownItem
                      icon={<Redo2 strokeWidth={2} className="eulen-icon-directional" />}
                      disabled={!state.canRedo}
                      onClick={() => {
                        editor.tf.redo();
                        editor.tf.focus();
                      }}
                    >
                      {t("writer.format.redo")}
                    </DropdownItem>
                    <DropdownSeparator />
                  </>
                ) : null}
                <DropdownItem
                  icon={<Link2 strokeWidth={2} />}
                  disabled={linkDisabled}
                  onClick={onLink}
                >
                  {t("writer.format.link")}
                </DropdownItem>
                <DropdownCheckboxItem
                  icon={<List strokeWidth={2} className="eulen-icon-directional" />}
                  checked={state.list === "ul"}
                  disabled={noBlocks}
                  onCheckedChange={() => toggleList(editor, "ul")}
                >
                  {t("writer.format.bulleted")}
                </DropdownCheckboxItem>
                <DropdownCheckboxItem
                  icon={<ListOrdered strokeWidth={2} className="eulen-icon-directional" />}
                  checked={state.list === "ol"}
                  disabled={noBlocks}
                  onCheckedChange={() => toggleList(editor, "ol")}
                >
                  {t("writer.format.numbered")}
                </DropdownCheckboxItem>
                {tight ? (
                  <>
                    <DropdownSeparator />
                    <DropdownSub>
                      <DropdownSubTrigger icon={<Plus strokeWidth={2} />}>
                        {t("writer.insert")}
                      </DropdownSubTrigger>
                      <DropdownContent width="14rem">{insertItems}</DropdownContent>
                    </DropdownSub>
                  </>
                ) : null}
              </DropdownContent>
            </Dropdown>
          </div>
        ) : (
          <div className="eulen-studio-toolbar-group">
            <Control
              label={t("writer.format.bulleted")}
              shortcut={SHORTCUTS.bulleted}
              pressed={state.list === "ul"}
              disabled={noBlocks}
              onPress={() => toggleList(editor, "ul")}
            >
              <List strokeWidth={2} className="eulen-icon-directional" />
            </Control>
            <Control
              label={t("writer.format.numbered")}
              shortcut={SHORTCUTS.numbered}
              pressed={state.list === "ol"}
              disabled={noBlocks}
              onPress={() => toggleList(editor, "ol")}
            >
              <ListOrdered strokeWidth={2} className="eulen-icon-directional" />
            </Control>
          </div>
        )}
        {tight && state.table === null ? null : (
          <div className="eulen-studio-toolbar-group">
            {tight ? null : (
              <Dropdown {...menu}>
                <Tooltip label={t("writer.insert")} side="bottom">
                  <DropdownTrigger
                    variant="ghost"
                    iconOnly
                    label={t("writer.insert")}
                    data-studio-control=""
                    disabled={disabled}
                  >
                    <Plus strokeWidth={2} />
                  </DropdownTrigger>
                </Tooltip>
                <DropdownContent
                  align="end"
                  width="14rem"
                  finalFocus={() => !chosen.current}
                  onClick={() => {
                    chosen.current = true;
                  }}
                >
                  {insertItems}
                </DropdownContent>
              </Dropdown>
            )}
            {state.table === null ? null : (
              <Dropdown {...menu}>
                <Tooltip label={t("writer.table")} side="bottom">
                  <DropdownTrigger
                    variant="ghost"
                    iconOnly
                    label={t("writer.table")}
                    data-studio-control=""
                    disabled={disabled}
                  >
                    <Table strokeWidth={2} />
                  </DropdownTrigger>
                </Tooltip>
                <DropdownContent
                  align="end"
                  width="15rem"
                  finalFocus={() => !chosen.current}
                  onClick={() => {
                    chosen.current = true;
                  }}
                >
                  <TableItems editor={editor} table={state.table} />
                </DropdownContent>
              </Dropdown>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
