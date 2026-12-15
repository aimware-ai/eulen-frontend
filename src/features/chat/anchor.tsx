import type { useRender } from "@base-ui/react/use-render";
import { useRouter } from "@tanstack/react-router";
import { type ComponentPropsWithRef, useMemo } from "react";
import { isPlainClick } from "../../lib/layout/click";

/**
 * A plain anchor that the router follows in place: the workspace's links keep their real `href` (so
 * they open in another tab as links do) and navigate without reloading the page on a plain click.
 */
export function RouterAnchor({ href, onClick, children, ...props }: ComponentPropsWithRef<"a">) {
  const router = useRouter();
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !isPlainClick(event) || href === undefined) return;
        event.preventDefault();
        void router.navigate({ href });
      }}
    >
      {children}
    </a>
  );
}

/** The router's anchor, as a component's `render` (Base UI merges the component's props into it). */
export function useRouterAnchor(): useRender.RenderProp {
  return useMemo(() => <RouterAnchor />, []);
}
