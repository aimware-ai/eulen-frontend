import { useQueryClient } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import { Radio, RadioGroup } from "../../components/radio";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import type { MessageId } from "../../lib/i18n/messages";
import { ME_KEY, type Me } from "../preferences";
import { updateProfile } from "../preferences/api";
import {
  type ProfileFields,
  profileChangeOf,
  profileFieldsOf,
  profileRefusal,
  withProfile,
} from "../preferences/profile";
import { failureToast } from "./failures";
import { keepStudiesNudgeState } from "./studies";
import "./studies-nudge.css";

/**
 * The nudge's steps, one question at a time (20-chat.md §16, N12): what the student studies first, which
 * the backend reads to find what fits their courses, then how they use Eulen, their name, and where they
 * live, in the blueprint's order (§9.2).
 */
const STEPS = ["studies", "role", "name", "residence"] as const;
type Step = (typeof STEPS)[number];

/** The profile's fields each step asks for. */
const STEP_FIELDS: Record<Step, readonly (keyof ProfileFields)[]> = {
  studies: ["university", "major"],
  role: ["role"],
  name: ["display_name"],
  residence: ["residence"],
};

/** Where the nudge is, and what the student has done with it so far. */
export interface StudiesNudgeView {
  step: "offer" | "form" | "saved";
  /** The question on screen, an index into the steps. */
  at: number;
  /** The fields as typed. */
  fields: ProfileFields;
  /**
   * The profile as it was when the form opened, moved on by each step saved: what a save is measured
   * against, so a field changed elsewhere meanwhile (Settings, another tab) is never sent back with its
   * old value.
   */
  from: ProfileFields;
  /** A step was saved in this run, so leaving says so rather than offering again. */
  savedAny: boolean;
  /** Once saved: the backend's own words, or null for the plain confirmation. */
  said: string | null;
}

export interface StudiesNudgeProps {
  me: Me;
  /** "Skip for now": the nudge leaves, and its caller keeps the student's answer. */
  onSkip: () => void;
  /**
   * The nudge as the student left it, kept by a caller whose nudge can be unmounted and drawn again (a
   * row of the virtualized conversation), so it comes back as it was: the step with what was typed, or
   * the words it said once saved. Absent, the nudge keeps it itself.
   */
  view?: StudiesNudgeView | undefined;
  onViewChange?: ((view: StudiesNudgeView) => void) | undefined;
}

/** eulen-backend `reference.MAX_NAME_LENGTH`: the bound on every free-text field of the profile. */
const MAX_LENGTH = 200;

/** The change one step makes: only its own fields, and only those that changed. */
function stepChange(step: Step, from: ProfileFields, fields: ProfileFields) {
  const whole = profileChangeOf(from, fields);
  return Object.fromEntries(
    Object.entries(whole).filter(([key]) => STEP_FIELDS[step].some((field) => field === key)),
  ) as Partial<typeof whole>;
}

/**
 * The studies nudge (20-chat.md §16; blueprint §5.3, §9.2): a single inline offer, "Tell me what you're
 * studying and I'll get sharper about it." with Add it and Skip for now. Add it opens a few short steps in
 * place, one question each (N12): the university and the major, how the student uses Eulen, their name,
 * where they live. Every field is optional, each says what it does for the student, and Next saves what
 * that step changed, by Settings' rules (`PATCH /v1/me/profile`, `preferences/profile.ts`), so leaving
 * part-way keeps what was given; a step left empty is passed with nothing sent.
 */
