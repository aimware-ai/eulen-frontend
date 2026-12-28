import { type ComponentType, lazy, memo, Suspense } from "react";

/** How far ahead of the screen a scene's code is asked for: most of another screen. */
const AHEAD = "90% 0px";

/** Settles once the element is nearly on screen, or at once where there is none to wait for. */
function near(selector: string): Promise<void> {
  const element = document.querySelector(selector);
  if (element === null) return Promise.resolve();
  return new Promise((resolve) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        resolve();
      },
      { rootMargin: AHEAD },
    );
    observer.observe(element);
  });
}

/** How long the page has stood still when it counts as being read. */
const STILL_MS = 200;

/** Settles once the visitor has scrolled, and has then stopped. */
function still(): Promise<void> {
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const moved = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        window.removeEventListener("scroll", moved);
        resolve();
      }, STILL_MS);
    };
    window.addEventListener("scroll", moved, { passive: true });
    if (window.scrollY > 0) moved();
  });
}

/** The scenes one after another, each fetched in a still moment after the one before it. */
let before: Promise<unknown> = Promise.resolve();

/**
 * A scene whose code comes when the visitor is about to reach it, or before that, in its turn, while they
 * stop to read what comes first: so whoever leaves at the hero is sent none of it, and whoever scrolls on
 * rarely has a scene waking under their thumb. The pre-rendered scene is on the page all along, whole and
 * readable; its code only brings it to life. If that code can't be had, it stays as it is.
 * It is drawn again only for props of its own: React would clear a scene that is still waiting for its code
 * if anything above it changed. `ready` is the scene itself, for the pre-rendered page.
 */
export function later<Props extends object>(
  selector: string,
  ready: ComponentType<Props> | undefined,
  load: () => Promise<ComponentType<Props>>,
): ComponentType<Props> {
  const Scene: ComponentType<Props> =
    ready ??
    lazy(async () => {
      const turn = before.then(still);
      const wanted = Promise.race([near(selector), turn]);
      before = Promise.all([wanted.then(load).catch(() => undefined), turn]);
      await wanted;
      try {
        return { default: await load() };
      } catch {
        return new Promise<never>(() => undefined);
      }
    });
  return memo(function Later(props: Props) {
    return (
      <Suspense>
        <Scene {...props} />
      </Suspense>
    );
  });
}
