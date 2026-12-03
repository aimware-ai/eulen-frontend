import { useIntl } from "react-intl";
import { Avatar, type AvatarProps } from "../../components/avatar";
import type { Picture, Presence } from "./api";
import { usePictureUrl } from "./pictures";
import { usePresence } from "./presence";

export interface PersonAvatarProps extends Omit<AvatarProps, "name" | "src" | "presence"> {
  /** The person as a response carries them (a study group's member list, the account itself). */
  person: {
    user_id: string;
    display_name: string | null;
    picture: Picture | null;
    presence?: Presence;
  };
  /** Whether to show their presence. Default `true`; a group never shows it. */
  showPresence?: boolean;
}

/**
 * One person's avatar, as `eulen-backend` describes them: their picture, fetched with the bearer token
 * into a `blob:` address, over their initials; and their presence, live where a `PresenceProvider` is
 * mounted. Someone without a name is still named for a screen reader, as a member.
 */
export function PersonAvatar({
  person,
  showPresence = true,
  size = "md",
  ...props
}: PersonAvatarProps) {
  const intl = useIntl();
  const src = usePictureUrl(person.picture, size);
  const presence = usePresence(person.user_id, person.presence);
  const name = person.display_name ?? undefined;
  return (
    <Avatar
      {...props}
      size={size}
      {...(name === undefined ? { alt: intl.formatMessage({ id: "person.unnamed" }) } : { name })}
      {...(src === undefined ? {} : { src })}
      {...(showPresence && presence !== undefined ? { presence: presence.state } : {})}
    />
  );
}
