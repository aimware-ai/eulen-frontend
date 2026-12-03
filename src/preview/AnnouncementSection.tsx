import { MessageCircle, BookOpen, FileText, Quote, Volume2, Waves } from "lucide-react";
import { type FormEvent, type MouseEvent, useState } from "react";
import { Announcement, type AnnouncementProps } from "../components/announcement";
import { Button } from "../components/button";
import { Input } from "../components/input";
import { Switch } from "../components/switch";
import { AnnouncementSlot } from "../features/announcements";
import { ApiProvider, type ApiClient, createApiClient, createQueryClient } from "../lib/api";
import { ReadingScene } from "./Scenes";
import { Row, Section, Specimen, useT } from "./Specimen";

/** The playground's own settings bar is where its motion setting lives. */
function toSettings(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  document.getElementById("top")?.scrollIntoView();
}

/**
 * An uncontrolled announcement that can be shown again once closed, so every example in the playground
 * can be closed and brought back.
 */
function Closable(props: Omit<AnnouncementProps, "open" | "onOpenChange" | "defaultOpen">) {
  const t = useT();
  const [open, setOpen] = useState(true);
  return (
    <div className="pg-announcement-slot">
      <Announcement {...props} open={open} onOpenChange={setOpen} />
      {open ? null : (
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          {t("announcement.reopen")}
        </Button>
      )}
    </div>
  );
}

function SoundsTip(props: Pick<AnnouncementProps, "size" | "variant" | "floating">) {
  const t = useT();
  return (
    <Closable
      {...props}
      icon={<Volume2 />}
      title={t("demo.announcement.sounds.title")}
      description={t("demo.announcement.sounds.description")}
      action={{ label: t("demo.announcement.sounds.action"), href: "#sound" }}
    />
  );
}

function MotionTip(props: Pick<AnnouncementProps, "size" | "variant">) {
  const t = useT();
  return (
    <Closable
      {...props}
      icon={<Waves />}
      title={t("demo.announcement.motion.title")}
      description={t("demo.announcement.motion.description")}
      action={{ label: t("demo.announcement.motion.action"), href: "#top", onClick: toSettings }}
    />
  );
}

/** The page decides: a switch outside the card shows and hides it, and the line below moves. */
function Controlled() {
  const t = useT();
  const [open, setOpen] = useState(true);
  return (
    <div className="pg-announcement-controlled">
      <Switch
        label={t("announcement.controlled.switch")}
        checked={open}
        onCheckedChange={setOpen}
      />
      <div className="pg-announcement-column">
        <Announcement
          open={open}
          onOpenChange={setOpen}
          icon={<Quote />}
          title={t("demo.announcement.sources.title")}
          description={t("demo.announcement.sources.description")}
        />
        <p className="pg-hint">{t("announcement.controlled.below")}</p>
      </div>
    </div>
  );
}

/** A sidebar with its navigation and, at its foot, the announcement. */
function Sidebar() {
  const t = useT();
  const [current, setCurrent] = useState("chats");
  const items = [
    { id: "chats", label: t("demo.nav.chats"), icon: <MessageCircle /> },
    { id: "library", label: t("demo.nav.library"), icon: <BookOpen /> },
    { id: "writer", label: t("demo.nav.writer"), icon: <FileText /> },
  ];
  return (
    <div className="pg-sidebar">
      <nav aria-label={t("demo.nav.label")}>
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <a
                href="#announcement"
                aria-current={current === item.id ? "page" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  setCurrent(item.id);
                }}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="pg-sidebar-footer">
        <SoundsTip size="sm" />
      </div>
    </div>
  );
}

interface Connection {
  client: ApiClient;
  queryClient: ReturnType<typeof createQueryClient>;
}

