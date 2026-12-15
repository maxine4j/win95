"use client";

import { useEffect, useState } from "react";

/** Formats a Date with the browser's default locale, time zone, and the
 *  locale's preferred 12- or 24-hour format (hours and minutes only). */
function formatClock(now: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
}

/** Decorative system tray icons and a local-time clock for the taskbar.
 *  The icons are hidden from assistive technology; the clock is a semantic
 *  <time> element with no live announcements. */
export default function TaskbarTray() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let timeoutId: number | undefined;

    const refresh = () => {
      const current = new Date();
      setNow(current);
      timeoutId = window.setTimeout(
        refresh,
        60_000 - (current.getTime() % 60_000)
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      refresh();
    };

    // Queue the first refresh immediately so the clock never depends on
    // server-rendered time and stays correct across hydration.
    timeoutId = window.setTimeout(refresh, 0);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return (
    <div className="taskbar-tray retro-inset">
      <span className="taskbar-tray-icons" aria-hidden="true">
        <span className="taskbar-tray-signal">
          <span />
          <span />
          <span />
          <span />
        </span>
        <span className="taskbar-tray-battery" />
      </span>
      <time
        className="taskbar-tray-clock"
        dateTime={now ? now.toISOString() : undefined}
      >
        {now ? formatClock(now) : "\u00A0"}
      </time>
    </div>
  );
}
