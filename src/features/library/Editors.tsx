import { useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Chip, ChipGroup } from "../../components/chip";
import { Input } from "../../components/input";
import { Textarea } from "../../components/textarea";
import { cue } from "../../lib/sound/sound";
import { isolate } from "./words";

/**
 * Editing an item's tags and note in place (26-library.md §5): each tag change saves at once; the note
 * saves when the student presses Save. Limits are the backend's (`GET /v1/capabilities/library`).
 */

export function TagEditor({
  tags,
  maxTags,
  maxLength,
  onChange,
}: {
  tags: readonly string[];
  /** The backend's limits, once published; null until then (the backend refuses regardless). */
  maxTags: number | null;
  maxLength: number | null;
  onChange: (tags: string[]) => void;
}) {
  const intl = useIntl();
  const [typed, setTyped] = useState("");
  const full = maxTags !== null && tags.length >= maxTags;
  const tooLong = maxLength !== null && typed.trim().length > maxLength;

  function add() {
    const tag = typed.trim();
    if (tag === "" || full || tooLong) return;
    setTyped("");
    // A tag already on the item is not added twice.
    if (tags.includes(tag)) return;
    cue("tap", { emphasis: "subtle" });
    onChange([...tags, tag]);
  }

  return (
    <div className="eulen-library-tags">
      {tags.length > 0 ? (
        <ChipGroup aria-label={intl.formatMessage({ id: "library.tags.title" })}>
          {tags.map((tag) => (
            <Chip
              key={tag}
              removeLabel={intl.formatMessage({ id: "library.tags.remove" }, { tag: isolate(tag) })}
              onRemove={() => onChange(tags.filter((each) => each !== tag))}
            >
              {tag}
            </Chip>
          ))}
        </ChipGroup>
      ) : null}
      <Input
        label={intl.formatMessage({ id: "library.tags.add" })}
        size="sm"
        value={typed}
        disabled={full}
        onValueChange={setTyped}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          add();
        }}
        {...(full
          ? { description: intl.formatMessage({ id: "library.tags.max" }, { max: maxTags }) }
          : tooLong
            ? { error: intl.formatMessage({ id: "library.tags.tooLong" }, { max: maxLength }) }
            : {})}
      />
    </div>
  );
}

export function NoteEditor({
  note,
  maxLength,
  onSave,
}: {
  note: string | null;
  maxLength: number | null;
  /** Resolves with whether the backend kept it. */
  onSave: (note: string) => Promise<boolean>;
}) {
  const intl = useIntl();
  const saved = note ?? "";
  const [text, setText] = useState(saved);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const changed = text !== saved;

  // The saved note changed elsewhere (another tab, a save here): the field follows, during this
  // render, while the student has not changed it. Not while a save is on its way: the note shown then
  // is the one being saved, and a refusal puts the old one back while the words stay in the field.
  const [base, setBase] = useState(saved);
  if (saved !== base && state !== "saving") {
    setBase(saved);
    if (text === base) setText(saved);
  }

  return (
    <div className="eulen-library-note">
      <Textarea
        aria-label={intl.formatMessage({ id: "library.note.label" })}
        value={text}
        onValueChange={(value) => {
          setText(value);
          if (state === "saved") setState("idle");
        }}
        {...(maxLength === null ? {} : { maxLength })}
        autoResize
        rows={3}
        maxRows={12}
      />
      {changed || state !== "idle" ? (
        <Button
          variant="outline"
          size="sm"
          loading={state === "saving"}
          loadingLabel={intl.formatMessage({ id: "library.note.saving" })}
          disabled={!changed && state === "saved"}
          onClick={() => {
            setState("saving");
            void onSave(text).then((ok) => setState(ok ? "saved" : "idle"));
          }}
        >
          {intl.formatMessage({
            id: state === "saved" && !changed ? "library.note.saved" : "library.note.save",
          })}
        </Button>
      ) : null}
    </div>
  );
}
