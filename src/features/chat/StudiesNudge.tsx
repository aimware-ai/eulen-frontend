import { useQueryClient } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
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

/** Where the nudge is, and what the student has done with it so far. */
export interface StudiesNudgeView {
  step: "offer" | "form" | "saved";
  /** The fields as typed. */
  fields: ProfileFields;
  /**
   * The profile as it was when the form opened: what a save is measured against, so a field changed
   * elsewhere meanwhile (Settings, another tab) is never sent back with its old value.
   */
  from: ProfileFields;
  /** Whether "More about you" is open. */
  more: boolean;
  /** Once saved: the backend's own words, or null for the plain confirmation. */
  said: string | null;
}

export interface StudiesNudgeProps {
  me: Me;
  /** "Skip for now": the nudge leaves, and its caller keeps the student's answer. */
  onSkip: () => void;
  /**
   * The nudge as the student left it, kept by a caller whose nudge can be unmounted and drawn again (a
   * row of the virtualized conversation), so it comes back as it was: the form with what was typed, or
   * the words it said once saved. Absent, the nudge keeps it itself.
   */
  view?: StudiesNudgeView | undefined;
  onViewChange?: ((view: StudiesNudgeView) => void) | undefined;
}

/** eulen-backend `reference.MAX_NAME_LENGTH`: the bound on every free-text field of the profile. */
const MAX_LENGTH = 200;

/**
 * The studies nudge (20-chat.md §16; blueprint §5.3, §9.2): a single inline offer, never a wizard. "Tell
 * me what you're studying and I'll get sharper about it." with Add it and Skip for now. Add it opens one
 * light form in place: the university and the major first, which the backend reads to find what fits the
 * student's courses, then "More about you" (N5), one disclosure holding the role, the name and where they
 * live. Every field is optional, each says what it does for the student, and saving sends only what
 * changed (`PATCH /v1/me/profile`), by Settings' rules (`preferences/profile.ts`).
 */
export function StudiesNudge({ me, onSkip, view, onViewChange }: StudiesNudgeProps) {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [own, setOwn] = useState<StudiesNudgeView>(() => ({
    step: "offer",
    fields: profileFieldsOf(me),
    from: profileFieldsOf(me),
    more: false,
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
  const first = useRef<HTMLInputElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const savedLine = useRef<HTMLOutputElement>(null);
  const moved = useRef(false);

  // Focus follows the step the student chose: into the first field, or back to Add it on Cancel.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (shown.step === "form") first.current?.focus();
    if (shown.step === "offer") add.current?.focus();
    // The form that held focus is gone: focus moves to what it said.
    if (shown.step === "saved") savedLine.current?.focus();
  }, [shown.step]);
  const go = (next: StudiesNudgeView) => {
    moved.current = true;
    setRefused(null);
    change(next);
  };
  const set = (key: keyof ProfileFields) => (value: string) =>
    change({ ...shown, fields: { ...shown.fields, [key]: value } });

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving.current) return;
    const body = profileChangeOf(shown.from, shown.fields);
    if (Object.keys(body).length === 0) {
      setRefused(t("chat.studies.empty"));
      return;
    }
    saving.current = true;
    setPending(true);
    setRefused(null);
    try {
      const answer = await updateProfile(client, body, crypto.randomUUID());
      queryClient.setQueryData<Me>(ME_KEY, (current) => withProfile(current, answer.me));
      // Eulen's own words when the studies moved (blueprint §5.10), else the plain confirmation.
      const signal = answer.signals.find((each) => each.name === "profile.context_changed");
      // Answered: never offered again on this device, even if one of the two is still missing.
      keepStudiesNudgeState(me.id, "answered");
      go({ ...shown, step: "saved", said: signal?.message ?? null });
    } catch (error) {
      // A field the backend would not take: said under the form, as Settings says it.
      const refusal = profileRefusal(error, t("chat.studies.failed"));
      if (refusal !== null) {
        setRefused(refusal);
      } else {
        // Try again submits the form as it is then, with anything changed since.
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
    return (
      <section className="eulen-studies-nudge" aria-label={label}>
        <form
          ref={form}
          className="eulen-studies-nudge-form"
          onSubmit={(event) => void save(event)}
          noValidate
        >
          <Input
            ref={first}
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
          <Disclosure
            className="eulen-studies-nudge-more"
            label={t("chat.studies.more")}
            open={shown.more}
            onOpenChange={(more) => change({ ...shown, more })}
          >
            <div className="eulen-studies-nudge-more-fields">
              <RadioGroup
                size="sm"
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
            </div>
          </Disclosure>
          {refused === null ? null : (
            <p className="eulen-studies-nudge-refused" role="alert" dir="auto">
              {refused}
            </p>
          )}
          <div className="eulen-studies-nudge-actions">
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={pending}
              loadingLabel={t("settings.profile.saving")}
            >
              {t("settings.profile.save")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              // Cancelled, what was typed is let go: opened again, the form starts afresh.
              onClick={() => go({ ...shown, step: "offer", more: false, said: null })}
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
            go({ ...shown, step: "form", fields: now, from: now });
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