export function StudiesNudge({ me, onSkip, view, onViewChange }: StudiesNudgeProps) {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [own, setOwn] = useState<StudiesNudgeView>(() => ({
    step: "offer",
    at: 0,
    fields: profileFieldsOf(me),
    from: profileFieldsOf(me),
    savedAny: false,
    said: null,
  }));
  const shown = view ?? own;
  const change = (next: StudiesNudgeView) => {
    setOwn(next);
    onViewChange?.(next);
  };
  const [pending, setPending] = useState(false);
  /** A save under way, read by the handler itself: a second submit while one is out sends nothing. */
  const saving = useRef(false);
  const [refused, setRefused] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const whyId = useId();
  const add = useRef<HTMLButtonElement>(null);
  const savedLine = useRef<HTMLOutputElement>(null);
  const moved = useRef(false);

  // Focus follows the student: into each step's first control (a chosen radio before the others), back
  // to Add it when they leave with nothing saved, or to what was said once saved.
  // The step on screen, and which question while the form is open: focus moves when either changes.
  const position = shown.step === "form" ? `form-${shown.at}` : shown.step;
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (position.startsWith("form")) {
      const scope = form.current;
      const target =
        scope?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]') ??
        scope?.querySelector<HTMLElement>('input:not([type="hidden"]), [role="radio"]');
      target?.focus();
    }
    if (position === "offer") add.current?.focus();
    if (position === "saved") savedLine.current?.focus();
  }, [position]);
  const go = (next: StudiesNudgeView) => {
    moved.current = true;
    setRefused(null);
    change(next);
  };
  const set = (key: keyof ProfileFields) => (value: string) =>
    change({ ...shown, fields: { ...shown.fields, [key]: value } });

  /** Next, or Done on the last step: saves what this step changed, then goes on. */
  async function advance(event: FormEvent) {
    event.preventDefault();
    if (saving.current) return;
    const step = STEPS[shown.at] ?? "studies";
    const last = shown.at === STEPS.length - 1;
    const body = stepChange(step, shown.from, shown.fields);
    if (Object.keys(body).length === 0) {
      if (!last) {
        go({ ...shown, at: shown.at + 1 });
      } else if (shown.savedAny) {
        go({ ...shown, step: "saved" });
      } else {
        // Done with nothing given anywhere: said in place, never a false "Saved".
        setRefused(t("chat.studies.empty"));
      }
      return;
    }
    saving.current = true;
    setPending(true);
    setRefused(null);
    try {
      const answer = await updateProfile(client, body, crypto.randomUUID());
      queryClient.setQueryData<Me>(ME_KEY, (current) => withProfile(current, answer.me));
      // Eulen's own words when the studies moved (blueprint §5.10), kept to the end of the steps.
      const signal = answer.signals.find((each) => each.name === "profile.context_changed");
      // Answered: never offered again on this device, even if a step is still empty.
      keepStudiesNudgeState(me.id, "answered");
      // What this step saved is now what later saves are measured against.
      const from = { ...shown.from };
      for (const key of STEP_FIELDS[step]) Object.assign(from, { [key]: shown.fields[key] });
      const said = signal?.message ?? shown.said;
      go(
        last
          ? { ...shown, from, savedAny: true, said, step: "saved" }
          : { ...shown, from, savedAny: true, said, at: shown.at + 1 },
      );
    } catch (error) {
      // A field the backend would not take: said under the step, as Settings says it.
      const refusal = profileRefusal(error, t("chat.studies.failed"));
      if (refusal !== null) {
        setRefused(refusal);
      } else {
        // Try again submits the step as it is then, with anything changed since.
        toast(
          failureToast(
            error,
            intl,
            t("chat.studies.failed"),
            () => form.current?.requestSubmit(),
            "chat-studies",
          ),
        );
      }
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  const label = t("chat.studies.label");
  const { fields } = shown;

  if (shown.step === "saved") {
    return (
      <section className="eulen-studies-nudge" aria-label={label}>
        <output className="eulen-studies-nudge-text" dir="auto" tabIndex={-1} ref={savedLine}>
          {shown.said ?? t("chat.studies.saved")}
        </output>
      </section>
    );
  }

  if (shown.step === "form") {
    const step = STEPS[shown.at] ?? STEPS[0];
    const last = shown.at === STEPS.length - 1;
    return (
      <section className="eulen-studies-nudge" aria-label={label}>
        <form
          ref={form}
          className="eulen-studies-nudge-form"
          onSubmit={(event) => void advance(event)}
          noValidate
        >
          {/*
           * Where the student is: real progress, the step on screen of the four (CLAUDE.md §4.2). The
           * same line changes in place, so each new step is said politely as focus moves into it.
           */}
          <output className="eulen-studies-nudge-progress">
            {intl.formatMessage(
              { id: "chat.studies.progress" },
              { step: shown.at + 1, total: STEPS.length },
            )}
          </output>
          {step === "studies" ? (
            <>
              <Input
                size="sm"
                label={t("settings.profile.university")}
                aria-describedby={whyId}
                value={fields.university}
                onValueChange={set("university")}
                autoComplete="organization"
                dir="auto"
                maxLength={MAX_LENGTH}
                showCount={false}
              />
              <Input
                size="sm"
                label={t("settings.profile.major")}
                aria-describedby={whyId}
                value={fields.major}
                onValueChange={set("major")}
                dir="auto"
                maxLength={MAX_LENGTH}
                showCount={false}
              />
              {/* The two fields' one why, under both and read with each. */}
              <p id={whyId} className="eulen-studies-nudge-why" dir="auto">
                {t("chat.studies.studies.description")}
              </p>
            </>
          ) : step === "role" ? (
            <RadioGroup
              size="sm"
              className="eulen-studies-nudge-wide"
              legend={t("settings.profile.role")}
              description={t("chat.studies.role.description")}
              value={fields.role === "" ? null : fields.role}
              onValueChange={(value) => {
                if (value === "student" || value === "teacher") set("role")(value);
              }}
              orientation="horizontal"
            >
              <Radio value="student" label={t("settings.profile.role.student")} />
              <Radio value="teacher" label={t("settings.profile.role.teacher")} />
            </RadioGroup>
          ) : step === "name" ? (
            <Input
              size="sm"
              label={t("settings.profile.name")}
              description={t("chat.studies.name.description")}
              value={fields.display_name}
              onValueChange={set("display_name")}
              autoComplete="name"
              dir="auto"
              maxLength={MAX_LENGTH}
              showCount={false}
            />
          ) : (
            <Input
              size="sm"
              label={t("settings.profile.residence")}
              description={t("chat.studies.residence.description")}
              value={fields.residence}
              onValueChange={set("residence")}
              autoComplete="country-name"
              dir="auto"
              maxLength={MAX_LENGTH}
              showCount={false}
            />
          )}
          {refused === null ? null : (
            <p className="eulen-studies-nudge-refused" role="alert" dir="auto">
              {refused}
            </p>
          )}
          <div className="eulen-studies-nudge-actions">
            {shown.at > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => go({ ...shown, at: shown.at - 1 })}
              >
                {t("chat.studies.back")}
              </Button>
            ) : null}
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={pending}
              loadingLabel={t("settings.profile.saving")}
            >
              {t(last ? "chat.studies.done" : "chat.studies.next")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              // Steps already saved stay saved; what was typed on this one is let go.
              onClick={() =>
                go(
                  shown.savedAny
                    ? { ...shown, step: "saved" }
                    : { ...shown, step: "offer", at: 0, said: null },
                )
              }
            >
              {t("chat.studies.cancel")}
            </Button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="eulen-studies-nudge" aria-label={label}>
      <GraduationCap className="eulen-studies-nudge-icon" strokeWidth={2} aria-hidden="true" />
      <p className="eulen-studies-nudge-text" dir="auto">
        {t("chat.studies.offer")}
      </p>
      <div className="eulen-studies-nudge-actions">
        <Button
          ref={add}
          variant="outline"
          size="sm"
          // The form opens on the profile as it is now, which is also what its save is measured against.
          onClick={() => {
            const now = profileFieldsOf(me);
            go({ ...shown, step: "form", at: 0, fields: now, from: now, savedAny: false });
          }}
        >
          {t("chat.studies.add")}
        </Button>
        <Button variant="ghost" size="sm" onClick={onSkip}>
          {t("chat.studies.skip")}
        </Button>
      </div>
    </section>
  );
}
