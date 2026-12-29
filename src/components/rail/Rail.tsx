import { useRender } from "@base-ui/react/use-render";
import { Plus } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { useIntl } from "react-intl";
import { isPlainClick } from "../../lib/layout/click";
import { cue, soundInput } from "../../lib/sound/sound";
import { Badge } from "../badge";
import { ButtonLink } from "../button";
import { ItemHighlight } from "../highlight/ItemHighlight";
import { Kbd } from "../kbd/Kbd";
import "./rail.css";

/** One of the workspace's surfaces, as the rail lists it. Only surfaces the plan has are passed. */
export interface RailSurface {
  id: string;
  /** "Chat", "Library": whole-message words from the caller. */
  label: string;
  /** A decorative icon before the label. */
  icon: ReactNode;
  href: string;
  /** The surface on screen, marked `aria-current="page"`. */
  current?: boolean | undefined;
  /**
   * A count at the row's end ("3", "99+"), read with the row's name through `label` ("3 new"): the new
   * notifications. Drawn only when `count` is above zero.
   */
  badge?: { count: number; label: string } | undefined;
  /**
   * The shortcut that opens it from anywhere: `shown` on a keycap while the row is pointed at or
   * focused, `aria` announced with the link. Only shown: the app handles the key.
   */
  shortcut?: { shown: string; aria: string } | undefined;
  /**
   * The kind of place it is ("find", "study"): a run of surfaces in one group is set apart from the
   * next by space alone (CLAUDE.md §4.2, grouping by proximity), in one list for assistive technology.
   */
  group?: string | undefined;
}

export interface RailProps {
  /** The mark leading home, drawn at the rail's top beside the content; the sheet has its own close. */
  home?: ReactNode;
  /** New chat's address (`/`). Without it there is no New chat: the staff's admin has no conversations. */
  newChatHref?: string | undefined;
  /** New chat was pressed. When a new chat is already open, the screen moves focus to its composer. */
  onNewChat?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
  /** The surfaces the student's plan has, in their groups' order (components/Rail.md, Order). */
  surfaces: readonly RailSurface[];
  /** Renders your router's link instead of a plain anchor, for client-side navigation. */
  renderLink?: useRender.RenderProp | undefined;
  /** A surface was chosen (after the link's own navigation): the rail's sheet closes on it. */
  onNavigate?: ((id: string) => void) | undefined;
  /** The thread list (`ThreadList`). Without it the rail holds only its surfaces and the account. */
  threads?: ReactNode;
  /** The account control at the foot (the account menu). */
  account?: ReactNode;
}

function SurfaceLink({
  surface,
  renderLink,
  onNavigate,
}: {
  surface: RailSurface;
  renderLink: useRender.RenderProp | undefined;
  onNavigate: ((id: string) => void) | undefined;
}) {
  return useRender({
    defaultTagName: "a",
    render: renderLink,
    props: {
      href: surface.href,
      className: "eulen-rail-item",
      "aria-current": surface.current ? ("page" as const) : undefined,
      "aria-keyshortcuts": surface.shortcut?.aria,
      onClick: (event: MouseEvent<HTMLElement>) => {
        // A link opened in another tab or window leaves this page as it is.
        if (!isPlainClick(event)) return;
        cue("navigate", { emphasis: "subtle", input: soundInput(event) });
        onNavigate?.(surface.id);
      },
      children: (
        <>
          <span className="eulen-rail-icon" aria-hidden="true">
            {surface.icon}
          </span>
          <span className="eulen-rail-label" dir="auto">
            {surface.label}
          </span>
          {surface.badge !== undefined && surface.badge.count > 0 ? (
            <>
              {/* The space parts the name from the count where both are read as one name; a flex
                  row draws none. */}{" "}
              <Badge
                className="eulen-rail-badge"
                variant="primary"
                size="sm"
                count={surface.badge.count}
                label={surface.badge.label}
              />
            </>
          ) : null}
          {surface.shortcut === undefined ? null : (
            <Kbd className="eulen-rail-shortcut">{surface.shortcut.shown}</Kbd>
          )}
        </>
      ),
    },
  });
}

/**
 * The workspace's navigation (components/Rail.md, 20-chat.md §5.1): New chat first, then the surfaces
 * the student's plan has, by the backend's entitlements (one it leaves out is absent, never greyed), then the threads, and
 * the account at the foot. One navigation landmark; the sliding highlight (D31) moves beneath the
 * surfaces. It lies flat with a hairline at its inline end beside the content, and fills the sheet in
 * narrow space; the frame decides which (`WorkspaceFrame`).
 */
export function Rail({
  home,
  newChatHref,
  onNewChat,
  surfaces,
  renderLink,
  onNavigate,
  threads,
  account,
}: RailProps) {
  const intl = useIntl();
  return (
    <nav className="eulen-rail" aria-label={intl.formatMessage({ id: "rail.label" })}>
      {home ? <div className="eulen-rail-home">{home}</div> : null}
      {newChatHref === undefined ? null : (
        <div className="eulen-rail-new">
          <ButtonLink
            href={newChatHref}
            {...(renderLink === undefined ? {} : { render: renderLink })}
            variant="ghost"
            fullWidth
            leadingIcon={<Plus strokeWidth={2} />}
            className="eulen-rail-new-button"
            onClick={(event) => {
              if (!isPlainClick(event)) return;
              onNewChat?.(event);
              onNavigate?.("new");
            }}
          >
            {intl.formatMessage({ id: "rail.newChat" })}
          </ButtonLink>
        </div>
      )}
      {surfaces.length > 0 ? (
        <div className="eulen-rail-surfaces">
          <ItemHighlight items=".eulen-rail-item" className="eulen-rail-highlight" />
          <ul className="eulen-rail-list">
            {surfaces.map((surface, index) => (
              <li
                key={surface.id}
                data-group-start={
                  index > 0 && surface.group !== surfaces[index - 1]?.group ? "" : undefined
                }
              >
                <SurfaceLink surface={surface} renderLink={renderLink} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {threads === undefined ? null : (
        <h2 className="eulen-visually-hidden">{intl.formatMessage({ id: "rail.threads" })}</h2>
      )}
      <div className="eulen-rail-threads">{threads}</div>
      {account ? <div className="eulen-rail-account">{account}</div> : null}
    </nav>
  );
}
