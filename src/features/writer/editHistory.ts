import { useCallback, useRef, useState } from "react";

/**
 * Undo and redo for an editor whose content is one value replaced on every change (a spreadsheet, a
 * deck; 31-writer-architecture.md W23): the visit's own history, kept in memory. The document's history
 * (`HistoryPanel.tsx`) keeps every saved version; this is the student's Ctrl/⌘+Z.
 *
 * A run of changes to the same thing (typing in one field) is one step to undo: a change that names
 * the same `group` as the one before it, within `GROUP_MS`, joins it.
 */

/** The most steps kept to undo. */
const DEPTH = 200;
/** How long after a change in a group the next one in it still joins it. */
const GROUP_MS = 1_000;

export interface EditHistory<C> {
  /** The content now. */
  present: C;
  /** Replaces the content with `next`, as one step to undo (or part of the step before, by `group`). */
  apply: (next: C, group?: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useEditHistory<C>(initial: C, onChange: (content: C) => void): EditHistory<C> {
  const [present, setPresent] = useState(initial);
  const past = useRef<C[]>([]);
  const future = useRef<C[]>([]);
  const last = useRef<{ group: string; at: number } | null>(null);
  const current = useRef(initial);
  // How many steps there are to undo and redo, kept as state so the controls follow them.
  const [steps, setSteps] = useState({ back: 0, forward: 0 });

  const show = useCallback(
    (content: C) => {
      current.current = content;
      setPresent(content);
      setSteps({ back: past.current.length, forward: future.current.length });
      onChange(content);
    },
    [onChange],
  );

  const apply = useCallback(
    (next: C, group?: string) => {
      if (Object.is(next, current.current)) return;
      const now = Date.now();
      const joins =
        group !== undefined &&
        last.current !== null &&
        last.current.group === group &&
        now - last.current.at < GROUP_MS;
      if (!joins) {
        past.current.push(current.current);
        if (past.current.length > DEPTH) past.current.shift();
      }
      future.current = [];
      last.current = group === undefined ? null : { group, at: now };
      show(next);
    },
    [show],
  );

  const undo = useCallback(() => {
    const previous = past.current.pop();
    if (previous === undefined) return;
    future.current.push(current.current);
    last.current = null;
    show(previous);
  }, [show]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (next === undefined) return;
    past.current.push(current.current);
    last.current = null;
    show(next);
  }, [show]);

  return {
    present,
    apply,
    undo,
    redo,
    canUndo: steps.back > 0,
    canRedo: steps.forward > 0,
  };
}
