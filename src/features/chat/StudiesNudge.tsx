import { useQueryClient } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { ME_KEY, type Me } from "../preferences";
import { type ProfileChange, updateProfile } from "../preferences/api";
import { failureToast } from "./failures";
import { keepStudiesNudgeState } from "./studies";
import "./studies-nudge.css";

export interface StudiesNudgeProps {
  me: Me;
  /** "Skip for now": the nudge leaves, and its caller keeps the student's answer. */
  onSkip: () => void;
  /**
   * The words it said once saved (the backend's own, or null for the plain confirmation), kept by a
   * caller whose nudge can be unmounted and drawn again (a row of the virtualized conversation), so a
   * saved nudge reads as saved when it returns. Absent until saved.
   */
  saved?: string | null | undefined;
  onSaved?: ((said: string | null) => void) | undefined;
}

type Step = "offer" | "form" | "saved";

/**
 * The studies nudge (20-chat.md §16; blueprint §5.3): a single inline offer, never a wizard. "Tell me
 * what you're studying and I'll get sharper about it." with Add it and Skip for now; Add it opens two
 * fields in place, the university and the major, saved to the profile (`PATCH /v1/me/profile`), which is
 * what the backend reads to find what fits the student's courses. Both fields are optional, as the
 * profile's are; at least one is asked for, since saving nothing would claim a change.
 */
export function StudiesNudge({ me, onSkip, saved, onSaved }: StudiesNudgeProps) {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>(saved === undefined ? "offer" : "saved");
  const [university, setUniversity] = useState(me.university?.name ?? "");
  const [major, setMajor] = useState(me.major?.name ?? "");
  const [pending, setPending] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(saved ?? null);
  const first = useRef<HTMLInputElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const savedLine = useRef<HTMLOutputElement>(null);
  const moved = useRef(false);

  // Focus follows the step the student chose: into the first field, or back to Add it on Cancel.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (step === "form") first.current?.focus();
    if (step === "offer") add.current?.focus();
    // The form that held focus is gone: focus moves to what it said.
    if (step === "saved") savedLine.current?.focus();
  }, [step]);
  const go = (next: Step) => {
    moved.current = true;
    setStep(next);
  };

  const change = (): ProfileChange => {
    const result: ProfileChange = {};
    const nextUniversity = university.trim();
    const nextMajor = major.trim();
    if (nextUniversity !== "" && nextUniversity !== (me.university?.name ?? "")) {
      result.university = nextUniversity;
    }
    if (nextMajor !== "" && nextMajor !== (me.major?.name ?? "")) result.major = nextMajor;
    return result;
  };

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (pending) return;
    const body = change();
    if (Object.keys(body).length === 0) {
      setRefused(intl.formatMessage({ id: "chat.studies.empty" }));
      return;
    }
    setPending(true);
    setRefused(null);
    try {
      const answer = await updateProfile(client, body, crypto.randomUUID());
      // Only the profile's own fields: a preference saved meanwhile may be newer than this answer's.
      queryClient.setQueryData<Me>(ME_KEY, (current) =>
        current === undefined
          ? answer.me
          : { ...current, university: answer.me.university, major: answer.me.major },
      );
      // Eulen's own words when the studies moved (blueprint §5.10), else the plain confirmation.
      const signal = answer.signals.find((each) => each.name === "profile.context_changed");
      // Answered: never offered again on this device, even if one of the two is still missing.
      keepStudiesNudgeState(me.id, "answered");
      setSaid(signal?.message ?? null);
      onSaved?.(signal?.message ?? null);
      go("saved");
    } catch (error) {
      toast(
        failureToast(
          error,
          intl,
          intl.formatMessage({ id: "chat.studies.failed" }),
          () => void save(),
          "chat-studies",
        ),
      );
    } finally {
      setPending(false);
    }
  }

  const label = intl.formatMessage({ id: "chat.studies.label" });

  if (step === "saved") {
    return (
      <section className="eulen-studies-nudge" aria-label={label}>
        <output className="eulen-studies-nudge-text" dir="auto" tabIndex={-1} ref={savedLine}>
          {said ?? intl.formatMessage({ id: "chat.studies.saved" })}
        </output>
      </section>
    );
  }

  if (step === "form") {
    return (
      <section className="eulen-studies-nudge" aria-label={label}>
        <form
          className="eulen-studies-nudge-form"
          onSubmit={(event) => void save(event)}
          noValidate
        >
          <Input
            ref={first}
            size="sm"
            label={intl.formatMessage({ id: "settings.profile.university" })}
            value={university}
            onValueChange={setUniversity}
            autoComplete="organization"
            dir="auto"
            maxLength={200}
            showCount={false}
          />
          <Input
            size="sm"
            label={intl.formatMessage({ id: "settings.profile.major" })}
            value={major}
            onValueChange={setMajor}
            dir="auto"
            maxLength={200}
            showCount={false}
          />
          {refused === null ? null : (
            <p className="eulen-studies-nudge-refused" role="alert">
              {refused}
            </p>
          )}
          <div className="eulen-studies-nudge-actions">
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={pending}
              loadingLabel={intl.formatMessage({ id: "settings.profile.saving" })}
            >
              {intl.formatMessage({ id: "settings.profile.save" })}
            </Button>
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => go("offer")}>
              {intl.formatMessage({ id: "chat.studies.cancel" })}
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
        {intl.formatMessage({ id: "chat.studies.offer" })}
      </p>
      <div className="eulen-studies-nudge-actions">
        <Button ref={add} variant="outline" size="sm" onClick={() => go("form")}>
          {intl.formatMessage({ id: "chat.studies.add" })}
        </Button>
        <Button variant="ghost" size="sm" onClick={onSkip}>
          {intl.formatMessage({ id: "chat.studies.skip" })}
        </Button>
      </div>
    </section>
  );
}
