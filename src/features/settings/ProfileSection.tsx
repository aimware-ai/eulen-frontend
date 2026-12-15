import { useQueryClient } from "@tanstack/react-query";
import { type ChangeEvent, type FormEvent, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import { ConfirmModal } from "../../components/modal";
import { Radio, RadioGroup } from "../../components/radio";
import { ReferenceId } from "../../components/reference-id";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import {
  checkPicture,
  PersonAvatar,
  pictureFailure,
  problemMessage,
  usePictureCapabilities,
  useRemovePicture,
  useUploadPicture,
} from "../people";
import { ME_KEY, type Me } from "../preferences";
import { updateProfile } from "../preferences/api";
import {
  type ProfileFields,
  profileChangeOf,
  profileFieldsOf,
  profileRefusal,
  withProfile,
} from "../preferences/profile";
import { failureToast } from "../chat/failures";
import { SettingsSection, useT } from "./parts";

interface Said {
  message: string;
  reference: string | null;
}

/** The account's picture: change it, or remove it (components/Avatar.md §Picture). */
function Picture({ me }: { me: Me }) {
  const t = useT();
  const intl = useIntl();
  const capabilities = usePictureCapabilities();
  const { upload, progress, pending: uploading } = useUploadPicture();
  const { remove } = useRemovePicture();
  const [said, setSaid] = useState<Said | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hintId = useId();

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    // Cleared at once, so choosing the same file again is a new choice.
    event.currentTarget.value = "";
    if (file === undefined) return;
    const problem = capabilities === undefined ? null : checkPicture(file, capabilities);
    if (problem !== null) {
      setSaid({ message: problemMessage(problem, intl), reference: null });
      return;
    }
    setSaid(null);
    upload(file).then(
      () => setSaid({ message: t("picture.uploaded"), reference: null }),
      (error: unknown) => setSaid(pictureFailure(error, intl)),
    );
  };

  const onRemove = () =>
    remove().then(
      (shown) =>
        setSaid({
          message: t(shown === null ? "picture.removed.initials" : "picture.removed.provider"),
          reference: null,
        }),
      (error: unknown) => {
        setSaid(pictureFailure(error, intl, { removing: true }));
        throw error;
      },
    );

  return (
    <div className="eulen-settings-picture">
      <PersonAvatar
        size="2xl"
        showPresence={false}
        person={{ user_id: me.id, display_name: me.display_name, picture: me.picture }}
      />
      <div className="eulen-settings-form">
        <input
          ref={fileRef}
          className="eulen-visually-hidden"
          type="file"
          tabIndex={-1}
          aria-hidden="true"
          accept={capabilities?.accepted_types.join(",")}
          onChange={onFile}
        />
        {me.picture_suspended ? (
          <p className="eulen-settings-said">{t("picture.error.suspended")}</p>
        ) : null}
        <div className="eulen-settings-actions">
          {me.picture_suspended ? null : (
            <Button
              variant="outline"
              size="sm"
              {...(capabilities === undefined ? {} : { "aria-describedby": hintId })}
              loading={uploading}
              loadingLabel={intl.formatMessage(
                { id: "picture.uploading" },
                { progress: progress ?? 0 },
              )}
              onClick={() => fileRef.current?.click()}
            >
              {t(me.picture === null ? "picture.choose" : "picture.change")}
            </Button>
          )}
          {me.picture === null ? null : (
            <ConfirmModal
              trigger={
                <Button variant="ghost" size="sm" disabled={uploading}>
                  {t("picture.remove")}
                </Button>
              }
              title={t("picture.remove.title")}
              description={t(
                me.picture.source === "upload"
                  ? "picture.remove.upload"
                  : "picture.remove.provider",
              )}
              confirmLabel={t("picture.remove.confirm")}
              pendingLabel={t("picture.remove.pending")}
              onConfirm={onRemove}
            />
          )}
        </div>
        {capabilities === undefined || me.picture_suspended ? null : (
          <p id={hintId} className="eulen-settings-said">
            {intl.formatMessage(
              { id: "picture.hint" },
              { size: capabilities.max_bytes / 1_000_000 },
            )}
          </p>
        )}
        <p className="eulen-settings-said" aria-live="polite">
          {said?.message}
        </p>
        {said?.reference ? <ReferenceId id={said.reference} /> : null}
      </div>
    </div>
  );
}

/** Name, studies, how the student uses Eulen and where they live: one form with Save (S2). */
function Details({ me }: { me: Me }) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState<ProfileFields>(() => profileFieldsOf(me));
  const [fields, setFields] = useState<ProfileFields>(() => profileFieldsOf(me));
  const [pending, setPending] = useState(false);
  /** A save under way, read by the handler itself: a second submit while one is out sends nothing. */
  const saving = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const change = profileChangeOf(saved, fields);
  const changed = Object.keys(change).length > 0;
  const set = (key: keyof ProfileFields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!changed || saving.current) return;
    saving.current = true;
    setPending(true);
    setRefused(null);
    try {
      const answer = await updateProfile(client, change, crypto.randomUUID());
      queryClient.setQueryData<Me>(ME_KEY, (current) => withProfile(current, answer.me));
      const now = profileFieldsOf(answer.me);
      setSaved(now);
      setFields(now);
      // Eulen's own words when the student's studies moved (blueprint §5.10), else a plain "Saved".
      const signal = answer.signals.find((each) => each.name === "profile.context_changed");
      toast({
        id: "settings-profile",
        status: "success",
        title: signal?.message ?? t("settings.profile.saved"),
      });
    } catch (error) {
      const refusal = profileRefusal(error, t("settings.profile.failed"));
      if (refusal !== null) {
        setRefused(refusal);
      } else {
        // Try again submits the form as it is then, with anything changed since.
        toast(
          failureToast(
            error,
            intl,
            t("settings.profile.failed"),
            () => form.current?.requestSubmit(),
            "settings-profile",
          ),
        );
      }
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <form
      ref={form}
      className="eulen-settings-form"
      onSubmit={(event) => void save(event)}
      noValidate
    >
      <Input
        label={t("settings.profile.name")}
        value={fields.display_name}
        onValueChange={set("display_name")}
        autoComplete="name"
        dir="auto"
      />
      <Input
        label={t("settings.profile.university")}
        description={t("settings.profile.studies.description")}
        value={fields.university}
        onValueChange={set("university")}
        autoComplete="organization"
        dir="auto"
      />
      <Input
        label={t("settings.profile.major")}
        value={fields.major}
        onValueChange={set("major")}
        dir="auto"
      />
      <RadioGroup
        legend={t("settings.profile.role")}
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
        label={t("settings.profile.residence")}
        value={fields.residence}
        onValueChange={set("residence")}
        autoComplete="country-name"
        dir="auto"
      />
      {refused === null ? null : (
        <p className="eulen-settings-said" role="alert" dir="auto">
          {refused}
        </p>
      )}
      <div className="eulen-settings-actions">
        <Button
          type="submit"
          variant="primary"
          disabled={!changed}
          loading={pending}
          loadingLabel={t("settings.profile.saving")}
        >
          {t("settings.profile.save")}
        </Button>
      </div>
    </form>
  );
}

/** The student's profile (23-settings-account.md §4.1): the picture, then their details. */
export function ProfileSection({ me }: { me: Me }) {
  const t = useT();
  return (
    // Linked to as `/settings#profile` (the chat's line naming the student's studies).
    <SettingsSection
      title={t("settings.profile.title")}
      note={t("settings.profile.description")}
      anchor="profile"
    >
      <Picture me={me} />
      <Details me={me} />
    </SettingsSection>
  );
}
