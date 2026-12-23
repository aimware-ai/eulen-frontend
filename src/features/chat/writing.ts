import { useEffect, useState } from "react";
import { useComposerField } from "./focus";

/**
 * Whether the student is writing in the composer: its field has focus and holds words. The new chat's
 * character waits on them while they do (17-character.md §4, `waiting`). Read from the field's own
 * events at the document, so it follows whichever composer the page holds, without reaching into it.
 *
 * Typing is heard as it bubbles, after the field's own handler. Heard on the way down, the change made
 * here is drawn before that handler runs, and a composer with anything else to draw at that moment, as
 * when the app opens, is drawn with the draft from before the words: they are gone, unreported.
 */
export function useComposerWriting(): boolean {
  const field = useComposerField();
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    const update = () => {
      const element = field.current;
      setWriting(
        element !== null && element === document.activeElement && element.value.trim() !== "",
      );
    };
    update();
    document.addEventListener("input", update);
    document.addEventListener("focusin", update, true);
    document.addEventListener("focusout", update, true);
    return () => {
      document.removeEventListener("input", update);
      document.removeEventListener("focusin", update, true);
      document.removeEventListener("focusout", update, true);
    };
  }, [field]);
  return writing;
}
