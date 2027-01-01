import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { ArrowLeft, Plus } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Input } from "../../components/input";
import { NumberField } from "../../components/number-field";
import { Placeholder } from "../../components/placeholder";
import { Radio, RadioGroup } from "../../components/radio";
import { SearchField } from "../../components/search-field";
import { RetractedBadge } from "../../components/source/Retracted";
import { Spinner } from "../../components/spinner/Spinner";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../components/tabs";
import { Textarea } from "../../components/textarea";
import { toast } from "../../components/toast/toast";
import { ApiError, readFailure, useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { cue } from "../../lib/sound/sound";
import { StateMessage } from "../../components/state-message";
import { useCapabilities } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { courseLabel, languageOf } from "../courses/api";
import { useCourse } from "../courses/queries";
import { usesCourses } from "../preferences/profile";
import { useMe } from "../preferences/usePreferences";
import { fetchItem, isReading, type LibraryItem } from "../library/api";
import { useLibraryItems } from "../library/queries";
import { fetchDocument } from "../writer/api";
import {
  type CardSet,
  createSet,
  type GenerateRequest,
  MAX_CARD_TEXT,
  MAX_GENERATED_CARDS,
  MAX_TITLE,
  MAX_WRITTEN_CARDS,
  type SetKind,
  type WrittenCard,
} from "./api";
import { CardsI18n } from "./CardsI18n";
import { type Refusal, refusalOf } from "./failures";
import { focusFirstInvalid } from "./invalid";
import type { MessageId } from "./messages";
import { type Making, type Settled, useMakingList, useMakings } from "./making";
import { refreshCards } from "./queries";
import { RefusalNote } from "./RefusalNote";
import type { NewSetSearch } from "./search";
import { useT } from "./words";
import "./cards.css";

/** How many cards a set is made with unless the student says otherwise (`GenerateCardsRequest.count`). */
const DEFAULT_COUNT = 10;
/** How long typing in the Library search rests before it is asked for. */
const SEARCH_PAUSE_MS = 250;

/** Where a set is made from, as the student knows it. */
type Source =
  | { kind: "library_item"; id: string; title: string; pages: number | null; retracted: boolean }
  | { kind: "document"; id: string; title: string }
  | { kind: "message"; id: string };

/** The title an item is shown by. */
function itemTitle(item: Pick<LibraryItem, "title">, untitled: string): string {
  return item.title.trim() === "" ? untitled : item.title;
}

/**
 * Choosing a Library item (§4.3): a search field and the matching items, one chosen. Files the backend
 * is still reading, or could not read, have no text to make cards from yet, so they are not offered.
 */
function LibraryPicker({
  chosen,
  onChoose,
  error,
}: {
  chosen: Source | null;
  onChoose: (source: Source) => void;
  error: string | null;
}) {
  const t = useT();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const items = useLibraryItems({ q, kind: null, tag: null, course: null });
  const untitled = t("cards.make.source.untitled");
  const usable = (items.data?.pages[0]?.body ?? []).filter(
    (item) => !isReading(item) && item.ingest_status !== "failed",
  );

  let results;
  if (readFailure(items) !== null) {
    results = (
      <div className="eulen-cards-error" role="alert">
        <p>{t("cards.make.source.failed")}</p>
        <div className="eulen-cards-actions">
          <Button variant="outline" size="sm" onClick={() => void items.refetch()}>
            {t("cards.tryAgain")}
          </Button>
        </div>
      </div>
    );
  } else if (items.data === undefined) {
    results = <Placeholder variant="lines" count={3} />;
  } else if (usable.length === 0) {
    results = (
      <output className="eulen-cards-muted">
        {t(q === "" ? "cards.make.source.empty" : "cards.make.source.none")}
      </output>
    );
  } else {
    results = (
      <RadioGroup
        legend={t("cards.make.source.choose")}
        value={chosen?.kind === "library_item" ? chosen.id : null}
        onValueChange={(id) => {
          const item = usable.find((each) => each.id === id);
          if (item !== undefined) {
            onChoose({
              kind: "library_item",
              id: item.id,
              title: itemTitle(item, untitled),
              pages: item.page_count,
              retracted: item.source_retracted,
            });
          }
        }}
        className="eulen-cards-picker-results"
        {...(error === null ? {} : { error })}
      >
        {usable.map((item) => (
          <Radio
            key={item.id}
            value={item.id}
            label={<bdi>{itemTitle(item, untitled)}</bdi>}
            {...(item.source_retracted ? { description: t("source.retracted") } : {})}
          />
        ))}
      </RadioGroup>
    );
  }

  return (
    <div className="eulen-cards-picker">
      <SearchField
        label={t("cards.make.source.search")}
        value={text}
        onValueChange={setText}
        maxLength={200}
      />
      {results}
      {error !== null && usable.length === 0 ? (
        <p className="eulen-cards-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A source the link chose: named, with Change; a Library item's title read through the Library. */
function ChosenSource({ source, onChange }: { source: Source; onChange: () => void }) {
  const t = useT();
  return (
    <p className="eulen-cards-source">
      <span className="eulen-cards-source-name" dir="auto">
        {source.kind === "message" ? t("cards.make.source.answer") : source.title}
      </span>
      {source.kind === "library_item" && source.retracted ? <RetractedBadge /> : null}
      <Button variant="ghost" size="sm" onClick={onChange}>
        {t("cards.make.source.change")}
      </Button>
    </p>
  );
}

/** A Library item or a document named by the address: read, then shown as the chosen source. */
function LinkedSource({
  from,
  id,
  onRead,
  onChange,
}: {
  from: "library_item" | "document";
  id: string;
  onRead: (source: Source) => void;
  onChange: () => void;
}) {
  const t = useT();
  const client = useApiClient();
  const item = useQuery({
    queryKey: ["cards", "source", from, id],
    queryFn: async ({ signal }) => {
      if (from === "document") {
        return {
          title: (await fetchDocument(client, id, signal)).title,
          pages: null,
          retracted: false,
        };
      }
      const { title, page_count, source_retracted } = await fetchItem(client, id, signal);
      return { title, pages: page_count, retracted: source_retracted };
    },
  });
  const untitled = t("cards.make.source.untitled");
  const data = item.data;
  useEffect(() => {
    if (data === undefined) return;
    const title = itemTitle(data, untitled);
    onRead(
      from === "document"
        ? { kind: "document", id, title }
        : { kind: "library_item", id, title, pages: data.pages, retracted: data.retracted },
    );
  }, [data, from, id, untitled, onRead]);
  // Gone, or never this student's: choose from the Library instead.
  const gone = item.error instanceof ApiError && item.error.code === "not_found";
  useEffect(() => {
    if (gone) onChange();
  }, [gone, onChange]);

  if (data !== undefined) return null;
  if (!item.isError) {
    return (
      <output className="eulen-cards-status">
        <Spinner />
        {t("cards.make.source.loadingItem")}
      </output>
    );
  }
  return (
    <div className="eulen-cards-error" role="alert">
      <p>{t("cards.make.source.itemFailed")}</p>
      <div className="eulen-cards-actions">
        <Button variant="outline" size="sm" onClick={() => void item.refetch()}>
          {t("cards.tryAgain")}
        </Button>
        <Button variant="ghost" size="sm" onClick={onChange}>
          {t("cards.make.source.change")}
        </Button>
      </div>
    </div>
  );
}

/** Which pages to make a set from: the whole file, or a first and a last page, as typed so far. */
interface PageChoice {
  some: boolean;
  from: number | null;
  to: number | null;
}

const WHOLE_FILE: PageChoice = { some: false, from: null, to: null };

/** What is wrong with the pages chosen, or null: both ends, in order. */
function pagesProblem({ some, from, to }: PageChoice): MessageId | null {
  if (!some) return null;
  if (from === null || to === null) return "cards.make.pages.need";
  return from > to ? "cards.make.pages.order" : null;
}

/**
 * The whole file, or only some of its pages (§4.3): offered for a file whose pages Eulen counted, since
 * a file without pages has none to choose; and wherever a link named the pages.
 */
function PageRange({
  pages,
  choice,
  onChange,
  problem,
}: {
  /** How many pages the file has; null where they were not counted. */
  pages: number | null;
  choice: PageChoice;
  onChange: (choice: PageChoice) => void;
  problem: string | null;
}) {
  const t = useT();
  // The error belongs to the end that needs the student: the first page while it is missing.
  const onFirst = choice.from === null;
  return (
    <div className="eulen-cards-section">
      <RadioGroup
        legend={t("cards.make.pages")}
        value={choice.some ? "some" : "all"}
        onValueChange={(value) => onChange({ ...choice, some: value === "some" })}
      >
        <Radio value="all" label={t("cards.make.pages.all")} />
        <Radio
          value="some"
          label={t("cards.make.pages.some")}
          {...(pages === null
            ? {}
            : { description: t("cards.make.pages.count", { count: pages }) })}
        />
      </RadioGroup>
      {choice.some ? (
        <div className="eulen-cards-pages">
          <NumberField
            label={t("cards.make.pages.from")}
            value={choice.from}
            onValueChange={(from) => onChange({ ...choice, from })}
            min={1}
            {...(pages === null ? {} : { max: pages })}
            {...(problem !== null && onFirst ? { error: problem } : {})}
          />
          <NumberField
            label={t("cards.make.pages.to")}
            value={choice.to}
            onValueChange={(to) => onChange({ ...choice, to })}
            min={1}
            {...(pages === null ? {} : { max: pages })}
            {...(problem !== null && !onFirst ? { error: problem } : {})}
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * From the student's material (§4.3): a source and which of its pages, a kind, how many, an optional
 * title; Make set.
 */
function MaterialForm({ search }: { search: NewSetSearch }) {
  const t = useT();
  const intl = useIntl();
  const router = useRouter();
  const makings = useMakings();
  const list = useMakingList(makings);
  const sourceId = useId();

  // The source a link chose (an answer, or a Library item once it is read), shown named with Change;
  // otherwise the one picked from the Library, which stays in its list.
  const [linked, setLinked] = useState<Source | null>(
    search.from === "message" && search.id !== undefined
      ? { kind: "message", id: search.id }
      : null,
  );
  const [picked, setPicked] = useState<Source | null>(null);
  const source = linked ?? picked;
  // A Library item or a document named by the address, until it is read or the student changes it.
  const [unread, setUnread] = useState<{ from: "library_item" | "document"; id: string } | null>(
    search.from !== undefined && search.from !== "message" && search.id !== undefined
      ? { from: search.from, id: search.id }
      : null,
  );
  const [kind, setKind] = useState<SetKind>(search.kind ?? "flashcards");
  const [count, setCount] = useState<number | null>(DEFAULT_COUNT);
  const [title, setTitle] = useState(search.title?.slice(0, MAX_TITLE) ?? "");
  const [range, setRange] = useState<PageChoice>(
    search.page_from === undefined || search.page_to === undefined
      ? WHOLE_FILE
      : { some: true, from: search.page_from, to: search.page_to },
  );
  const [pagesWrong, setPagesWrong] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [noSource, setNoSource] = useState(false);
  const [localId, setLocalId] = useState<string | null>(null);

  // Whether the student is still on this page when the set is ready: it then opens here, and is
  // announced with a toast anywhere else (§4.3).
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  // Only a file whose pages were counted has pages to choose, and never one past its end (an address
  // can name one). Pages a link named stay chosen without a count: the whole file is not what was asked.
  const pages = source?.kind === "library_item" ? source.pages : null;
  const named = linked?.kind === "library_item" && search.page_from !== undefined;
  const ranged = pages === null ? named : pages > 1;
  const last = pages ?? Infinity;
  const chosenPages: PageChoice =
    ranged && range.some
      ? {
          some: true,
          from: range.from === null ? null : Math.min(range.from, last),
          to: range.to === null ? null : Math.min(range.to, last),
        }
      : WHOLE_FILE;
  const problem = pagesProblem(chosenPages);

  const making: Making | undefined = list.find((each) => each.localId === localId);
  const busy = making?.status === "making";

  const settled = (id: () => string): Settled => ({
    onReady: (set: CardSet) => {
      makings.dismiss(id());
      cue("ready");
      if (here.current) {
        void router.navigate({ to: "/cards/$setId", params: { setId: set.id } });
        return;
      }
      toast({
        id: `cards-ready-${set.id}`,
        status: "success",
        title: t("cards.make.ready", { title: isolate(set.title) }),
        sound: "silent",
        action: {
          label: t("cards.make.open"),
          onAction: () => void router.navigate({ to: "/cards/$setId", params: { setId: set.id } }),
        },
      });
    },
    onFailed: (failure: unknown) => {
      cue("error");
      if (here.current) return;
      makings.dismiss(id());
      const refusal = refusalOf(failure, intl);
      toast({
        status: "failure",
        title: t("cards.make.failed"),
        description: refusal.message,
        ...(refusal.language === null ? {} : { descriptionLanguage: refusal.language }),
        ...(refusal.reference === null ? {} : { referenceId: refusal.reference }),
        ...(refusal.plan
          ? {
              action: {
                label: t("cards.make.plan"),
                onAction: () => void router.navigate({ to: "/plan" }),
              },
            }
          : {}),
      });
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (source === null) {
      setNoSource(true);
      return;
    }
    setPagesWrong(problem !== null);
    if (problem !== null) {
      focusFirstInvalid(formRef.current);
      return;
    }
    if (localId !== null) makings.dismiss(localId);
    const request: GenerateRequest = {
      source: source.kind,
      source_id: source.id,
      kind,
      count: count ?? DEFAULT_COUNT,
      ...(chosenPages.from === null || chosenPages.to === null
        ? {}
        : { page_from: chosenPages.from, page_to: chosenPages.to }),
      ...(title.trim() === "" ? {} : { title: title.trim() }),
      ...(search.course === undefined ? {} : { course_id: search.course }),
    };
    const label = source.kind === "message" ? t("cards.make.answerSource") : source.title;
    const made = { id: "" };
    made.id = makings.make(
      request,
      label,
      settled(() => made.id),
    );
    setLocalId(made.id);
  };

  const failure = making?.status === "failed" ? refusalOf(making.failure, intl) : null;

  let sourcePart;
  if (linked !== null) {
    sourcePart = (
      <ChosenSource
        source={linked}
        onChange={() => {
          setLinked(null);
          setUnread(null);
          setRange(WHOLE_FILE);
        }}
      />
    );
  } else if (unread !== null) {
    sourcePart = <LinkedSource {...unread} onRead={setLinked} onChange={() => setUnread(null)} />;
  } else {
    sourcePart = (
      <LibraryPicker
        chosen={picked}
        onChoose={(chosen) => {
          setPicked(chosen);
          // Pages are the file's: another file starts whole.
          setRange(WHOLE_FILE);
          setNoSource(false);
        }}
        error={noSource ? t("cards.make.noSource") : null}
      />
    );
  }

  return (
    <form ref={formRef} className="eulen-cards-form" onSubmit={submit} noValidate>
      <section className="eulen-cards-section" aria-labelledby={sourceId}>
        <h3 className="eulen-cards-label" id={sourceId}>
          {t("cards.make.source")}
        </h3>
        {sourcePart}
      </section>
      {ranged ? (
        <PageRange
          pages={pages}
          choice={{ ...chosenPages, some: range.some }}
          onChange={(choice) => {
            setPagesWrong(false);
            setRange(choice);
          }}
          problem={pagesWrong && problem !== null ? t(problem) : null}
        />
      ) : null}
      <RadioGroup
        legend={t("cards.make.kind")}
        value={kind}
        onValueChange={(value) => {
          if (value === "flashcards" || value === "quiz" || value === "terms") setKind(value);
        }}
      >
        <Radio
          value="flashcards"
          label={t("cards.kind.flashcards")}
          description={t("cards.make.kind.flashcards.help")}
        />
        <Radio
          value="quiz"
          label={t("cards.kind.quiz")}
          description={t("cards.make.kind.quiz.help")}
        />
        <Radio
          value="terms"
          label={t("cards.kind.terms")}
          description={t("cards.make.kind.terms.help")}
        />
      </RadioGroup>
      <NumberField
        label={t("cards.make.count")}
        value={count}
        onValueChange={setCount}
        min={1}
        max={MAX_GENERATED_CARDS}
      />
      <Input
        label={t("cards.make.titleLabel")}
        description={t("cards.make.titleHelp")}
        value={title}
        onValueChange={setTitle}
        maxLength={MAX_TITLE}
      />
      <Button type="submit" variant="primary" loading={busy} loadingLabel={t("cards.make.making")}>
        {t("cards.make.submit")}
      </Button>
      <output className="eulen-cards-status">
        {busy && making !== undefined
          ? t("cards.make.status", {
              count: making.request.count,
              source: isolate(making.sourceLabel),
            })
          : null}
      </output>
      {failure === null || localId === null ? null : (
        <RefusalNote
          title={t("cards.make.failed")}
          refusal={failure}
          onRetry={() =>
            makings.retry(
              localId,
              settled(() => localId),
            )
          }
        />
      )}
    </form>
  );
}

interface Row {
  key: string;
  prompt: string;
  answer: string;
}

const emptyRow = (): Row => ({ key: crypto.randomUUID(), prompt: "", answer: "" });

/** Problems found on Save: the title's, each half-filled row's, and having no card at all. */
interface Problems {
  title: string | null;
  rows: ReadonlyMap<string, { prompt: boolean; answer: boolean; message: string }>;
  none: string | null;
}

const NO_PROBLEMS: Problems = { title: null, rows: new Map(), none: null };

/**
 * Writing a set by hand (§4.3, F12): a title and rows of question and answer; Save set opens it. Started
 * from "Write three things you remember" (46-courses.md §7), it opens with three rows and says so.
 */
function WriteForm({ course, remember }: { course: string | null; remember: boolean }) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState("");
  const [rows, setRows] = useState<Row[]>(() =>
    remember ? [emptyRow(), emptyRow(), emptyRow()] : [emptyRow()],
  );
  const [problems, setProblems] = useState<Problems>(NO_PROBLEMS);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Refusal | null>(null);
  // One key per submission: the same words saved again after a failure can never make a second set;
  // any change makes it a new submission.
  const key = useRef<string | null>(null);
  const edited = () => {
    key.current = null;
  };

  const setRow = (rowKey: string, change: Partial<Row>) => {
    edited();
    setRows((all) => all.map((row) => (row.key === rowKey ? { ...row, ...change } : row)));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setFailure(null);
    const rowProblems = new Map<string, { prompt: boolean; answer: boolean; message: string }>();
    const cards: WrittenCard[] = [];
    rows.forEach((row, index) => {
      const prompt = row.prompt.trim();
      const answer = row.answer.trim();
      // A row left entirely empty is ignored; a half-filled one says what is missing.
      if (prompt === "" && answer === "") return;
      if (prompt === "" || answer === "") {
        rowProblems.set(row.key, {
          prompt: prompt === "",
          answer: answer === "",
          message: t("cards.write.needBoth", { n: index + 1 }),
        });
        return;
      }
      cards.push({ kind: "flashcard", prompt, answer });
    });
    const checked: Problems = {
      title: title.trim() === "" ? t("cards.write.needTitle") : null,
      rows: rowProblems,
      none: cards.length === 0 && rowProblems.size === 0 ? t("cards.write.needOne") : null,
    };
    setProblems(checked);
    if (checked.title !== null || checked.rows.size > 0 || checked.none !== null) {
      focusFirstInvalid(formRef.current);
      return;
    }
    key.current ??= crypto.randomUUID();
    setSaving(true);
    createSet(
      client,
      {
        title: title.trim(),
        kind: "flashcards",
        cards,
        ...(course === null ? {} : { course_id: course }),
      },
      key.current,
    )
      .then((set) => {
        void refreshCards(queryClient);
        cue("success", { emphasis: "subtle" });
        void router.navigate({ to: "/cards/$setId", params: { setId: set.id } });
      })
      .catch((error: unknown) => {
        cue("error");
        setFailure(refusalOf(error, intl));
        setSaving(false);
      });
  };

  return (
    <form ref={formRef} className="eulen-cards-form" onSubmit={submit} noValidate>
      {remember ? <p className="eulen-cards-lead">{t("cards.write.remember")}</p> : null}
      <Input
        label={t("cards.write.title")}
        value={title}
        onValueChange={(value) => {
          edited();
          setTitle(value);
        }}
        maxLength={MAX_TITLE}
        required
        {...(problems.title === null ? {} : { error: problems.title })}
      />
      {rows.map((row, index) => {
        const problem = problems.rows.get(row.key);
        const n = index + 1;
        return (
          <fieldset key={row.key} className="eulen-cards-write-row">
            <legend className="eulen-cards-label">{t("cards.write.card", { n })}</legend>
            <Textarea
              label={t("cards.write.question")}
              value={row.prompt}
              onValueChange={(prompt) => setRow(row.key, { prompt })}
              maxLength={MAX_CARD_TEXT}
              rows={2}
              autoResize
              {...(problem?.prompt === true ? { error: problem.message } : {})}
            />
            <Textarea
              label={t("cards.write.answer")}
              value={row.answer}
              onValueChange={(answer) => setRow(row.key, { answer })}
              maxLength={MAX_CARD_TEXT}
              rows={2}
              autoResize
              {...(problem !== undefined && !problem.prompt && problem.answer
                ? { error: problem.message }
                : {})}
            />
            {rows.length > 1 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  edited();
                  setRows((all) => all.filter((each) => each.key !== row.key));
                }}
              >
                {t("cards.write.remove", { n })}
              </Button>
            ) : null}
          </fieldset>
        );
      })}
      {rows.length < MAX_WRITTEN_CARDS ? (
        <Button
          variant="outline"
          leadingIcon={<Plus strokeWidth={2} />}
          onClick={() => {
            edited();
            setRows((all) => [...all, emptyRow()]);
          }}
        >
          {t("cards.write.add")}
        </Button>
      ) : (
        <p className="eulen-cards-muted">{t("cards.write.tooMany", { max: MAX_WRITTEN_CARDS })}</p>
      )}
      {problems.none === null ? null : (
        <p className="eulen-cards-error" role="alert">
          {problems.none}
        </p>
      )}
      <Button
        type="submit"
        variant="primary"
        loading={saving}
        loadingLabel={t("cards.write.saving")}
      >
        {t("cards.write.save")}
      </Button>
      {failure === null ? null : <RefusalNote title={t("cards.write.failed")} refusal={failure} />}
    </form>
  );
}

/**
 * Making a set from material is one model call, which not every plan includes (`card_generation`, the
 * backend's own rule for refusing it). Said before the student fills anything in, never discovered as a
 * refusal: writing their own is offered first instead (29-flashcards.md §4.3).
 */
function NotOnPlan() {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <StateMessage
      tone="empty"
      headingLevel={3}
      title={t("cards.make.notOnPlan.title")}
      description={t("cards.make.notOnPlan.body")}
      action={
        <ButtonLink href="/plans" render={renderLink} variant="outline">
          {t("cards.make.notOnPlan.plans")}
        </ButtonLink>
      }
    />
  );
}

function NewSet({ search }: { search: NewSetSearch }) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const generation = useCapabilities().data?.capabilities.card_generation;
  const remember = search.start === "remember";
  // A set is filed under a course only by someone Courses are for (46-courses.md §3).
  const courseId = usesCourses(useMe().data) ? (search.course ?? null) : null;
  const course = useCourse(courseId);
  const [chosen, setChosen] = useState<string | null>(null);
  const tab = chosen ?? (generation === false || remember ? "write" : "material");
  return (
    <div className="eulen-settings-page eulen-cards-page">
      <div className="eulen-cards-column">
        <ButtonLink
          href={courseId === null ? "/cards" : `/courses/${courseId}`}
          render={renderLink}
          variant="ghost"
          size="sm"
          leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
          className="eulen-cards-back"
        >
          {courseId === null ? t("cards.set.back") : t("cards.make.backCourse")}
        </ButtonLink>
        <h2 className="eulen-cards-title">{t("cards.make.title")}</h2>
        {courseId === null ? null : (
          <p className="eulen-cards-lead" dir="auto">
            {course.data === undefined
              ? t("cards.make.course.loading")
              : t("cards.make.course", {
                  course: isolate(courseLabel(languageOf(intl), course.data)),
                })}
          </p>
        )}
        <Tabs value={tab} onValueChange={(value) => setChosen(value)}>
          <TabsList aria-label={t("cards.make.tabs.label")}>
            <TabsTab value="material">{t("cards.make.tab.material")}</TabsTab>
            <TabsTab value="write">{t("cards.make.tab.write")}</TabsTab>
          </TabsList>
          {/* Both kept while the other is shown: a set being made, and words being written, stay. */}
          <TabsPanel value="material" keepMounted>
            {generation === false ? <NotOnPlan /> : <MaterialForm search={search} />}
          </TabsPanel>
          <TabsPanel value="write" keepMounted>
            <WriteForm course={courseId} remember={remember} />
          </TabsPanel>
        </Tabs>
      </div>
    </div>
  );
}

/** `/cards/new` (29-flashcards.md §4.3): making a set from the student's material, or writing one. */
export function NewSetScreen({ search }: { search: NewSetSearch }) {
  return (
    <CardsI18n>
      <NewSet search={search} />
    </CardsI18n>
  );
}
