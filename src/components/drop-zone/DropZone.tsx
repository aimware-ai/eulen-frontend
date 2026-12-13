import { FileUp } from "lucide-react";
import { type DragEvent, useEffect, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { Button } from "../button";
import { MorphText } from "../morph-text";
import "../../styles/visually-hidden.css";
import "./drop-zone.css";

export interface DropZoneProps {
  /**
   * The files the student dropped or chose, as the browser gives them. What may be added is the
   * caller's to decide, by the backend's rules (an attachment's type and cap): the zone screens nothing.
   */
  onFiles: (files: File[]) => void;
  /** The picker's `accept`: the types and extensions the backend reads. */
  accept?: string | undefined;
  /** Several files at once. Default `true`; with `false`, a drop of several is refused in place. */
  multiple?: boolean | undefined;
  /**
   * What may be added, disclosed before anything is chosen ("PDF, Word or images, up to 50 MB each").
   * It describes the choose button, so it is heard where it is needed.
   */
  hint?: string | undefined;
  /** Nothing can be added now: the button is disabled and drops are not taken. Say why in `hint`. */
  disabled?: boolean | undefined;
  className?: string | undefined;
}

/** Where files held by the pointer are: elsewhere in the window, over the zone, or nowhere. */
type Reach = "idle" | "near" | "over";

function carriesFiles(event: { dataTransfer: DataTransfer | null }): boolean {
  return event.dataTransfer !== null && [...event.dataTransfer.types].includes("Files");
}

/**
 * Whether files are being dragged anywhere over the window, so the zone can show it is the place for
 * them before the pointer arrives. While a zone is on the page, files let go anywhere else are refused
 * (the pointer shows it), rather than the browser leaving the page to open them; a drop that some
 * other target on the page takes is left to it.
 */
function useFilesInWindow(): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    let depth = 0;
    const enter = (event: globalThis.DragEvent) => {
      if (!carriesFiles(event)) return;
      depth += 1;
      setHeld(true);
    };
    const leave = (event: globalThis.DragEvent) => {
      if (!carriesFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setHeld(false);
    };
    const over = (event: globalThis.DragEvent) => {
      if (!carriesFiles(event) || event.defaultPrevented || event.dataTransfer === null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    };
    const end = (event: globalThis.DragEvent) => {
      depth = 0;
      setHeld(false);
      if (event.type === "drop" && carriesFiles(event) && !event.defaultPrevented) {
        event.preventDefault();
      }
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", end);
    window.addEventListener("dragend", end);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", end);
      window.removeEventListener("dragend", end);
    };
  }, []);
  return held;
}

/**
 * A place on the page to add files (components/DropZone.md): drag them onto it, or choose them with
 * its button, which is how the keyboard, touch and every other input reach the same files; dropping is
 * an accelerator. It says what may be added before anything is chosen. Files held anywhere over the
 * window draw its edge in ink; over the zone it takes them, its words change in place and its mark
 * turns to ink. It is silent: the work the files start sounds for itself.
 */
export function DropZone({
  onFiles,
  accept,
  multiple = true,
  hint,
  disabled = false,
  className,
}: DropZoneProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const hintId = useId();
  const refusalId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const near = useFilesInWindow();
  const [depth, setDepth] = useState(0);
  const [refused, setRefused] = useState(false);
  // What the live region says: emptied and filled again on the next frame for each refusal, so a second
  // refusal in a row is heard too, not only the first.
  const [said, setSaid] = useState("");
  const saying = useRef(0);
  useEffect(() => () => cancelAnimationFrame(saying.current), []);

  const reach: Reach = disabled ? "idle" : depth > 0 ? "over" : near ? "near" : "idle";
  const count = multiple ? "many" : "one";
  const title = intl.formatMessage({
    id: reach === "over" ? `dropZone.over.${count}` : `dropZone.title.${count}`,
  });

  const hand = (files: File[]) => {
    if (files.length === 0) return;
    cancelAnimationFrame(saying.current);
    setSaid("");
    if (!multiple && files.length > 1) {
      setRefused(true);
      const words = intl.formatMessage({ id: "dropZone.oneAtATime" });
      saying.current = requestAnimationFrame(() => setSaid(words));
      return;
    }
    setRefused(false);
    onFiles(files);
  };

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    if (!disabled) setDepth((value) => value + 1);
  };
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
  };
  // Leaving and dropping always count, so the zone never stays lit when it is disabled mid-drag.
  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!carriesFiles(event)) return;
    setDepth((value) => Math.max(0, value - 1));
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    setDepth(0);
    if (!carriesFiles(event)) return;
    event.preventDefault();
    if (!disabled) hand([...event.dataTransfer.files]);
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- dropping files is an accelerator; the choose button is the way every input reaches the picker.
    <div
      className={["eulen-drop-zone", className].filter(Boolean).join(" ")}
      data-reach={reach}
      data-disabled={disabled ? "" : undefined}
      data-reduced-motion={reduced ? "" : undefined}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <span className="eulen-drop-zone-mark" aria-hidden="true">
        <FileUp strokeWidth={2} />
      </span>
      {/* Disabled, it does not invite a drag it would not take: the hint says why. */}
      {disabled ? null : (
        <p className="eulen-drop-zone-title">
          <MorphText text={title} />
        </p>
      )}
      {/* A refusal is said above what may be added, which stays: it is what the student needs next. */}
      {refused ? (
        <p className="eulen-drop-zone-hint" id={refusalId} data-refused="">
          {intl.formatMessage({ id: "dropZone.oneAtATime" })}
        </p>
      ) : null}
      {hint ? (
        <p className="eulen-drop-zone-hint" id={hintId} dir="auto">
          {hint}
        </p>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-describedby={
          [refused ? refusalId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined
        }
        onClick={() => picker.current?.click()}
      >
        {intl.formatMessage({ id: `dropZone.choose.${count}` })}
      </Button>
      {/* Mounted before anything is said, so the refusal is heard when it appears. */}
      <output className="eulen-visually-hidden">{said}</output>
      <input
        ref={picker}
        type="file"
        hidden
        tabIndex={-1}
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          hand([...(event.currentTarget.files ?? [])]);
          event.currentTarget.value = "";
        }}
      />
    </div>
  );
}
