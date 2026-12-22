import {
  ArrowUp,
  BookMarked,
  BookOpen,
  GraduationCap,
  Info,
  Paperclip,
  PenLine,
  Shapes,
  Square,
  WifiOff,
  X,
} from "lucide-react";
import {
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, TYPING_FIELD_PROPS } from "../../lib/sound/sound";
import { AttachmentList, AttachmentTrigger, type AttachmentItem } from "../attachment";
import { Button, IconButton } from "../button";
import { Chip, ChipGroup } from "../chip";
import { joinIds } from "../field/Field";
import { SlidingHighlight } from "../menu/SlidingHighlight";
import { useGrowingTextarea } from "../textarea/grow";
import { Tooltip } from "../tooltip";
import { ComposerCompactContext } from "./compact";
import { type SendMode, SendModeMenu } from "./SendModeMenu";
import "../field/text-field.css";
import "../menu/menu.css";
import "./composer.css";

/**
 * One source a turn is narrowed to (eulen-backend `ScopeRequest`), shown as a removable chip. A turn
 * names several of one kind, so the chips come as a list (`scopes`), in the order they were chosen.
 */
export interface ComposerScope {
  /** Tells the chips apart: the source's own identifier. */
  id: string;
  /** What the student sees: the Library item's or the file's name, a course's, or "My studies". */
  label: string;
  /**
   * Decides the chip's icon: a file, a Library item, a catalogue course or what the student studies
   * narrows the answer to it.
   */
  kind: "library_item" | "attachment" | "document" | "course" | "course_context";
  /** Takes this source away; with the last one gone, the answer is scoped automatically again. */
  onRemove: () => void;
}

/** Each kind of source's chip icon: the same glyphs as the Sources panel's tabs (`SourcePicker`). */
const SCOPE_ICONS: Record<ComposerScope["kind"], ReactNode> = {
  attachment: <Paperclip strokeWidth={2} />,
  library_item: <BookOpen strokeWidth={2} />,
  document: <PenLine strokeWidth={2} />,
  course: <BookMarked strokeWidth={2} />,
  course_context: <GraduationCap strokeWidth={2} />,
};

/** A skill chosen for the next message, shown as a removable chip beside the scope (blueprint §7.5). */
export interface ComposerSkill {
  id: string;
  /** Its name, from `GET /v1/skills` ("APA 7"). */
  label: string;
  onRemove: () => void;
}

/**
 * A suggestion offered above the field for what is being typed: a skill `POST /v1/skills/match` found
 * ("Use APA 7 for this message?"). The student accepts or closes it; nothing is applied on its own.
 */
export interface ComposerSuggestion {
  /** Changes for a new suggestion, so a closed one stays closed until another is offered. */
  key: string;
  message: string;
  acceptLabel: string;
  onAccept: () => void;
  onDismiss: () => void;
}

/** One row of a list the field opens while typing (`/` for skills, `@` for a source). */
export interface ComposerMenuItem {
  id: string;
  label: string;
  description?: string | undefined;
  /** A decorative icon before the label. */
  icon?: ReactNode;
}

/**
 * A list opened by typing its character at the start of a word: `/` to choose a skill, `@` to narrow
 * the message to a source (blueprint §6.7, §7.5; 20-chat.md §5.5, C8). The typed word is the query.
 */
export interface ComposerMenu {
  trigger: "/" | "@";
  /** Names the list ("Skills", "Narrow to a source"). */
  label: string;
  /** The rows matching what follows the character, as the caller filters them. */
  items: (query: string) => readonly ComposerMenuItem[];
  /** A row was chosen: the typed word is taken out of the draft before this is called. */
  onChoose: (item: ComposerMenuItem) => void;
  /** Shown when nothing matches. */
  empty: string;
  /**
   * Told what follows the character while this list is open, and `null` once it closes, for a list fed
   * by a search (the Library's items, 26-library.md §4.6). `items` then returns what has arrived.
   */
  onQuery?: ((query: string | null) => void) | undefined;
  /** Said under the rows while a search for them is under way ("Searching your Library"). */
  pending?: string | undefined;
}

