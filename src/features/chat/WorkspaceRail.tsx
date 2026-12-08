import { MessageSquare } from "lucide-react";
import { lazy, Suspense } from "react";
import { useIntl } from "react-intl";
import { Placeholder } from "../../components/placeholder";
import { Rail, RailAccount } from "../../components/rail";
import { useMe } from "../preferences/usePreferences";
import { HomeLink } from "../shell/FrameParts";
import { useRouterAnchor } from "./anchor";
import { useComposerField } from "./focus";
import type { WorkspacePlace } from "./routing";

export { useRouterAnchor } from "./anchor";

const Threads = lazy(async () => ({ default: (await import("./RailParts")).Threads }));
const Account = lazy(async () => ({ default: (await import("./RailParts")).Account }));

/** The account's place while its menu loads: who is signed in, not yet pressable. */
function AccountHolder() {
  const intl = useIntl();
  const person = useMe().data;
  return (
    <RailAccount
      disabled
      avatar={<span aria-hidden="true" />}
      name={person?.display_name ?? person?.email ?? intl.formatMessage({ id: "app.account" })}
    />
  );
}

/**
 * The workspace's rail (20-chat.md §5.1): New chat, the surfaces that are built (Chat; the others join
 * as each is, by the plan's entitlements), the threads, and the account at the foot.
 */
export function WorkspaceRail({
  place,
  onNavigate,
}: {
  place: WorkspacePlace;
  /** A choice was made: the rail's sheet closes. */
  onNavigate: () => void;
}) {
  const intl = useIntl();
  const field = useComposerField();
  const renderLink = useRouterAnchor();
  const onNewChat = place.threadId === null && place.page === null;
  return (
    <Rail
      home={<HomeLink />}
      newChatHref="/"
      onNewChat={(event) => {
        // Already on a new chat: its composer takes focus instead (20-chat.md §5.1), once the rail's
        // sheet, if it was open, has closed and handed focus back.
        if (onNewChat) {
          event.preventDefault();
          requestAnimationFrame(() => field.current?.focus());
        }
      }}
      surfaces={[
        {
          id: "chat",
          label: intl.formatMessage({ id: "chat.surface" }),
          icon: <MessageSquare strokeWidth={2} />,
          href: "/",
          current: place.page === null,
        },
      ]}
      renderLink={renderLink}
      onNavigate={onNavigate}
      threads={
        <Suspense fallback={<Placeholder variant="lines" count={4} />}>
          <Threads place={place} onNavigate={onNavigate} />
        </Suspense>
      }
      account={
        <Suspense fallback={<AccountHolder />}>
          <Account onNavigate={onNavigate} />
        </Suspense>
      }
    />
  );
}
