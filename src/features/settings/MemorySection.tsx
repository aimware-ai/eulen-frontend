import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { IntlProvider, useIntl } from "react-intl";
import { Button } from "../../components/button";
import { ConfirmModal } from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { Radio, RadioGroup } from "../../components/radio";
import { ReferenceId } from "../../components/reference-id";
import { Switch } from "../../components/switch";
import { Textarea } from "../../components/textarea";
import { toast } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import { useLocale } from "../../lib/i18n/preference";
import { failureToast } from "../chat/failures";
import {
  MAX_FACT_LENGTH,
  type Memory,
  type MemoryAnchor,
  type MemoryChange,
  useAddMemory,
  useEditMemory,
  useForgetMemory,
  useMemories,
} from "../memory";
import type { Me } from "../preferences";
import { MEMORY_MESSAGES, type MessageId } from "./memory-messages";
import "./memory.css";
import { SettingsBlock } from "./parts";

/** `t(id, values)`, typed to the app's words and Memory's own. */
function useT(): (id: MessageId, values?: Record<string, string | number>) => string {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/** What the backend said about a fact it would not take, in its words where it gave them. */
function refusal(error: unknown, t: ReturnType<typeof useT>): string | null {
  if (!(error instanceof ApiError) || error.kind !== "http") return null;
  // At the limit (`409 memory_full`): the backend's own words, with what fixes it.
  if (error.code === "memory_full") return error.serverMessage ?? t("settings.memory.full.short");
  // What it should depend on is no longer in the profile (changed in another tab meanwhile).
  if (error.code === "invalid_scope") return t("settings.memory.applies.unmet");
  if (error.status === 422) return error.serverMessage ?? t("settings.memory.refused");
  return null;
}

/** A name from the profile or a fact, kept in its own direction inside a sentence of either. */
function named(name: string): ReactNode {
  return <bdi>{name}</bdi>;
}

/** Writing a new fact (blueprint §6.6): in the student's words, refused honestly at the limit. */
function AddMemory({ full, limit }: { full: boolean; limit: number }) {
  const t = useT();
  const intl = useIntl();
  const add = useAddMemory();
  const [content, setContent] = useState("");
  const [everyAnswer, setEveryAnswer] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const text = content.trim();
  // When this form's own add fills memory, the form gives way to the reason: focus goes there rather
  // than to the page, where it would fall with the button gone. Memory filled from elsewhere (another
  // tab, read again on return) moves nothing.
  const fullRef = useRef<HTMLOutputElement>(null);
  const justAdded = useRef(false);
  useEffect(() => {
    if (full && justAdded.current) fullRef.current?.focus();
    justAdded.current = false;
  }, [full]);

  if (full) {
    return (
      <output ref={fullRef} className="eulen-settings-said" tabIndex={-1}>
        {intl.formatMessage({ id: "settings.memory.full" }, { limit })}
      </output>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text === "" || add.isPending) return;
    setRefused(null);
    add.mutate(
      { content: text, applies_to_every_answer: everyAnswer },
      {
        onSuccess: () => {
          justAdded.current = true;
          setContent("");
          setEveryAnswer(false);
          toast({ id: "settings-memory", status: "success", title: t("settings.memory.added") });
        },
        onError: (error) => {
          const said = refusal(error, t);
          if (said !== null) setRefused(said);
          // Not repeated for the student: an add whose answer was lost may have been stored, and a
          // second would store it twice. The words stay in the field to send again.
          else
            toast(
              failureToast(error, intl, t("settings.memory.add.failed"), null, "settings-memory"),
            );
        },
      },
    );
  };

  return (
    <form className="eulen-settings-form" onSubmit={submit} noValidate>
      <Textarea
        label={t("settings.memory.add.label")}
        description={t("settings.memory.add.description")}
        value={content}
        onValueChange={(value) => {
          setContent(value);
          setRefused(null);
        }}
        maxLength={MAX_FACT_LENGTH}
        rows={2}
        autoResize
        dir="auto"
        {...(refused === null ? {} : { error: refused })}
      />
      <Switch
        label={t("settings.memory.everyAnswer.label")}
        description={t("settings.memory.everyAnswer.description")}
        checked={everyAnswer}
        onCheckedChange={setEveryAnswer}
      />
      <div className="eulen-settings-actions">
        <Button
          type="submit"
          variant="primary"
          disabled={text === ""}
          loading={add.isPending}
          loadingLabel={t("settings.memory.add.pending")}
        >
          {t("settings.memory.add.action")}
        </Button>
      </div>
    </form>
  );
}

/** What a fact depends on, and whether every answer uses it, as a line under its words. */
function Context({ memory }: { memory: Memory }) {
  const intl = useIntl();
  const t = useT();
  const said: ReactNode[] = [];
  const university = memory.university === null ? null : named(memory.university);
  const major = memory.major === null ? null : named(memory.major);
  const ids = memory.applies_now
    ? ({
        both: "settings.memory.meta.both",
        university: "settings.memory.meta.university",
        major: "settings.memory.meta.major",
      } as const)
    : ({
        both: "settings.memory.meta.from.both",
        university: "settings.memory.meta.from.university",
        major: "settings.memory.meta.from.major",
      } as const);
  const where = () => {
    if (university !== null && major !== null) {
      return intl.formatMessage({ id: ids.both }, { university, major });
    }
    if (university !== null) return intl.formatMessage({ id: ids.university }, { university });
    if (major !== null) return intl.formatMessage({ id: ids.major }, { major });
    return null;
  };
  const place = memory.depends_on === "general" ? null : where();
  if (place !== null) said.push(place);
  if (memory.applies_to_every_answer) said.push(t("settings.memory.meta.everyAnswer"));
  if (said.length === 0) return null;
  return (
    <p className="eulen-memory-context">
      {said.map((each, index) => (
        // The lines are fixed in number and order for a fact: their place is their identity.
        // oxlint-disable-next-line react/no-array-index-key
        <span key={index}>{each}</span>
      ))}
    </p>
  );
}

/**
 * Where a fact may apply, among the university and major the profile names now (§11.7): each is offered
 * only when the profile has it, since a fact tied to nothing named would be refused.
 */
function anchorsFor(me: Me): MemoryAnchor[] {
  const anchors: MemoryAnchor[] = ["general"];
  if (me.university !== null) anchors.push("university");
  if (me.major !== null) anchors.push("major");
  if (me.university !== null && me.major !== null) anchors.push("university_and_major");
  return anchors;
}

/** Correcting a fact in place: its words, where it applies, and whether every answer uses it. */
function EditMemory({ memory, me, onDone }: { memory: Memory; me: Me; onDone: () => void }) {
  const t = useT();
  const intl = useIntl();
  const edit = useEditMemory();
  const [content, setContent] = useState(memory.content);
  // A fact set aside belongs to a context the profile no longer names: nothing here is its place yet.
  const [anchor, setAnchor] = useState<MemoryAnchor | null>(
    memory.applies_now ? memory.depends_on : null,
  );
  const [everyAnswer, setEveryAnswer] = useState(memory.applies_to_every_answer);
  const [refused, setRefused] = useState<string | null>(null);
  const anchors = anchorsFor(me);

  const change: MemoryChange = {};
  const text = content.trim();
  if (text !== memory.content) change.content = text;
  if (anchor !== null && (anchor !== memory.depends_on || !memory.applies_now)) {
    change.depends_on = anchor;
  }
  if (everyAnswer !== memory.applies_to_every_answer) change.applies_to_every_answer = everyAnswer;
  const changed = Object.keys(change).length > 0;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!changed || text === "" || edit.isPending) return;
    setRefused(null);
    edit.mutate(
      { id: memory.id, change },
      {
        onSuccess: () => {
          toast({ id: "settings-memory", status: "success", title: t("settings.memory.saved") });
          onDone();
        },
        onError: (error) => {
          if (error instanceof ApiError && error.status === 404) {
            // Forgotten meanwhile, from another tab: the list, read again, no longer has it.
            toast(failureToast(error, intl, t("settings.memory.gone"), null, "settings-memory"));
            return;
          }
          const said = refusal(error, t);
          if (said !== null) setRefused(said);
          else {
            toast(
              failureToast(
                error,
                intl,
                t("settings.memory.save.failed"),
                () => save(event),
                "settings-memory",
              ),
            );
          }
        },
      },
    );
  };

  const university = me.university === null ? "" : named(me.university.name);
  const major = me.major === null ? "" : named(me.major.name);
  const options: Record<MemoryAnchor, ReactNode> = {
    general: t("settings.memory.applies.general"),
    university: intl.formatMessage({ id: "settings.memory.applies.university" }, { university }),
    major: intl.formatMessage({ id: "settings.memory.applies.major" }, { major }),
    university_and_major: intl.formatMessage(
      { id: "settings.memory.applies.both" },
      { university, major },
    ),
  };

  return (
    <form className="eulen-settings-form" onSubmit={save} noValidate>
      <Textarea
        label={t("settings.memory.edit.label")}
        value={content}
        onValueChange={(value) => {
          setContent(value);
          setRefused(null);
        }}
        maxLength={MAX_FACT_LENGTH}
        rows={2}
        autoResize
        dir="auto"
        // Opened by the student to change these words: they start there.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        {...(refused === null ? {} : { error: refused })}
      />
      {anchors.length > 1 ? (
        <RadioGroup
          legend={t("settings.memory.applies.legend")}
          value={anchor}
          onValueChange={(value) => {
            const found = anchors.find((each) => each === value);
            if (found !== undefined) setAnchor(found);
          }}
        >
          {anchors.map((each) => (
            <Radio key={each} value={each} label={options[each]} />
          ))}
        </RadioGroup>
      ) : null}
      <Switch
        label={t("settings.memory.everyAnswer.label")}
        description={t("settings.memory.everyAnswer.description")}
        checked={everyAnswer}
        onCheckedChange={setEveryAnswer}
      />
      <div className="eulen-settings-actions">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={!changed || text === ""}
          loading={edit.isPending}
          loadingLabel={t("settings.memory.save.pending")}
        >
          {t("settings.memory.save")}
        </Button>
        <Button variant="ghost" size="sm" onClick={onDone} disabled={edit.isPending}>
          {t("settings.memory.cancel")}
        </Button>
      </div>
    </form>
  );
}