/** The word under the caret that opened a list: where it starts, and what follows its character. */
interface MenuToken {
  menu: ComposerMenu;
  start: number;
  end: number;
  query: string;
}

/** The list a caret is in: a word that starts with a list's character, at the start of a word. */
function tokenAt(
  text: string,
  caret: number | null,
  menus: readonly ComposerMenu[],
): MenuToken | null {
  if (caret === null || menus.length === 0) return null;
  let start = caret;
  while (start > 0 && !/\s/u.test(text.charAt(start - 1))) start -= 1;
  const word = text.slice(start, caret);
  const menu = menus.find((candidate) => word.startsWith(candidate.trigger));
  if (!menu) return null;
  return { menu, start, end: caret, query: word.slice(1) };
}

/** Why the message cannot be sent now, and what the student can do about it, from the caller. */
export interface ComposerBlock {
  /** The reason, in the caller's words (an unconfirmed email, a usage limit reached). */
  reason: ReactNode;
  /** A control that resolves it, if there is one ("Resend the link", "See plans"). */
  action?: ReactNode;
  /**
   * Files may still be attached: the block is about the files on their way (one uploading, one that
   * failed), not about writing. Default false: a block holds attaching as it holds sending.
   */
  allowAttach?: boolean | undefined;
}

export interface ComposerProps {
  /** The draft. Controlled: where drafts live is the screen's choice, not the Composer's. */
  value: string;
  onValueChange: (value: string) => void;
  /**
   * Sends the draft. Called by Enter (outside an input method's composition) or the Send button,
   * only when the draft has words and nothing blocks it. The caller reads `value` (and `mode`).
   */
  onSend: () => void;
  /** The field's name. Default "Message". */
  label?: string | undefined;
  /** Default "Ask a question". */
  placeholder?: string | undefined;
  /** A turn of this thread is running: Send gives way to Stop while the draft is empty. */
  running?: boolean | undefined;
  /** Stops the running turn. Without it, no Stop is offered. */
  onStop?: (() => void) | undefined;
  /** The stop was asked for and has not landed yet: Stop shows it is working. */
  stopping?: boolean | undefined;
  /** How a message sent while `running` is handled. Offered only with `onModeChange`. */
  mode?: SendMode | undefined;
  onModeChange?: ((mode: SendMode) => void) | undefined;
  /** Files chosen with the picker or dropped on the Composer. Without it, nothing can be attached. */
  onAttach?: ((files: File[]) => void) | undefined;
  /** The picker's `accept`, from `GET /v1/capabilities/attachments`. */
  accept?: string | undefined;
  /** The attach button is off, for example at the backend's ten files per message. */
  attachDisabled?: boolean | undefined;
  /** The files on this message so far. */
  attachments?: readonly AttachmentItem[] | undefined;
  onRemoveAttachment?: ((id: string) => void) | undefined;
  onRetryAttachment?: ((id: string) => void) | undefined;
  /** The sources the turn is narrowed to, if the student chose any: all of one kind. */
  scopes?: readonly ComposerScope[] | undefined;
  /** Skills chosen for this message, one per category. */
  skills?: readonly ComposerSkill[] | undefined;
  /**
   * The capabilities beside the field, after Attach: how the answer is made (Thinking, Deep research,
   * Council).
   */
  controls?: ReactNode;
  /**
   * The choices about what goes with the message (Skills, Sources), at the end of the bar beside Send,
   * where the student's last look before sending already is (20-chat.md §5.5).
   */
  trailingControls?: ReactNode;
  /** Send's name when the message goes another way ("Start deep research"). Default "Send". */
  sendLabel?: string | undefined;
  /** Something true about this message that blocks nothing, said under the field. */
  note?: ReactNode;
  /** A suggestion for what is being typed, above the field. */
  suggestion?: ComposerSuggestion | null | undefined;
  /** Lists the field opens while typing: `/` and `@`. */
  menus?: readonly ComposerMenu[] | undefined;
  /** It floats over the conversation's foot, on the one elevation (20-chat.md §4.2). */
  floating?: boolean | undefined;
  /** Sending is not possible now, for a reason the caller states. The draft stays editable. */
  blocked?: ComposerBlock | undefined;
  /** The device has no connection: sending waits, and the draft stays. */
  offline?: boolean | undefined;
  /** The most lines the field grows to before it scrolls. Default 10. */
  maxRows?: number | undefined;
  /** The textarea, for focusing it from outside. */
  ref?: Ref<HTMLTextAreaElement>;
}

