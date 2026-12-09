import { lazy, Suspense, useEffect, useState } from "react";
import { whenIdle } from "../../lib/idle";

const NotificationsStream = lazy(async () => ({
  default: (await import("./NotificationsStream")).NotificationsStream,
}));

/**
 * The notifications' part of every signed-in tab (27-notifications.md §7): the live stream, loaded once
 * the first screen has rendered and the page is idle, so it never competes with the first paint
 * (FRONTEND_TECH_STACK.md §8.1). Mount it once, where the signed-in app is.
 */
export function NotificationsSlot() {
  const [idle, setIdle] = useState(false);
  useEffect(() => whenIdle(() => setIdle(true)), []);
  if (!idle) return null;
  return (
    <Suspense fallback={null}>
      <NotificationsStream />
    </Suspense>
  );
}
