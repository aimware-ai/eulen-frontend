import { useNavigate } from "@tanstack/react-router";
import { LogOut, Settings, User } from "lucide-react";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../../components/dropdown";
import { useAuth } from "../../lib/auth";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import { useT } from "./FrameParts";

/** The account menu: who is signed in, Settings, and Sign out. */
export function AccountMenu() {
  const t = useT();
  const auth = useAuth();
  const navigate = useNavigate();
  const me = useMe();
  const person = me.data;

  return (
    <Dropdown>
      <DropdownTrigger iconOnly label={t("app.account")} variant="ghost" size="md">
        {person === undefined ? (
          <User />
        ) : (
          <PersonAvatar
            person={{
              user_id: person.id,
              display_name: person.display_name,
              picture: person.picture,
            }}
            showPresence={false}
            size="sm"
          />
        )}
      </DropdownTrigger>
      <DropdownContent align="end">
        {person === undefined ? null : (
          <p className="eulen-account-who">
            {person.display_name === null ? null : (
              <span className="eulen-account-name" dir="auto">
                {person.display_name}
              </span>
            )}
            <span className="eulen-account-email" dir="ltr">
              {person.email}
            </span>
          </p>
        )}
        <DropdownItem icon={<Settings />} onClick={() => void navigate({ to: "/settings" })}>
          {t("app.settings")}
        </DropdownItem>
        <DropdownSeparator />
        <DropdownItem icon={<LogOut />} onClick={() => void auth.signOut()}>
          {t("app.signOut")}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}