const NO_MENUS: readonly ComposerMenu[] = [];

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** Enter that an input method is still composing with (Arabic, Japanese…) is the IME's, never a send. */
function isComposing(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  // Safari reports the Enter that ends a composition with `isComposing` false but key code 229.
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

function hasFiles(event: DragEvent): boolean {
  return [...event.dataTransfer.types].includes("Files");
}

/** Whether the bar's controls run onto a second row: one starts below the first one's foot. */
function wraps(row: HTMLElement): boolean {
  let firstBottom: number | null = null;
  for (const child of row.children) {
    const box = child.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    if (firstBottom === null) firstBottom = box.bottom;
    else if (box.top >= firstBottom - 1) return true;
  }
  return false;
}

/**
 * Where the student writes to Eulen: a field that grows with its text, then scrolls; one primary
 * action, Send, which gives way to Stop while an answer runs and the draft is empty; files attached by
 * the picker or by dropping them; the turn's narrowing as removable chips; and, while an answer runs,
 * a choice of whether the next message waits or goes now. The draft is never lost: not when sending is
 * blocked, not offline.
 */
export function Composer({
  value,
  onValueChange,
  onSend,
  label,
  placeholder,
  running = false,
  onStop,
  stopping = false,
  mode = "queue",
  onModeChange,
  onAttach,
  accept,
  attachDisabled = false,
  attachments,
  onRemoveAttachment,
  onRetryAttachment,
  scopes,
  skills,
  controls,
  trailingControls,
  sendLabel,
  note,
  suggestion,
  menus = NO_MENUS,
  floating = false,
  blocked,
  offline = false,
  maxRows = 10,
  ref,
}: ComposerProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const frame = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement | null>(null);
  const reasonId = useId();
  const listId = useId();
  const [dragDepth, setDragDepth] = useState(0);
  const { shell } = useGrowingTextarea({ enabled: true, rows: 1, maxRows });

  // What the draft is known to hold: the value given, or what the change handler last reported. An
  // input React does not report as a change (WebKit, as the app opens: the words reached the field, and
  // the next drawing emptied it) is reported from the field's own listener, once React has had its
  // turn, so nothing typed is lost. It listens from the commit that puts the field on the page: added
  // after painting, it missed words typed the moment the app opened (Chromium, groups.spec.ts:224).
  const known = useRef(value);
  const report = useRef(onValueChange);
  useLayoutEffect(() => {
    known.current = value;
    report.current = onValueChange;
  });
  useLayoutEffect(() => {
    const element = field.current;
    if (element === null) return undefined;
    const check = () =>
      queueMicrotask(() => {
        if (!element.isConnected || element.value === known.current) return;
        known.current = element.value;
        report.current(element.value);
      });
    element.addEventListener("input", check);
    return () => element.removeEventListener("input", check);
  }, []);

  // The bar's controls show their labels while the bar holds them on one row, and their icons only
  // where the labels would wrap it, and always under 30 rem (20-chat.md §5.5).
  const bar = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const showStop = running && onStop !== undefined;
  const offerMode = running && onModeChange !== undefined;
  // What the bar holds beside its fixed controls: when it changes (the send mode or Stop comes or
  // goes), the labels are tried again, and the observer below gives them way if they wrap the bar.
  const barContents = `${offerMode}:${showStop}`;
  const [shownContents, setShownContents] = useState(barContents);
  if (shownContents !== barContents) {
    setShownContents(barContents);
    setCompact(false);
  }
  // Read by the observer: what is shown and held now, and where the labelled bar last wrapped (wider
  // than it, or holding other controls, the labels are tried again).
  const shown = useRef(compact);
  const contents = useRef(barContents);
  const wrapped = useRef<{ width: number; contents: string } | null>(null);
  useLayoutEffect(() => {
    shown.current = compact;
    contents.current = barContents;
  });
  useLayoutEffect(() => {
    const element = frame.current;
    const row = bar.current;
    if (!element || !row || typeof ResizeObserver === "undefined") return undefined;
    // The frame's content width, as the observer reports it: its layout width, whatever transform a
    // container entering with a scale applies, less its padding.
    const style = getComputedStyle(element);
    let width =
      element.clientWidth -
      (Number.parseFloat(style.paddingLeft) || 0) -
      (Number.parseFloat(style.paddingRight) || 0);
    let settingUp = true;
    const show = (next: boolean) => {
      if (next === shown.current) return;
      shown.current = next;
      // Decided before the change is painted, so the bar is never seen wrapped; an observer that
      // reports while it is being set up (synchronously, as a test's does) is answered as it is.
      if (settingUp) setCompact(next);
      else flushSync(() => setCompact(next));
    };
    const decide = () => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      if (width < 30 * rem) {
        show(true);
        return;
      }
      const last = wrapped.current;
      if (shown.current) {
        show(last !== null && last.contents === contents.current && width <= last.width);
        return;
      }
      if (wraps(row)) {
        wrapped.current = { width, contents: contents.current };
        show(true);
      }
    };
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) if (entry.target === element) width = entry.contentRect.width;
      decide();
    });
    // Decided now as well, before the first paint (the page is already laid out to read the width),
    // so the observer's first report finds the bar settled. Changed in that report instead, the bar
    // would resize what other observers on the page were just told about, a loop the browser reports.
    decide();
    observer.observe(element);
    observer.observe(row);
    settingUp = false;
    return () => observer.disconnect();
  }, []);

  // The list the caret is in (`/`, `@`), unless the student closed it for this word.
  const [caret, setCaret] = useState<number | null>(null);
  // The word the student closed a list on with Escape: its place and its character.
  const [closed, setClosed] = useState<{ start: number; trigger: string } | null>(null);
  const [activeRow, setActiveRow] = useState(0);
  const token = tokenAt(value, caret, menus);
  const closedHere = (found: MenuToken | null) =>
    found !== null &&
    closed !== null &&
    found.start === closed.start &&
    found.menu.trigger === closed.trigger;
  const openToken = token !== null && !closedHere(token) ? token : null;
  // Once the draft no longer reaches the closed word (sent, cleared, deleted), that place can open
  // a list again.
  if (closed !== null && value.length <= closed.start) setClosed(null);
  const rows = openToken ? openToken.menu.items(openToken.query) : [];
  const active = rows.length === 0 ? -1 : Math.min(activeRow, rows.length - 1);

  // A list fed by a search hears what is typed after its character, and when it closes.
  const openTrigger = openToken?.menu.trigger ?? null;
  const openQuery = openToken?.query ?? null;
  useEffect(() => {
    for (const menu of menus) {
      menu.onQuery?.(menu.trigger === openTrigger ? openQuery : null);
    }
  }, [menus, openTrigger, openQuery]);
  const rowId = (index: number) => `${listId}-row-${index}`;
  const readCaret = (event: SyntheticEvent<HTMLTextAreaElement>) => {
    const { selectionStart, selectionEnd } = event.currentTarget;
    setCaret(selectionStart === selectionEnd ? selectionStart : null);
  };

  const choose = (item: ComposerMenuItem) => {
    if (!openToken) return;
    // The typed word leaves the draft; what it chose shows as a chip.
    const next = value.slice(0, openToken.start) + value.slice(openToken.end);
    onValueChange(next);
    setCaret(openToken.start);
    setActiveRow(0);
    cue("select", { emphasis: "subtle" });
    openToken.menu.onChoose(item);
    const at = openToken.start;
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(at, at);
    });
  };

  // A suggestion closed by the student stays closed until a different one is offered.
  const [closedSuggestion, setClosedSuggestion] = useState<string | null>(null);
  const shownSuggestion = suggestion && suggestion.key !== closedSuggestion ? suggestion : null;

  const hasWords = value.trim() !== "";
  const held = offline || blocked !== undefined;
  const canSend = hasWords && !held;
  const canAttach =
    onAttach !== undefined &&
    !attachDisabled &&
    !offline &&
    (blocked === undefined || blocked.allowAttach === true);
  // One primary action (CLAUDE.md §4.2): Send whenever there are words to send, Stop otherwise.
  const stopIsPrimary = showStop && !hasWords;
  const focusField = () => requestAnimationFrame(() => field.current?.focus());
  const sendName = sendLabel ?? intl.formatMessage({ id: "composer.send" });

  const send = () => {
    if (!canSend) return;
    onSend();
  };

  const stop = () => {
    // Stopping a run is `close` (15-sound.md §4, "Generation stopped").
    cue("close");
    onStop?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // While a list is open, its keys come first: the arrows move, Enter or Tab chooses, Escape closes.
    if (openToken && !isComposing(event)) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (rows.length === 0) return;
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActiveRow((active + step + rows.length) % rows.length);
        return;
      }
      if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey) {
        const row = rows[active];
        if (row) {
          event.preventDefault();
          choose(row);
          return;
        }
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setClosed({ start: openToken.start, trigger: openToken.menu.trigger });
        return;
      }
    }
    if (event.key !== "Enter" || event.shiftKey || isComposing(event)) return;
    event.preventDefault();
    if (!canSend) return;
    cue("tap", { input: "keyboard" });
    send();
  };

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!canAttach || !hasFiles(event)) return;
    event.preventDefault();
    setDragDepth((depth) => depth + 1);
  };
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!canAttach || !hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };
  // Leaving and dropping always count, so the hint never sticks when attaching turns off mid-drag.
  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return;
    setDragDepth((depth) => Math.max(0, depth - 1));
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    setDragDepth(0);
    if (!canAttach || !hasFiles(event)) return;
    event.preventDefault();
    const files = [...event.dataTransfer.files];
    if (files.length > 0) onAttach?.(files);
  };
  const dragging = canAttach && dragDepth > 0;

  const reason: ReactNode = offline ? (
    <>
      <WifiOff className="eulen-composer-reason-icon" strokeWidth={2} aria-hidden="true" />
      <span dir="auto">{intl.formatMessage({ id: "composer.offline" })}</span>
    </>
  ) : blocked ? (
    <>
      <Info className="eulen-composer-reason-icon" strokeWidth={2} aria-hidden="true" />
      <span dir="auto">{blocked.reason}</span>
    </>
  ) : note ? (
    <>
      <Info className="eulen-composer-reason-icon" strokeWidth={2} aria-hidden="true" />
      <span dir="auto">{note}</span>
    </>
  ) : null;

  const scoped = scopes !== undefined && scopes.length > 0;
  const chipsShown = scoped || (skills !== undefined && skills.length > 0);

  return (
    <ComposerCompactContext value={compact}>
      <div ref={frame} className="eulen-composer-frame" data-floating={floating ? "" : undefined}>
        {shownSuggestion ? (
          <div className="eulen-composer-suggestion" data-reduced-motion={reduced ? "" : undefined}>
            <Shapes className="eulen-composer-suggestion-icon" strokeWidth={2} aria-hidden="true" />
            <output className="eulen-composer-suggestion-text" dir="auto">
              {shownSuggestion.message}
            </output>
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                shownSuggestion.onAccept();
                focusField();
              }}
            >
              {shownSuggestion.acceptLabel}
            </Button>
            <Tooltip label={intl.formatMessage({ id: "composer.suggestion.close" })}>
              <IconButton
                variant="ghost"
                size="xs"
                label={intl.formatMessage({ id: "composer.suggestion.close" })}
                onClick={(event) => {
                  event.preventDefault();
                  cue("close", { emphasis: "subtle" });
                  setClosedSuggestion(shownSuggestion.key);
                  shownSuggestion.onDismiss();
                  focusField();
                }}
              >
                <X strokeWidth={2} />
              </IconButton>
            </Tooltip>
          </div>
        ) : null}
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- dropping files is an accelerator; the attach button is the way every input reaches the picker. */}
        <div
          className="eulen-composer"
          data-dragging={dragging ? "" : undefined}
          data-held={held ? "" : undefined}
          data-reduced-motion={reduced ? "" : undefined}
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          {chipsShown ? (
            <div className="eulen-composer-scope">
              {scoped ? (
                <ChipGroup aria-label={intl.formatMessage({ id: "composer.scope" })}>
                  {scopes.map((scope) => (
                    <Chip
                      key={`${scope.kind}:${scope.id}`}
                      variant="outline"
                      leadingIcon={SCOPE_ICONS[scope.kind]}
                      onRemove={() => {
                        scope.onRemove();
                        // The chip that takes its place keeps focus (Chip); the field, once none is left.
                        if (scopes.length === 1) focusField();
                      }}
                    >
                      {scope.label}
                    </Chip>
                  ))}
                </ChipGroup>
              ) : null}
              {skills && skills.length > 0 ? (
                <ChipGroup aria-label={intl.formatMessage({ id: "composer.skills" })}>
                  {skills.map((skill) => (
                    <Chip
                      key={skill.id}
                      variant="outline"
                      leadingIcon={<Shapes strokeWidth={2} />}
                      onRemove={() => {
                        skill.onRemove();
                        focusField();
                      }}
                    >
                      {skill.label}
                    </Chip>
                  ))}
                </ChipGroup>
              ) : null}
            </div>
          ) : null}
          {attachments && attachments.length > 0 ? (
            <AttachmentList
              className="eulen-composer-attachments"
              items={attachments}
              onRemove={onRemoveAttachment}
              onRetry={onRetryAttachment}
              onEmptied={focusField}
            />
          ) : null}
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a pointer convenience; the textarea it focuses is the keyboard path. */}
          <div
            ref={shell}
            className="eulen-composer-field"
            onMouseDown={(event) => {
              if (event.target === field.current) return;
              event.preventDefault();
              field.current?.focus();
            }}
          >
            <textarea
              {...TYPING_FIELD_PROPS}
              ref={(element) => {
                field.current = element;
                assignRef(ref, element);
              }}
              className="eulen-text-field-control eulen-composer-input"
              value={value}
              onChange={(event) => {
                const { value: next, selectionStart, selectionEnd } = event.currentTarget;
                known.current = next;
                onValueChange(next);
                readCaret(event);
                setActiveRow(0);
                // A list closed with Escape stays closed for that word only: once another word is
                // typed in its place, the place can open a list again.
                const at = selectionStart === selectionEnd ? selectionStart : null;
                if (closed !== null && !closedHere(tokenAt(next, at, menus))) setClosed(null);
              }}
              onSelect={readCaret}
              onKeyDown={onKeyDown}
              onBlur={() => setCaret(null)}
              rows={1}
              dir="auto"
              enterKeyHint="send"
              aria-label={label ?? intl.formatMessage({ id: "composer.label" })}
              aria-describedby={joinIds(reason === null ? undefined : reasonId)}
              aria-autocomplete={menus.length > 0 ? "list" : undefined}
              aria-controls={openToken && rows.length > 0 ? listId : undefined}
              aria-activedescendant={openToken && active >= 0 ? rowId(active) : undefined}
              placeholder={placeholder ?? intl.formatMessage({ id: "composer.placeholder" })}
            />
          </div>
          {openToken ? (
            <div
              className="eulen-menu eulen-composer-menu"
              data-reduced-motion={reduced ? "" : undefined}
            >
              {reduced ? null : <SlidingHighlight restOnChecked={false} />}
              {rows.length === 0 ? (
                openToken.menu.pending === undefined ? (
                  <p className="eulen-composer-menu-empty" dir="auto">
                    {openToken.menu.empty}
                  </p>
                ) : null
              ) : (
                // A listbox the field keeps focus over (aria-activedescendant), so typing goes on: a
                // native `select` or `datalist` would take focus, or not show rows with descriptions.
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                <div id={listId} role="listbox" aria-label={openToken.menu.label}>
                  {rows.map((row, index) => (
                    // Its options: the keyboard reaches them from the field, the pointer chooses
                    // them without taking focus from it.
                    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
                    <div
                      key={row.id}
                      id={rowId(index)}
                      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                      role="option"
                      tabIndex={-1}
                      aria-selected={index === active}
                      className="eulen-menu-item"
                      data-highlighted={index === active ? "" : undefined}
                      onMouseDown={(event) => event.preventDefault()}
                      onPointerMove={() => setActiveRow(index)}
                      onClick={() => choose(row)}
                    >
                      {row.icon ? (
                        <span className="eulen-menu-item-icon" aria-hidden="true">
                          {row.icon}
                        </span>
                      ) : null}
                      <span className="eulen-composer-menu-row">
                        <span dir="auto">{row.label}</span>
                        {row.description ? (
                          <span className="eulen-composer-menu-description" dir="auto">
                            {row.description}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {openToken.menu.pending === undefined ? null : (
                <p className="eulen-composer-menu-empty" dir="auto">
                  {openToken.menu.pending}
                </p>
              )}
            </div>
          ) : null}
          {menus.length > 0 ? (
            // How many rows the open list holds, read as it changes: only where lists can open.
            <output className="eulen-visually-hidden">
              {openToken
                ? intl.formatMessage({ id: "composer.menu.count" }, { count: rows.length })
                : null}
            </output>
          ) : null}
          <div ref={bar} className="eulen-composer-bar">
            {onAttach ? (
              <AttachmentTrigger onFiles={onAttach} accept={accept} disabled={!canAttach} />
            ) : null}
            {controls}
            {offerMode && onModeChange ? (
              <SendModeMenu mode={mode} onModeChange={onModeChange} />
            ) : null}
            <span className="eulen-composer-spacer" />
            {trailingControls}
            {showStop ? (
              <Tooltip label={intl.formatMessage({ id: "composer.stop" })}>
                <IconButton
                  variant={stopIsPrimary ? "primary" : "outline"}
                  label={intl.formatMessage({ id: "composer.stop" })}
                  loading={stopping}
                  className="eulen-composer-stop"
                  onClick={(event) => {
                    event.preventDefault();
                    stop();
                  }}
                >
                  <Square strokeWidth={2.5} fill="currentColor" />
                </IconButton>
              </Tooltip>
            ) : null}
            {stopIsPrimary ? null : (
              <Tooltip label={sendName}>
                <IconButton
                  variant="primary"
                  label={sendName}
                  className="eulen-composer-send"
                  disabled={!canSend}
                  focusableWhenDisabled={hasWords && held}
                  aria-describedby={joinIds(reason === null ? undefined : reasonId)}
                  onClick={send}
                >
                  <ArrowUp strokeWidth={2.25} />
                </IconButton>
              </Tooltip>
            )}
          </div>
          {dragging ? (
            <p className="eulen-composer-drop" aria-hidden="true">
              {intl.formatMessage({ id: "composer.drop" })}
            </p>
          ) : null}
        </div>
        {/*
         * Said politely when it appears or changes (going offline, a block, a note): a region always on
         * the page, since one inserted with its words is not reliably read. The visible line describes
         * the field and Send.
         */}
        <output className="eulen-visually-hidden">
          {offline
            ? intl.formatMessage({ id: "composer.offline" })
            : blocked
              ? blocked.reason
              : (note ?? null)}
        </output>
        {reason === null ? null : (
          <div className="eulen-composer-reason">
            <p id={reasonId} className="eulen-composer-reason-text">
              {reason}
            </p>
            {!offline && blocked?.action ? (
              <div className="eulen-composer-reason-action">{blocked.action}</div>
            ) : null}
          </div>
        )}
      </div>
    </ComposerCompactContext>
  );
}
