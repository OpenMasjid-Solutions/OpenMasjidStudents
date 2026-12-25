// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * How dates are WRITTEN and READ, once, for the whole app (0.47.0).
 *
 * THE STORAGE FORMAT NEVER CHANGES. Every date in the database is an ISO `YYYY-MM-DD` string and stays
 * one — it sorts correctly as text, it is what `students.dob`, `invoices.due_date` and every period key
 * already hold, and it is unambiguous. What the setting changes is only the two edges: how a date is
 * PRINTED for a human, and what a human may TYPE for us to accept. Anything else would mean the same
 * database read differently depending on a settings row, which is how "07/08" becomes two dates.
 *
 * Why it is configurable at all: `2019-03-04` on a sheet handed to a parent is a developer's date, and
 * a madrasah in Britain reading `03/04/2019` as the 3rd of April while the office typed the 4th of
 * March is a real and silent error. So the office picks once and every surface follows — the printed
 * family sheet, the statement, the year view, the directory, and the CSV import.
 */
import { getSetting, setSetting, SETTING_KEYS } from './index';

/**
 * The formats on offer. Deliberately short: every extra one is another way for two staff members to
 * disagree about what a column means.
 *
 * `long` is the only unambiguous one for a mixed audience, which is why it is what the printed sheet
 * would ideally default to — but changing the default for an existing install would silently redraw
 * every screen the morning after an update, so `iso` remains the default and an admin opts in.
 */
export const DATE_FORMATS = ['iso', 'us', 'uk', 'long'] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export const DEFAULT_DATE_FORMAT: DateFormat = 'iso';

/** What each option looks like, for the settings screen — shown rather than described. */
export const DATE_FORMAT_SAMPLES: Record<DateFormat, string> = {
  iso: '2026-03-04',
  us: '03/04/2026',
  uk: '04/03/2026',
  long: '4 Mar 2026',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function getDateFormat(): DateFormat {
  const v = getSetting(SETTING_KEYS.dateFormat);
  return (DATE_FORMATS as readonly string[]).includes(v ?? '') ? (v as DateFormat) : DEFAULT_DATE_FORMAT;
}

export function setDateFormat(f: DateFormat): void {
  setSetting(SETTING_KEYS.dateFormat, f);
}

// ── Which day is it? ─────────────────────────────────────────────────────────────────────────────

/** A real IANA zone. Offsets such as "+05:00" are refused: they do not follow a clock change. */
export function isTimeZone(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > 64 || !/^(UTC|[A-Za-z_]+\/[A-Za-z0-9_+\-/]+)$/.test(v)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: v });
    return true;
  } catch {
    return false;
  }
}

/** The zone the office chose, or null when nobody has. */
export function getChosenTimeZone(): string | null {
  const v = getSetting(SETTING_KEYS.timeZone);
  return isTimeZone(v) ? v : null;
}

/** The school's time zone. Unset, it is the server's own, which honors `TZ` and is UTC in a bare container. */
export function getTimeZone(): string {
  return getChosenTimeZone() ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function setTimeZone(tz: string): void {
  setSetting(SETTING_KEYS.timeZone, tz);
}

const dayFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * TODAY, as the school would say it: `YYYY-MM-DD` in its own time zone. The ONE place an instant becomes a
 * calendar day (§16). Reading the UTC day instead charged autopay the evening BEFORE a bill was due in
 * California, and dated an evening's payment tomorrow everywhere in America.
 */
export function localDay(at: Date = new Date(), tz: string = getTimeZone()): string {
  let f = dayFormats.get(tz);
  if (!f) dayFormats.set(tz, (f = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })));
  const part = Object.fromEntries(f.formatToParts(at).map((p) => [p.type, p.value]));
  return `${part.year}-${part.month}-${part.day}`;
}

/** The time on the school's clock, `HH:MM`. */
export function localTime(at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: getTimeZone(), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
}

/** The month the school is in: `YYYY-MM`, the same shape as a bill's period key. */
export function localMonth(at: Date = new Date()): string {
  return localDay(at).slice(0, 7);
}