/** One fact: its words, what it depends on, and what can be done with it. */
function MemoryItem({
  memory,
  me,
  onForget,
  register,
  focusLater,
}: {
  memory: Memory;
  me: Me;
  onForget: (memory: Memory) => Promise<void>;
  register: (id: string, button: HTMLButtonElement | null) => void;
  /** Hands focus to a fact's Edit button once the list draws it, wherever the fact now sits. */
  focusLater: (id: string) => void;
}) {
  const t = useT();
  const intl = useIntl();
  const edit = useEditMemory();
  const [editing, setEditing] = useState(false);
  const contentId = useId();

  if (editing) {
    return (
      <li className="eulen-memory-item">
        <EditMemory
          memory={memory}
          me={me}
          onDone={() => {
            setEditing(false);
            // Back to where the edit began; a fact brought back into use is drawn in the other list.
            focusLater(memory.id);
          }}
        />
      </li>
    );
  }

  const restore = () =>
    edit.mutate(
      { id: memory.id, change: { depends_on: "general" } },
      {
        onSuccess: () => {
          toast({ id: "settings-memory", status: "success", title: t("settings.memory.restored") });
          // It is drawn in the list of facts in use now: focus follows it there.
          focusLater(memory.id);
        },
        onError: (error) =>
          toast(
            failureToast(
              error,
              intl,
              t(
                error instanceof ApiError && error.status === 404
                  ? "settings.memory.gone"
                  : "settings.memory.save.failed",
              ),
              error instanceof ApiError && error.status !== 404 ? restore : null,
              "settings-memory",
            ),
          ),
      },
    );

  return (
    <li className="eulen-memory-item">
      <p className="eulen-memory-content" id={contentId} dir="auto">
        {memory.content}
      </p>
      <Context memory={memory} />
      <div className="eulen-settings-actions">
        {memory.applies_now ? null : (
          <Button
            variant="outline"
            size="sm"
            aria-describedby={contentId}
            loading={edit.isPending}
            loadingLabel={t("settings.memory.save.pending")}
            onClick={restore}
          >
            {t("settings.memory.restore")}
          </Button>
        )}
        <Button
          ref={(button) => register(memory.id, button)}
          variant="ghost"
          size="sm"
          aria-describedby={contentId}
          onClick={() => setEditing(true)}
        >
          {t("settings.memory.edit")}
        </Button>
        <ConfirmModal
          trigger={
            <Button variant="ghost" size="sm" aria-describedby={contentId}>
              {t("settings.memory.forget")}
            </Button>
          }
          title={t("settings.memory.forget.title")}
          description={t("settings.memory.forget.body")}
          confirmLabel={t("settings.memory.forget")}
          pendingLabel={t("settings.memory.forget.pending")}
          cancelLabel={t("settings.memory.keep")}
          onConfirm={() => onForget(memory)}
        />
      </div>
    </li>
  );
}

