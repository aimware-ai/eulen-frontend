import { type ChangeEvent, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { AvatarGroup } from "../components/avatar";
import { Button } from "../components/button";
import { ConfirmModal } from "../components/modal";
import { Radio, RadioGroup } from "../components/radio";
import { ReferenceId } from "../components/toast/ReferenceId";
import {
  checkPicture,
  PersonAvatar,
  pictureFailure,
  type PresenceMode,
  PresenceProvider,
  problemMessage,
  usePictureCapabilities,
  usePresence,
  usePresenceConnection,
  usePresenceMode,
  useRemovePicture,
  useSetPresenceMode,
  useUploadPicture,
} from "../features/people";
import {
  type Member,
  type StudyGroup,
  useGroupMembers,
  useStudyGroups,
} from "../features/study-groups";
import { type Me, useMe } from "../features/preferences";
import type { MessageId } from "../lib/i18n/messages";
import { Connection } from "./Connection";
import { useT } from "./Specimen";

const PRESENCE_TEXT = {
  online: "presence.state.online",
  away: "presence.state.away",
  busy: "presence.state.busy",
  offline: "presence.state.offline",
} as const satisfies Record<string, MessageId>;

const CONNECTION_TEXT = {
  connecting: "presence.status.connecting",
  open: "presence.status.live",
  reconnecting: "presence.status.reconnecting",
  closed: "presence.status.stopped",
} as const satisfies Record<string, MessageId>;

const MODES: { value: PresenceMode; label: MessageId; description: MessageId }[] = [
  {
    value: "automatic",
    label: "presence.mode.automatic",
    description: "presence.mode.automatic.description",
  },
  { value: "busy", label: "presence.mode.busy", description: "presence.mode.busy.description" },
  {
    value: "invisible",
    label: "presence.mode.invisible",
    description: "presence.mode.invisible.description",
  },
];

interface Said {
  message: string;
  reference: string | null;
}

/** The account's own picture and presence, with the controls that change them. */
function Myself({ profile }: { profile: Me }) {
  const t = useT();
  const intl = useIntl();
  const capabilities = usePictureCapabilities();
  const { upload, progress, pending: uploading } = useUploadPicture();
  const { remove } = useRemovePicture();
  const { setMode, pending: choosing } = useSetPresenceMode();
  const liveMode = usePresenceMode();
  const connection = usePresenceConnection();
  const [said, setSaid] = useState<Said | null>(null);
  const [modeFailed, setModeFailed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const mode = liveMode ?? profile.presence_mode;

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    // Cleared at once, so choosing the same file again is a new choice.
    event.currentTarget.value = "";
    if (file === undefined) return;
    // Checked here when the published limits have arrived; the backend decides by the bytes anyway,
    // so a file chosen before they have is sent rather than dropped without a word.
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
    <div className="pg-people-me">
      <PersonAvatar
        size="2xl"
        person={{
          user_id: profile.id,
          display_name: profile.display_name,
          picture: profile.picture,
        }}
      />
      <div className="pg-people-controls">
        <input
          ref={fileRef}
          className="eulen-visually-hidden"
          type="file"
          tabIndex={-1}
          aria-hidden="true"
          accept={capabilities?.accepted_types.join(",")}
          onChange={onFile}
        />
        {profile.picture_suspended ? (
          // Turned off by an operator: said in place of an upload that could only be refused.
          <p className="pg-hint">{t("picture.error.suspended")}</p>
        ) : (
          <Button
            variant="primary"
            size="sm"
            {...(capabilities === undefined ? {} : { "aria-describedby": hintId })}
            loading={uploading}
            loadingLabel={intl.formatMessage(
              { id: "picture.uploading" },
              { progress: progress ?? 0 },
            )}
            onClick={() => fileRef.current?.click()}
          >
            {t(profile.picture === null ? "picture.choose" : "picture.change")}
          </Button>
        )}
        {profile.picture === null ? null : (
          <ConfirmModal
            trigger={
              <Button variant="outline" size="sm" disabled={uploading}>
                {t("picture.remove")}
              </Button>
            }
            title={t("picture.remove.title")}
            description={t(
              profile.picture.source === "upload"
                ? "picture.remove.upload"
                : "picture.remove.provider",
            )}
            confirmLabel={t("picture.remove.confirm")}
            pendingLabel={t("picture.remove.pending")}
            onConfirm={onRemove}
          />
        )}
        {capabilities === undefined || profile.picture_suspended ? null : (
          <p id={hintId} className="pg-hint">
            {intl.formatMessage(
              { id: "picture.hint" },
              { size: capabilities.max_bytes / 1_000_000 },
            )}
          </p>
        )}
        <p className="pg-people-said" aria-live="polite">
          {said?.message}
        </p>
        {said?.reference ? <ReferenceId id={said.reference} /> : null}
      </div>
      <RadioGroup
        legend={t("presence.mode.label")}
        value={mode}
        disabled={choosing}
        onValueChange={(value) => {
          const chosen = MODES.find((option) => option.value === value);
          if (chosen === undefined) return;
          setModeFailed(false);
          setMode(chosen.value).catch(() => setModeFailed(true));
        }}
        {...(modeFailed ? { error: t("presence.mode.failed") } : {})}
      >
        {MODES.map((option) => (
          <Radio
            key={option.value}
            value={option.value}
            label={t(option.label)}
            description={t(option.description)}
          />
        ))}
      </RadioGroup>
      {connection === null ? null : (
        <p className="pg-hint" aria-live="polite">
          {t(CONNECTION_TEXT[connection.status])}
        </p>
      )}
    </div>
  );
}

/** One member, with their live presence in words beside the avatar that shows it. */
function Person({ member, self }: { member: Member; self: boolean }) {
  const t = useT();
  const presence = usePresence(member.user_id, member.presence);
  return (
    <li className="pg-person">
      <PersonAvatar person={member} />
      <span className="pg-person-text">
        <bdi className="pg-person-name">{member.display_name ?? t("person.unnamed")}</bdi>
        <span className="pg-hint">
          {self ? t("presence.self") : presence ? t(PRESENCE_TEXT[presence.state]) : null}
        </span>
      </span>
    </li>
  );
}

function Group({ group, me }: { group: StudyGroup; me: string }) {
  const t = useT();
  const headingId = useId();
  const members = useGroupMembers(group.id);
  return (
    <section className="pg-people-group" aria-labelledby={headingId}>
      <h4 id={headingId}>
        <bdi>{group.name}</bdi>
      </h4>
      {members.isPending ? (
        <p className="pg-hint">{t("avatar.connected.groupsLoading")}</p>
      ) : members.isError ? (
        <p className="pg-hint">{t("avatar.connected.groupsFailed")}</p>
      ) : (
        <>
          <AvatarGroup aria-label={group.name} size="sm" max={5}>
            {members.data.map((member) => (
              <PersonAvatar key={member.user_id} person={member} />
            ))}
          </AvatarGroup>
          <ul className="pg-people-list">
            {members.data.map((member) => (
              <Person key={member.user_id} member={member} self={member.user_id === me} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function People({ me }: { me: string }) {
  const t = useT();
  const groups = useStudyGroups();
  return (
    <div className="pg-people-groups">
      <h4>{t("avatar.connected.groups")}</h4>
      {groups.isPending ? (
        <p className="pg-hint">{t("avatar.connected.groupsLoading")}</p>
      ) : groups.isError ? (
        <p className="pg-hint">{t("avatar.connected.groupsFailed")}</p>
      ) : groups.data.length === 0 ? (
        <p className="pg-hint">{t("avatar.connected.groupsEmpty")}</p>
      ) : (
        groups.data.map((group) => <Group key={group.id} group={group} me={me} />)
      )}
    </div>
  );
}

function Signed() {
  const { data: profile } = useMe();
  if (profile === undefined) return null;
  return (
    <div className="pg-people" data-testid="connected-people">
      <Myself profile={profile} />
      <People me={profile.id} />
    </div>
  );
}

/** The account's picture and presence, and the people it studies with, against a real backend. */
export function ConnectedPeople() {
  return (
    <Connection connect="avatar.connected.connect">
      <PresenceProvider>
        <Signed />
      </PresenceProvider>
    </Connection>
  );
}