/** A day somebody typed, as the instant it is stored at. Noon UTC marks "a day, not a moment": see `storedDay`. */
export function dayToInstant(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

/**
 * The day a stored timestamp belongs to. A card payment is a moment, so it is read in the school's zone. A
 * typed date is held at exactly noon (or midnight) UTC and means that day wherever the school is: converting
 * it would move a payment dated the 5th to the 4th or the 6th.
 */
export function storedDay(v: Date | number | string | null | undefined): string {
  if (v == null) return '';
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return d.getTime() % 43_200_000 === 0 ? d.toISOString().slice(0, 10) : localDay(d);
}

/**
 * Render a stored ISO date the way this masjid writes dates. Anything that is not an ISO date comes
 * back as the empty string rather than as `Invalid Date` — a blank cell is honest, and a DOB is
 * optional by design (§14).
 */
export function formatDate(iso: string | null | undefined, fmt: DateFormat = getDateFormat()): string {
  if (!iso) return '';
  const m = ISO.exec(iso.trim());
  if (!m) return '';
  const [, y, mo, d] = m;
  switch (fmt) {
    case 'us':
      return `${mo}/${d}/${y}`;
    case 'uk':
      return `${d}/${mo}/${y}`;
    case 'long':
      return `${Number(d)} ${MONTHS[Number(mo) - 1] ?? mo} ${y}`;
    default:
      return `${y}-${mo}-${d}`;
  }
}

/**
 * Turn something a human typed (or a spreadsheet held) into a stored ISO date, or null if it is not a
 * date at all.
 *
 * ISO IS ALWAYS ACCEPTED, whatever the setting. It is unambiguous, it is what the app itself writes,
 * and a file exported from this app must always re-import — a format setting that could make our own
 * export unreadable would be a trap.
 *
 * A slashed or dotted date is read with the CONFIGURED order, and that is the whole point: `03/04/2026`
 * is the 3rd of April to a British office and the 4th of March to an American one, and only the
 * setting can say which. Where the numbers themselves settle it (`25/03/2026` cannot be month-first)
 * the unambiguous reading wins over the setting rather than being rejected — the office pasting a
 * column from elsewhere is better served by the obvious answer than by a lecture.
 *
 * The date is then validated for real: 2026-02-30 parses cleanly as digits and is not a date.
 */
export function parseDateInput(raw: string | null | undefined, fmt: DateFormat = getDateFormat()): string | null {
  const s = (raw ?? '').trim();
  if (!s) return null;

  const iso = ISO.exec(s);
  if (iso) return validOrNull(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  // `4 Mar 2026` / `4 March 2026` — what the `long` format prints, so it round-trips.
  const named = /^(\d{1,2})[\s-]+([A-Za-z]{3,})[\s-]+(\d{4})$/.exec(s);
  if (named) {
    const mi = MONTHS.findIndex((m) => named[2].toLowerCase().startsWith(m.toLowerCase()));
    if (mi >= 0) return validOrNull(Number(named[3]), mi + 1, Number(named[1]));
    return null;
  }

  const parts = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(s);
  if (!parts) return null;
  const a = Number(parts[1]);
  const b = Number(parts[2]);
  const year = Number(parts[3]);

  // Let the numbers decide when they can; fall back to the configured order when they cannot.
  const dayFirst = a > 12 ? true : b > 12 ? false : fmt === 'uk';
  return dayFirst ? validOrNull(year, b, a) : validOrNull(year, a, b);
}

/**
 * Is this exactly what a date column stores — a real ISO calendar day (0.48.0)?
 *
 * THE TEST FOR A DATE ARRIVING AT A WRITE BOUNDARY, and it has to be this rather than a regex, because
 * a regex is what lets `2026-13-45` through: it is ten characters of the right shape and not a day.
 * Two separate things go wrong with one that gets past:
 *   • written to a TEXT date column (`invoices.due_date`), it breaks every comparison silently — §9's
 *     rule that dates are stored ISO exists precisely because those columns are compared as text, so a
 *     bill dated `lol` is never chased, never autopaid, and sorts wherever it likes;
 *   • turned into a `Date` for a timestamp column, it becomes `NaN`, which SQLite stores as NULL and a
 *     NOT NULL column then refuses — reaching the office as a raw constraint message (§18).
 *
 * `parseDateInput` already knows what a real day is (it rejects 31 February by comparing back), so this
 * asks it rather than repeating the arithmetic: ISO in, the same ISO out, or it was never a date.
 */
export function isIsoDay(value: string | null | undefined): boolean {
  const s = (value ?? '').trim();
  return ISO.test(s) && parseDateInput(s) === s;
}

/** A real calendar date, not just three plausible numbers. */
function validOrNull(y: number, m: number, d: number): string | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  // Rolls over for an impossible day (31 Feb → 3 Mar), so comparing back is the check.
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