/**
 * What Eulen remembers (blueprint §6.6, 23-settings-account.md §4.7): every fact it holds, in its own
 * words, each correctable and forgettable; those set aside by a change of university or major listed
 * apart, with the way to bring them back (§5.10); and a fact the student writes, refused honestly at
 * the limit. Linked to as `/settings#memory`.
 */
export function MemorySection({ me }: { me: Me }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...MEMORY_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      <MemoryBlock me={me} />
    </IntlProvider>
  );
}

function MemoryBlock({ me }: { me: Me }) {
  const t = useT();
  const intl = useIntl();
  const memories = useMemories();
  const forget = useForgetMemory();
  // Each fact's Edit button, so focus has somewhere to go when the control it was on leaves the page.
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const register = (id: string, button: HTMLButtonElement | null) => {
    if (button === null) buttons.current.delete(id);
    else buttons.current.set(id, button);
  };
  // The fact whose Edit button takes focus once it is drawn: after a save, a restore or a forget, the
  // list is drawn again only when the cache tells it, which can be after the browser's next frame, and
  // a restored fact is drawn anew in the other list. So focus is handed over after the commit that
  // draws the button, never on a timer, and only while focus has nowhere to be (the control it was on
  // has left the page): a student who has moved on is not pulled back.
  const [focusTarget, focusLater] = useState<string | null>(null);
  // Checked again on every commit that can draw the button or take away the control focus was on:
  // the hand-over itself (a saved edit closes its form in the same commit) and each new answer.
  const drawn = memories.data;
  useLayoutEffect(() => {
    if (focusTarget === null || drawn === undefined) return;
    const button = buttons.current.get(focusTarget);
    const active = document.activeElement;
    if (button?.isConnected === true && (active === null || active === document.body)) {
      button.focus();
      focusLater(null);
    }
  }, [focusTarget, drawn]);
  // The student's next key or press is their own move: a hand-over still waiting is dropped.
  useEffect(() => {
    if (focusTarget === null) return undefined;
    const drop = () => focusLater(null);
    document.addEventListener("pointerdown", drop, true);
    document.addEventListener("keydown", drop, true);
    return () => {
      document.removeEventListener("pointerdown", drop, true);
      document.removeEventListener("keydown", drop, true);
    };
  }, [focusTarget]);

  const page = memories.data;
  let body: ReactNode;
  if (page === undefined && memories.isError) {
    const error = memories.error;
    body = (
      <div className="eulen-settings-form">
        <div className="eulen-settings-actions">
          <p className="eulen-settings-said" role="alert">
            {t("settings.memory.loadFailed")}
          </p>
          <Button variant="outline" size="sm" onClick={() => void memories.refetch()}>
            {t("settings.tryAgain")}
          </Button>
        </div>
        {error instanceof ApiError && error.correlationId !== null ? (
          <ReferenceId id={error.correlationId} />
        ) : null}
      </div>
    );
  } else if (page === undefined) {
    body = <Placeholder variant="lines" count={4} />;
  } else {
    const inUse = page.memories.filter((each) => each.applies_now);
    const setAside = page.memories.filter((each) => !each.applies_now);
    const order = [...inUse, ...setAside];

    const onForget = async (memory: Memory) => {
      try {
        await forget.mutateAsync(memory.id);
      } catch (error) {
        toast(
          failureToast(error, intl, t("settings.memory.forget.failed"), null, "settings-memory"),
        );
        throw error;
      }
      toast({ id: "settings-memory", status: "success", title: t("settings.memory.forgotten") });
      // The fact's controls are gone: focus moves to the next fact, or the one before, so the
      // keyboard keeps its place in the list.
      const index = order.findIndex((each) => each.id === memory.id);
      const next = order[index + 1] ?? order[index - 1];
      if (next !== undefined) focusLater(next.id);
    };

    const list = (facts: Memory[]) => (
      <ul className="eulen-memory-list">
        {facts.map((memory) => (
          <MemoryItem
            key={memory.id}
            memory={memory}
            me={me}
            onForget={onForget}
            register={register}
            focusLater={focusLater}
          />
        ))}
      </ul>
    );

    body = (
      <>
        <AddMemory full={page.memories.length >= page.limit} limit={page.limit} />
        {page.memories.length === 0 ? (
          <p className="eulen-settings-said">{t("settings.memory.empty")}</p>
        ) : null}
        {inUse.length === 0 ? null : list(inUse)}
        {setAside.length === 0 ? null : (
          <div className="eulen-memory-group">
            {/* Under Memory's own heading, which is the chapter's third level. */}
            <h4 className="eulen-memory-group-title">{t("settings.memory.setAside.title")}</h4>
            <p className="eulen-settings-said">{t("settings.memory.setAside.description")}</p>
            {list(setAside)}
          </div>
        )}
      </>
    );
  }

  return (
    <SettingsBlock
      title={t("settings.memory.title")}
      note={t("settings.memory.description")}
      anchor="memory"
      ready={page !== undefined || memories.isError}
    >
      {body}
    </SettingsBlock>
  );
}
