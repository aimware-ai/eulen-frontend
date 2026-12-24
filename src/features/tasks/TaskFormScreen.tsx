import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { type FormEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Checkbox, CheckboxGroup } from "../../components/checkbox";
import { DatePicker, type Weekday } from "../../components/date-picker";
import { firstDayOfWeek } from "../../components/date-picker/calendar-date";
import { Input } from "../../components/input";
import { Placeholder } from "../../components/placeholder";
import { Radio, RadioGroup } from "../../components/radio";
import { Select } from "../../components/select";
import { StateMessage } from "../../components/state-message";
import { Textarea } from "../../components/textarea";
import { TimePicker } from "../../components/time-picker";
import { toast } from "../../components/toast/toast";
import { ApiError, readFailure, useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { surfaceAccess, useCapabilities } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { useThreadDetail } from "../conversation";
import { courseLabel, languageOf } from "../courses/api";
import { useCourse } from "../courses/queries";
import { usesCourses } from "../preferences/profile";
import { deviceTimeZone, useMe } from "../preferences/usePreferences";
import { useSkillLibrary } from "../skills";
import {
  createTask,
  isEnded,
  isStanding,
  LEADS,
  leadOf,
  type PreparationLead,
  type Task,
  TASK_KINDS,
  type TaskDefinition,
  type TaskKind,
  isTaskKind,
  updateTask,
} from "./api";
import type { MessageId } from "./messages";
import { refreshTask, useTask, useTaskCapabilities } from "./queries";
import {
  dayName,
  definitionOf,
  MODES,
  nowIn,
  preparationRuns,
  type Repeat,
  type When,
  WEEKDAYS,
  weekdayOf,
  whenOf,
} from "./schedule";
import { KindIcon, PlanFailed } from "./TasksScreen";
import { TasksI18n } from "./TasksI18n";
import { refusalOf, type RefusalField } from "./words";
import "./tasks.css";

/** What `/tasks/new` may be opened with (30-council-and-tasks.md §3). */
export interface NewTaskSearch {
  /** The kind to start with: `type`, since `kind` is the Library's filter in the shared search. */
  type?: TaskKind;
  thread?: string;
  /** The course to prepare for (46-courses.md): the kind is then preparation, and fixed. */
  course?: string;
  /** The course's saved exam, which the preparation starts from: its day, and its time if known. */
  date?: string;
  time?: string;
}

const DEFAULT_TIME = "09:00";

/** The longest instruction the backend takes (`MAX_REQUEST_CHARACTERS`). */
const INSTRUCTION_LIMIT = 12_000;

function defaultRepeat(): Repeat {
  return { frequency: "daily", days: [], time: DEFAULT_TIME };
}

type Exam = Pick<NewTaskSearch, "date" | "time">;

/** Where each kind starts (§6.1): watching every day, preparing ahead of a date, researching now. */
function defaultWhen(kind: TaskKind, editing: boolean, exam: Exam = {}): When {
  switch (kind) {
    case "recurring_monitoring":
      return { mode: "repeat", repeat: defaultRepeat() };
    case "deadline_prep":
      return {
        mode: "deadline",
        date: exam.date ?? "",
        time: exam.time ?? DEFAULT_TIME,
        lead: "one_week",
        repeat: null,
      };
    default:
      return editing ? { mode: "at", date: "", time: DEFAULT_TIME } : { mode: "now" };
  }
}

/** Set up a task (`/tasks/new`, §6.3). */
export function NewTaskScreen({ search }: { search: NewTaskSearch }) {
  return (
    <TasksI18n>
      <NewTask search={search} />
    </TasksI18n>
  );
}

/** Change a standing task (`/tasks/$taskId/edit`, §6.3). */
export function EditTaskScreen({ taskId }: { taskId: string }) {
  return (
    <TasksI18n>
      <EditTask taskId={taskId} />
    </TasksI18n>
  );
}

function Frame({ back, children }: { back: { href: string; label: string }; children: ReactNode }) {
  const renderLink = useRouterAnchor();
  return (
    <div className="eulen-settings-page eulen-tasks-page">
      <div className="eulen-tasks-column">
        <ButtonLink
          href={back.href}
          render={renderLink}
          variant="ghost"
          size="sm"
          leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
          className="eulen-tasks-back"
        >
          {back.label}
        </ButtonLink>
        {children}
      </div>
    </div>
  );
}

function NewTask({ search }: { search: NewTaskSearch }) {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const renderLink = useRouterAnchor();
  const capabilities = useCapabilities();
  const access = surfaceAccess(capabilities.data, "agent_tasks");
  const back = { href: "/tasks", label: t("tasks.page.back") };
  if (capabilities.isError && access === undefined) {
    return (
      <Frame back={back}>
        <PlanFailed retry={() => void capabilities.refetch()} error={capabilities.error} />
      </Frame>
    );
  }
  if (capabilities.isPending) {
    return (
      <Frame back={back}>
        <Placeholder variant="block" />
      </Frame>
    );
  }
  if (access !== "entitled") {
    return (
      <Frame back={back}>
        <StateMessage
          tone="unavailable"
          title={t("tasks.notInPlan.title")}
          description={t(access === "dormant" ? "tasks.dormant" : "tasks.notInPlan.body")}
          headingLevel={2}
          action={
            <ButtonLink href="/plans" render={renderLink} variant="outline">
              {t("composerControls.seePlans")}
            </ButtonLink>
          }
        />
      </Frame>
    );
  }
  return (
    <Frame back={back}>
      <TaskForm
        task={null}
        initialKind={search.type ?? null}
        threadId={search.thread ?? null}
        courseId={search.course ?? null}
        exam={search}
      />
    </Frame>
  );
}

function EditTask({ taskId }: { taskId: string }) {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const renderLink = useRouterAnchor();
  const query = useTask(taskId);
  const back = { href: `/tasks/${encodeURIComponent(taskId)}`, label: t("tasks.page.back") };
  const task = query.data;
  const failure = readFailure(query);
  // A task the student ended is gone from their tasks, as a missing one is (§6.4).
  const ended = task !== undefined && isEnded(task.status);
  if (failure !== null || ended) {
    const missing = ended || (failure instanceof ApiError && failure.code === "not_found");
    return (
      <Frame back={back}>
        <StateMessage
          tone={missing ? "unavailable" : "failure"}
          title={t(missing ? "tasks.page.notFound.title" : "tasks.page.failed")}
          {...(missing
            ? { description: t(ended ? "tasks.page.ended.body" : "tasks.page.notFound.body") }
            : {})}
          reference={failure instanceof ApiError ? failure.correlationId : null}
          headingLevel={2}
          action={
            missing ? (
              <ButtonLink href="/tasks" render={renderLink} variant="outline">
                {t("tasks.page.notFound.back")}
              </ButtonLink>
            ) : (
              <Button variant="outline" onClick={() => void query.refetch()}>
                {t("tasks.tryAgain")}
              </Button>
            )
          }
        />
      </Frame>
    );
  }
  if (task === undefined) {
    return (
      <Frame back={back}>
        <Placeholder variant="block" />
      </Frame>
    );
  }
  if (!isStanding(task.status) || !isTaskKind(task.kind)) {
    return (
      <Frame back={back}>
        <StateMessage tone="unavailable" title={t("tasks.form.notEditable")} headingLevel={2} />
      </Frame>
    );
  }
  return (
    <Frame back={back}>
      <TaskForm
        task={task}
        initialKind={task.kind}
        threadId={task.thread_id}
        courseId={task.course_id}
      />
    </Frame>
  );
}

type Errors = Partial<Record<RefusalField | "days" | "date", string>>;

/** The form for both (K12): the kind and the conversation are fixed once a task exists. */
function TaskForm({
  task,
  initialKind,
  threadId,
  courseId,
  exam,
}: {
  task: Task | null;
  initialKind: TaskKind | null;
  threadId: string | null;
  /** The course a preparation prepares for: fixes the kind, and is named above the instruction. */
  courseId: string | null;
  exam?: Exam;
}) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const me = useMe().data;
  const limits = useTaskCapabilities();
  const library = useSkillLibrary().data;
  /** A task has no one to work through a conversation with, so the skills for that are not offered. */
  const categories = (library?.categories ?? []).filter((category) => !category.chat_only);
  const thread = useThreadDetail(threadId);
  const course = useCourse(courseId);
  const locale = languageOf(intl);
  const editing = task !== null;

  const timeZone = task?.timezone ?? me?.timezone ?? deviceTimeZone() ?? "UTC";
  const existing = task === null ? null : whenOf(task);
  const [kind, setKind] = useState<TaskKind>(initialKind ?? "recurring_monitoring");
  const [instruction, setInstruction] = useState(task?.instruction ?? "");
  const [url, setUrl] = useState(task?.monitoring_target_url ?? "");
  const [when, setWhen] = useState<When>(
    existing ?? defaultWhen(initialKind ?? "recurring_monitoring", editing, exam),
  );
  /** A task whose schedule the form cannot show keeps it until the student chooses another. */
  const [keepCustom, setKeepCustom] = useState(task !== null && existing === null);
  /** The skill chosen in each category; a category not touched yet keeps the task's own. */
  const [skills, setSkills] = useState<Record<string, string | null>>({});
  const chosenIn = (category: { id: string; skills: readonly { id: string }[] }) => {
    const chosen = skills[category.id];
    if (chosen !== undefined) return chosen;
    return category.skills.find((skill) => task?.skills.includes(skill.id))?.id ?? null;
  };
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  // One key per request: a repeated press, or Try again, of the same task sets up one task (B9); a task
  // changed after a lost answer is a new request, never the first one returned under the old key.
  const key = useRef<{ body: string; value: string } | null>(null);

  const modes = MODES[kind].filter((mode) => !(editing && mode === "now"));
  const firstDay = firstDayOfWeek(intl.locale);
  const weekdays = useMemo(
    () => [...WEEKDAYS.slice(firstDay), ...WEEKDAYS.slice(0, firstDay)],
    [firstDay],
  );
  // The earliest day a schedule can name.
  const today = nowIn(timeZone).date;

  const chooseKind = (next: TaskKind) => {
    setKind(next);
    setWhen(defaultWhen(next, editing));
    setErrors({});
  };

  const setRepeat = (change: (repeat: Repeat) => Repeat) =>
    setWhen((current) => {
      if (current.mode === "repeat") return { mode: "repeat", repeat: change(current.repeat) };
      if (current.mode === "deadline" && current.repeat !== null) {
        return { ...current, repeat: change(current.repeat) };
      }
      return current;
    });

  /** The required fields, checked before sending; the schedule's rules are the backend's. */
  const check = (): Errors => {
    const found: Errors = {};
    if (instruction.trim() === "") found.instruction = t("tasks.form.instruction.missing");
    if (kind === "recurring_monitoring" && url.trim() === "")
      found.url = t("tasks.form.url.missing");
    if (!keepCustom) {
      const repeat =
        when.mode === "repeat" ? when.repeat : when.mode === "deadline" ? when.repeat : null;
      if (repeat !== null && repeat.frequency === "weekly" && repeat.days.length === 0) {
        found.days = t("tasks.form.days.missing");
      }
      if ((when.mode === "at" || when.mode === "deadline") && when.date === "") {
        found.date = t("tasks.form.date.missing");
      }
    }
    return found;
  };

  const FIELD_IDS: Record<keyof Errors, string> = {
    instruction: "eulen-task-instruction",
    url: "eulen-task-url",
    when: "eulen-task-when",
    days: "eulen-task-days",
    date: "eulen-task-date",
    form: "eulen-task-form-error",
  };

  const focusFirst = (found: Errors) => {
    const first = (["instruction", "url", "date", "days", "when", "form"] as const).find(
      (field) => found[field] !== undefined,
    );
    if (first === undefined) return;
    requestAnimationFrame(() => {
      const element = document.getElementById(FIELD_IDS[first]);
      const target =
        element?.matches("input, textarea, button, select") === true
          ? element
          : element?.querySelector<HTMLElement>("input, textarea, button, [tabindex]");
      (target ?? element)?.focus();
    });
  };

  const definition = (): TaskDefinition & { run_now: boolean } => {
    const chosen = categories.flatMap((category) => {
      const skill = chosenIn(category);
      return skill === null ? [] : [skill];
    });
    const base = {
      instruction: instruction.trim(),
      timezone: timeZone,
      monitoring_target_url: kind === "recurring_monitoring" ? url.trim() : null,
      skills: chosen,
    };
    if (keepCustom && task !== null) {
      return {
        ...base,
        schedule_kind: task.schedule_kind === "recurring" ? "recurring" : "deadline",
        rrule: task.rrule,
        deadline_at: task.deadline_at,
        prepare_before: leadOf(task.prepare_before_minutes) ?? "one_day",
        run_now: false,
      };
    }
    return { ...base, ...definitionOf(when) };
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }
    const { run_now: runNow, ...body } = definition();
    setPending(true);
    const request = { ...body, kind, thread_id: threadId, run_now: runNow, course_id: courseId };
    const signature = JSON.stringify(request);
    if (key.current === null || key.current.body !== signature) {
      key.current = { body: signature, value: crypto.randomUUID() };
    }
    const saving =
      task === null
        ? createTask(client, request, key.current.value)
        : updateTask(client, task.id, body);
    saving.then(
      (saved) => {
        void refreshTask(queryClient, saved);
        toast({ status: "success", title: t(editing ? "tasks.form.saved" : "tasks.form.created") });
        void navigate({ to: "/tasks/$taskId", params: { taskId: saved.id }, replace: editing });
      },
      (error: unknown) => {
        setPending(false);
        const refusal = refusalOf(error);
        if (refusal !== null) {
          const said: Errors = { [refusal.field]: t(refusal.words) };
          setErrors(said);
          focusFirst(said);
          return;
        }
        toast(failureToast(error, intl, t("tasks.form.failed"), null, "task-save"));
      },
    );
  };

  /** The conversation's own title, once read; null while it is read, or when it has none. */
  const threadTitle = threadId === null ? null : (thread.data?.thread.title ?? null);
  const checkCredits = limits.data?.monitoring_check_credits;

  const repeatFields = (repeat: Repeat, prefix: string) => (
    <>
      <Select
        label={t("tasks.form.frequency")}
        value={repeat.frequency}
        options={[
          { value: "daily", label: t("tasks.form.frequency.daily") },
          { value: "weekly", label: t("tasks.form.frequency.weekly") },
        ]}
        onValueChange={(value) => {
          if (value === "daily" || value === "weekly") {
            setRepeat((current) => ({ ...current, frequency: value }));
          }
        }}
      />
      {repeat.frequency === "weekly" ? (
        <div id="eulen-task-days">
          <CheckboxGroup
            legend={t("tasks.form.days")}
            orientation="horizontal"
            value={repeat.days.map(String)}
            onValueChange={(values) =>
              setRepeat((current) => ({
                ...current,
                days: values
                  .map((value) => weekdayOf(Number(value)))
                  .filter((day): day is Weekday => day !== null),
              }))
            }
            {...(errors.days === undefined ? {} : { error: errors.days })}
          >
            {weekdays.map((day) => (
              <Checkbox key={day} value={String(day)} label={dayName(intl, day, "short")} />
            ))}
          </CheckboxGroup>
        </div>
      ) : null}
      <TimePicker
        label={t("tasks.form.time")}
        id={`${prefix}-time`}
        value={repeat.time}
        onValueChange={(value) => setRepeat((current) => ({ ...current, time: value }))}
      />
    </>
  );

  /** How many times a preparation will run and on which days, before it is saved: each one is charged. */
  const runsHint = (deadline: Extract<When, { mode: "deadline" }>) => {
    const runs = preparationRuns(deadline, nowIn(timeZone), {
      begun: task !== null && task.last_run_at !== null,
      moved:
        existing?.mode === "deadline" &&
        (existing.date !== deadline.date || existing.time !== deadline.time),
    });
    if (runs.length === 0) return {};
    const days = runs.map((run) =>
      run === null
        ? t("tasks.form.runs.now")
        : intl.formatDate(run, { dateStyle: "medium", timeZone: "UTC" }),
    );
    return {
      description: t("tasks.form.runs", {
        count: runs.length,
        days: intl.formatList(days, { type: "conjunction" }),
      }),
    };
  };

  let whenFields = null;
  if (keepCustom) {
    whenFields = (
      <div className="eulen-tasks-custom">
        <p className="eulen-tasks-muted">{t("tasks.when.custom")}</p>
        <Button variant="outline" size="sm" onClick={() => setKeepCustom(false)}>
          {t("tasks.page.change")}
        </Button>
      </div>
    );
  } else if (when.mode === "repeat") {
    whenFields = repeatFields(when.repeat, "eulen-task-repeat");
  } else if (when.mode === "at") {
    whenFields = (
      <>
        <DatePicker
          id="eulen-task-date"
          label={t("tasks.form.date")}
          value={when.date === "" ? null : when.date}
          min={today}
          weekStartsOn={firstDay}
          onValueChange={(date) => setWhen({ ...when, date: date ?? "" })}
          {...(errors.date === undefined ? {} : { error: errors.date })}
        />
        <TimePicker
          label={t("tasks.form.time")}
          value={when.time}
          onValueChange={(value) => setWhen({ ...when, time: value })}
        />
      </>
    );
  } else if (when.mode === "deadline") {
    whenFields = (
      <>
        <DatePicker
          id="eulen-task-date"
          label={t("tasks.form.deadline")}
          value={when.date === "" ? null : when.date}
          min={today}
          weekStartsOn={firstDay}
          onValueChange={(date) => setWhen({ ...when, date: date ?? "" })}
          {...(errors.date === undefined ? {} : { error: errors.date })}
        />
        <TimePicker
          label={t("tasks.form.deadlineTime")}
          value={when.time}
          onValueChange={(value) => setWhen({ ...when, time: value })}
        />
        <Checkbox
          label={t("tasks.form.prepRepeat")}
          description={t("tasks.form.prepRepeat.description")}
          checked={when.repeat !== null}
          onCheckedChange={(checked) =>
            setWhen({ ...when, repeat: checked ? defaultRepeat() : null })
          }
        />
        {when.repeat === null ? (
          <Select
            label={t("tasks.form.lead")}
            value={when.lead}
            options={LEADS.map((lead) => ({
              value: lead,
              label: t(`tasks.lead.option.${lead}`),
            }))}
            onValueChange={(value) => {
              const lead = LEADS.find((each) => each === value);
              if (lead !== undefined) setWhen({ ...when, lead: lead satisfies PreparationLead });
            }}
            {...runsHint(when)}
          />
        ) : (
          repeatFields(when.repeat, "eulen-task-prep")
        )}
      </>
    );
  }

  return (
    <form
      className="eulen-tasks-form"
      onSubmit={submit}
      noValidate
      aria-labelledby="eulen-task-form-title"
    >
      <h2 className="eulen-tasks-title" id="eulen-task-form-title">
        {t(editing ? "tasks.form.editTitle" : "tasks.form.newTitle")}
      </h2>

      {courseId === null || !usesCourses(me) ? null : (
        <p className="eulen-tasks-course" dir="auto">
          {course.data === undefined
            ? t("tasks.form.course.loading")
            : t("tasks.form.course", { course: isolate(courseLabel(locale, course.data)) })}
        </p>
      )}

      {editing || courseId !== null ? null : (
        <RadioGroup
          legend={t("tasks.form.kind")}
          variant="cards"
          value={kind}
          onValueChange={(value) => {
            if (isTaskKind(value)) chooseKind(value);
          }}
        >
          {TASK_KINDS.map((option) => (
            <Radio
              key={option}
              value={option}
              label={
                <span className="eulen-tasks-kind-line">
                  <span className="eulen-tasks-row-icon" aria-hidden="true">
                    <KindIcon kind={option} />
                  </span>
                  {t(`tasks.kind.${option}`)}
                </span>
              }
              description={t(`tasks.kind.${option}.description`)}
            />
          ))}
        </RadioGroup>
      )}

      <Textarea
        prompt
        id="eulen-task-instruction"
        label={t(`tasks.form.instruction.${kind}`)}
        value={instruction}
        onValueChange={setInstruction}
        autoResize
        maxLength={INSTRUCTION_LIMIT}
        rows={3}
        maxRows={10}
        dir="auto"
        {...(errors.instruction === undefined ? {} : { error: errors.instruction })}
      />

      {kind === "recurring_monitoring" ? (
        <Input
          id="eulen-task-url"
          type="url"
          label={t("tasks.form.url")}
          value={url}
          onValueChange={setUrl}
          dir="ltr"
          autoComplete="url"
          inputMode="url"
          placeholder="https://"
          {...(checkCredits === undefined
            ? {}
            : {
                description:
                  Number(checkCredits) === 0
                    ? t("tasks.form.costFree")
                    : t("tasks.form.cost", { credits: Number(checkCredits) }),
              })}
          {...(errors.url === undefined ? {} : { error: errors.url })}
        />
      ) : null}

      <fieldset
        className="eulen-tasks-when"
        id="eulen-task-when"
        aria-describedby={
          errors.when === undefined ? "eulen-task-zone" : "eulen-task-when-error eulen-task-zone"
        }
      >
        <legend className="eulen-tasks-legend">{t("tasks.form.when")}</legend>
        {modes.length > 1 && !keepCustom ? (
          <RadioGroup
            aria-label={t("tasks.form.mode")}
            orientation="horizontal"
            value={when.mode}
            onValueChange={(value) => {
              if (value === "now") setWhen({ mode: "now" });
              else if (value === "at") setWhen({ mode: "at", date: "", time: DEFAULT_TIME });
              else if (value === "repeat") setWhen({ mode: "repeat", repeat: defaultRepeat() });
            }}
          >
            {modes.map((mode) => (
              <Radio key={mode} value={mode} label={t(`tasks.form.mode.${mode}`)} />
            ))}
          </RadioGroup>
        ) : null}
        {whenFields}
        {errors.when === undefined ? null : (
          <p className="eulen-tasks-error" id="eulen-task-when-error" role="alert">
            {errors.when}
          </p>
        )}
        <p className="eulen-tasks-muted" id="eulen-task-zone">
          {t("tasks.form.zone", { zone: isolate(timeZone) })}
        </p>
      </fieldset>

      {categories.map((category) => (
        <Select
          key={category.id}
          label={category.name}
          value={chosenIn(category) ?? ""}
          options={[
            { value: "", label: t("tasks.form.style.none") },
            ...category.skills.map((skill) => ({
              value: skill.id,
              label: skill.name,
              description: skill.description,
            })),
          ]}
          onValueChange={(value) =>
            setSkills((current) => ({ ...current, [category.id]: value === "" ? null : value }))
          }
        />
      ))}

      {editing && threadId === null ? null : (
        // Where the results go: fixed once the task exists, so a change never opens a new conversation.
        <div className="eulen-tasks-results">
          <span className="eulen-tasks-label">{t("tasks.form.results")}</span>
          <span dir="auto">
            {threadId === null
              ? t("tasks.form.results.new")
              : threadTitle === null
                ? t("tasks.form.results.untitled")
                : t("tasks.form.results.thread", { title: isolate(threadTitle) })}
          </span>
        </div>
      )}

      {errors.form === undefined ? null : (
        <p className="eulen-tasks-error" id="eulen-task-form-error" role="alert" tabIndex={-1}>
          {errors.form}
        </p>
      )}

      <div className="eulen-tasks-actions">
        <Button type="submit" variant="primary" loading={pending}>
          {pending
            ? t(editing ? "tasks.form.saving" : "tasks.form.creating")
            : t(editing ? "tasks.form.save" : "tasks.form.create")}
        </Button>
        <ButtonLink
          href={task === null ? "/tasks" : `/tasks/${encodeURIComponent(task.id)}`}
          render={renderLink}
          variant="ghost"
        >
          {t("tasks.form.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
