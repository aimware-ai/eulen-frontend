import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronDown } from "lucide-react";
import { type MouseEvent, type ReactNode, type RefObject, useId, useRef } from "react";
import { Sheet } from "../../../../src/components/sheet";
import { I18nProvider } from "../../../../src/lib/i18n/I18nProvider";
import type { SiteLocale } from "../../locales";
import { Action } from "../action/Action";
import { keepSilent } from "../showcase/silent";
import { focusPlace, keepPlace, samePagePlace } from "./place";
import type { HeaderLink, HeaderWords } from "./words";

export interface SiteMenuProps {
  locale: SiteLocale;
  words: HeaderWords;
  open: boolean;
  /** The same page in the other language. */
  otherLanguage: string;
  onOpenChange: (open: boolean) => void;
  /** Menu, which focus returns to when the sheet closes. */
  returnTo: RefObject<HTMLButtonElement | null>;
}

keepSilent();

function Group({ title, children }: { title: string; children: ReactNode }) {
  const heading = useId();
  return (
    <div className="site-menu-group">
      <p className="site-menu-title" id={heading}>
        {title}
      </p>
      <ul className="site-menu-list" aria-labelledby={heading}>
        {children}
      </ul>
    </div>
  );
}

/**
 * The narrow header's menu (docs/design/38-site-structure.md §3, §8; docs/design/44-site-header.md §3):
 * the app's own Sheet from the inline end, modal, so focus moves in, stays inside and returns to Menu,
 * and the page behind neither scrolls nor answers. Product is a disclosure in it, closed at first,
 * holding what the wide panel holds by name only; then the other pages, the language, Sign in, and Start
 * free, kept in reach at its foot. Choosing anything closes it. A place on this page (one of Home's
 * moments) is reached once the sheet has closed and the page is free to scroll, and takes the focus.
 */
export function SiteMenu({
  locale,
  words,
  open,
  onOpenChange,
  otherLanguage,
  returnTo,
}: SiteMenuProps) {
  const pending = useRef<string | null>(null);

  const choose = (event: MouseEvent<HTMLAnchorElement>) => {
    const place = samePagePlace(event.currentTarget, event);
    if (place !== null) {
      event.preventDefault();
      pending.current = place;
    }
    onOpenChange(false);
  };

  const link = (item: HeaderLink, className: string) => (
    <a className={className} href={item.href} onClick={choose}>
      {item.label}
    </a>
  );

  return (
    <I18nProvider locale={locale}>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        onOpenChangeComplete={(isOpen) => {
          const place = pending.current;
          if (isOpen || place === null) return;
          pending.current = null;
          // After the sheet has given focus back to Menu, as it does on closing.
          requestAnimationFrame(() => focusPlace(place));
        }}
        side="end"
        title={words.menu}
        closeLabel={words.close}
        finalFocus={returnTo}
        width="26rem"
        className="site-menu"
      >
        <nav className="site-menu-nav" aria-label={words.navLabel}>
          <Collapsible.Root className="site-menu-product">
            <Collapsible.Trigger className="site-menu-row site-menu-trigger">
              {words.product}
              <ChevronDown className="site-menu-chevron" strokeWidth={1.75} aria-hidden="true" />
            </Collapsible.Trigger>
            <Collapsible.Panel className="site-menu-panel">
              <div className="site-menu-panel-body">
                {words.panel.groups.map((group) => (
                  <Group key={group.title} title={group.title}>
                    {group.chapters.map((chapter) => (
                      <li key={chapter.href}>{link(chapter, "site-menu-link")}</li>
                    ))}
                  </Group>
                ))}
                <Group title={words.panel.momentsTitle}>
                  {words.panel.moments.map((moment) => (
                    <li key={moment.href}>{link(moment, "site-menu-link")}</li>
                  ))}
                </Group>
                <Group title={words.panel.featuredTitle}>
                  <li>{link(words.panel.featured, "site-menu-link")}</li>
                </Group>
                <ul className="site-menu-list site-menu-onward">
                  {[...words.panel.onward, words.panel.compare].map((item) => (
                    <li key={item.href}>{link(item, "site-menu-link")}</li>
                  ))}
                </ul>
              </div>
            </Collapsible.Panel>
          </Collapsible.Root>
          <ul className="site-menu-list">
            <li>{link(words.pricing, "site-menu-row")}</li>
            <li>{link(words.institutions, "site-menu-row")}</li>
            <li>{link(words.about, "site-menu-row")}</li>
          </ul>
        </nav>
        <div className="site-menu-end">
          <a
            className="site-menu-row"
            href={otherLanguage}
            lang={words.language.lang}
            hrefLang={words.language.lang}
            onClick={keepPlace}
          >
            {words.language.label}
          </a>
          {link(words.signIn, "site-menu-row")}
          <Action
            variant="primary"
            className="site-menu-start"
            href={words.startFree.href}
            onClick={() => onOpenChange(false)}
          >
            {words.startFree.label}
          </Action>
        </div>
      </Sheet>
    </I18nProvider>
  );
}