/** A form field's text, trimmed. */
function text(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Whether `value` is an absolute http(s) address. */
function isServerAddress(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * The real feature against a real `eulen-backend`: until the app has sign-in, an access token for the
 * account is pasted here. It is held in this component's memory only, never stored or logged, and is
 * gone when the page closes; the playground is not part of a production build.
 */
function Connected() {
  const t = useT();
  const [connection, setConnection] = useState<Connection | null>(null);
  const [errors, setErrors] = useState<{ address?: string; token?: string }>({});

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const address = text(form.get("address"));
    const token = text(form.get("token"));
    const found = {
      ...(isServerAddress(address) ? {} : { address: t("announcement.connected.addressMissing") }),
      ...(token === "" ? { token: t("announcement.connected.tokenMissing") } : {}),
    };
    setErrors(found);
    if (found.address !== undefined || found.token !== undefined) return;
    setConnection({
      client: createApiClient({
        baseUrl: address,
        tokens: {
          getAccessToken: () => Promise.resolve(token),
          // A pasted token cannot be refreshed: when it expires, the requests are signed out.
          refreshAccessToken: () => Promise.resolve(null),
        },
        language: () => document.documentElement.lang,
      }),
      queryClient: createQueryClient(),
    });
  };

  if (connection !== null) {
    return (
      <div className="pg-announcement-controlled">
        <Button variant="outline" size="sm" onClick={() => setConnection(null)}>
          {t("announcement.connected.disconnect")}
        </Button>
        <ApiProvider client={connection.client} queryClient={connection.queryClient}>
          <div className="pg-sidebar" data-testid="connected-sidebar">
            <p className="pg-hint">{t("announcement.connected.empty")}</p>
            <div className="pg-sidebar-footer">
              <AnnouncementSlot size="sm" />
            </div>
          </div>
        </ApiProvider>
      </div>
    );
  }

  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <Input
        label={t("announcement.connected.address")}
        name="address"
        type="url"
        dir="ltr"
        autoComplete="off"
        required
        onValueChange={() => setErrors(({ token }) => (token === undefined ? {} : { token }))}
        {...(errors.address === undefined ? {} : { error: errors.address })}
      />
      <Input
        label={t("announcement.connected.token")}
        name="token"
        type="password"
        dir="ltr"
        autoComplete="off"
        required
        onValueChange={() => setErrors(({ address }) => (address === undefined ? {} : { address }))}
        {...(errors.token === undefined ? {} : { error: errors.token })}
      />
      <Button type="submit" variant="primary">
        {t("announcement.connected.connect")}
      </Button>
    </form>
  );
}

export function AnnouncementSection() {
  const t = useT();
  return (
    <Section id="announcement" title="section.announcement.title" lead="section.announcement.lead">
      <Specimen title="announcement.parts" caption="announcement.parts.caption" layout="stack">
        <Row label={t("announcement.parts.full")}>
          <div className="pg-announcement-width">
            <SoundsTip />
          </div>
        </Row>
        <Row label={t("announcement.parts.noAction")}>
          <div className="pg-announcement-width">
            <Closable
              icon={<Quote />}
              title={t("demo.announcement.sources.title")}
              description={t("demo.announcement.sources.description")}
            />
          </div>
        </Row>
        <Row label={t("announcement.parts.titleOnly")}>
          <div className="pg-announcement-width">
            <Closable title={t("demo.announcement.sounds.title")} />
          </div>
        </Row>
      </Specimen>

      <Specimen title="announcement.media" caption="announcement.media.caption">
        <div className="pg-announcement-width">
          <Closable
            variant="outline"
            media={<ReadingScene />}
            mediaRatio="2 / 1"
            title={t("demo.announcement.sources.title")}
            description={t("demo.announcement.sources.description")}
            action={{ label: t("demo.readGuide"), href: "#card" }}
          />
        </div>
      </Specimen>

      <Specimen title="announcement.sizes" caption="announcement.sizes.caption" layout="stack">
        <Row label={t("announcement.size.sm")}>
          <div className="pg-announcement-width" data-size="sm">
            <MotionTip size="sm" />
          </div>
        </Row>
        <Row label={t("announcement.size.md")}>
          <div className="pg-announcement-width">
            <MotionTip />
          </div>
        </Row>
      </Specimen>

      <Specimen
        title="announcement.variants"
        caption="announcement.variants.caption"
        layout="stack"
      >
        <Row label={t("card.variant.filled")}>
          <div className="pg-announcement-width">
            <SoundsTip />
          </div>
        </Row>
        <Row label={t("card.variant.outline")}>
          <div className="pg-announcement-width">
            <SoundsTip variant="outline" />
          </div>
        </Row>
      </Specimen>

      <Specimen title="announcement.link" caption="announcement.link.caption">
        <div className="pg-announcement-width">
          <MotionTip variant="outline" />
        </div>
      </Specimen>

      <Specimen title="announcement.controlled" caption="announcement.controlled.caption">
        <Controlled />
      </Specimen>

      <Specimen title="announcement.sidebar" caption="announcement.sidebar.caption">
        <Sidebar />
      </Specimen>

      <Specimen title="announcement.connected" caption="announcement.connected.caption">
        <Connected />
      </Specimen>

      <Specimen title="announcement.corner" caption="announcement.corner.caption">
        <div className="pg-corner-page">
          <div className="pg-corner">
            <SoundsTip floating />
          </div>
        </div>
      </Specimen>
    </Section>
  );
}
