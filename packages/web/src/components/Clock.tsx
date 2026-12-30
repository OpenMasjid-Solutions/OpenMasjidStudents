// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * Top-bar clock. Matches the sibling APPS' chrome (OpenMasjidKiosk/Donations/Display:
 * a plain `.topclock` — time over a muted date, NO glass box) rather than the OS
 * dashboard's boxed `.clock-widget` (§15 — copy the apps, not the platform). Keeps our
 * prefs (12/24h + time zone). The staff bar passes `clock`, so it reads the same as OpenMasjidOS's.
 */
import { useEffect, useState } from 'react';
import { usePrefs } from '../lib/prefs';

function format(now: Date, clock24h: boolean, tz: string): { time: string; date: string } {
  const timeOpts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: !clock24h };
  const dateOpts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };
  try {
    const zone = tz || undefined;
    return {
      time: new Intl.DateTimeFormat(undefined, { ...timeOpts, timeZone: zone }).format(now),
      date: new Intl.DateTimeFormat(undefined, { ...dateOpts, timeZone: zone }).format(now),
    };
  } catch {
    return {
      time: new Intl.DateTimeFormat(undefined, timeOpts).format(now),
      date: new Intl.DateTimeFormat(undefined, dateOpts).format(now),
    };
  }
}

export function Clock({ clock }: { clock?: { show: boolean; hour24: boolean; timezone: string } | null }) {
  const prefs = usePrefs();
  const { show, hour24, timezone } = clock ?? { show: prefs.showClock, hour24: prefs.clock24h, timezone: prefs.timezone };
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!show) return;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [show]);

  if (!show) return null;
  const { time, date } = format(now, hour24, timezone);

  return (
    <div className="topclock" role="group" aria-label={`${time}, ${date}`}>
      <span className="topclock-time">{time}</span>
      <span className="topclock-date">{date}</span>
    </div>
  );
}
